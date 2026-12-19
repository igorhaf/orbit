import { createHash } from "node:crypto";
import { Db } from "../../db";
import { confidentEmbeddingMatch, defaultEmbeddingModel, OrbitEmbeddingsService } from "./embeddings";

export type KnowledgeScope = { workspaceId: string; pluginId: string; collectionId: string };
export type KnowledgeCandidate<T> = { key: string; text: string; value: T };
export type EmbeddingRankObservation={model:string;durationMs:number;cacheHits:number|null;cacheMisses:number|null;requests:number;embeddedPassages:number;embeddedQueries:number;status:'recorded'|'error'|'unavailable'};
const workspaceIdPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

function validateScope(scope: KnowledgeScope) {
  if (!scope || !workspaceIdPattern.test(scope.workspaceId)
    || typeof scope.pluginId !== "string" || !scope.pluginId.trim() || scope.pluginId.length > 120
    || typeof scope.collectionId !== "string" || !scope.collectionId.trim() || scope.collectionId.length > 200)
    throw new Error("Invalid knowledge retrieval scope.");
}

export function cosineSimilarity(left: number[], right: number[]) {
  if(left.length!==right.length||!left.length)return 0;
  let dot = 0, leftNorm = 0, rightNorm = 0;
  for (let index = 0; index < left.length; index++) {
    dot += left[index] * right[index]; leftNorm += left[index] ** 2; rightNorm += right[index] ** 2;
  }
  return leftNorm && rightNorm ? dot / Math.sqrt(leftNorm * rightNorm) : 0;
}

/** Shared, workspace-scoped vector index for Orbit products and plugins. Raw text is never stored. */
export class OrbitKnowledgeRetrievalService {
  constructor(private readonly db: Pick<Db,'query'>, private readonly embeddings: OrbitEmbeddingsService) {}

  isAvailable() { return this.embeddings.isAvailable(); }

  async rank<T>(scope: KnowledgeScope, query: string, candidates: KnowledgeCandidate<T>[], limit = 5, signal?:AbortSignal,observe?:(value:EmbeddingRankObservation)=>void) {
    const started=performance.now(),model=this.embeddings.descriptor??defaultEmbeddingModel;
    const observation:EmbeddingRankObservation={model:model.id,durationMs:0,cacheHits:null,cacheMisses:null,requests:0,embeddedPassages:0,embeddedQueries:0,status:'error'};
    try{
      signal?.throwIfAborted();
      if (!this.isAvailable()){observation.status='unavailable';return [] as Array<{ value: T; score: number }>;}
      validateScope(scope);
      if (typeof query !== "string" || !query.trim() || query.length > 8_000) throw new Error("Invalid knowledge query.");
      if (!Array.isArray(candidates)) throw new Error("Invalid knowledge candidates.");
      const hashFor = (text: string) => createHash("sha256").update(text).digest("hex");
      const bounded = candidates.slice(0, 200).filter((item) => typeof item.key === "string" && item.key.trim()
        && typeof item.text === "string" && item.text.trim()).map((item) => {
        // eslint-disable-next-line no-control-regex
        const text=item.text.replace(/\u0000/g, "").trim().slice(0, 6_000);
        return {...item,text,hash:hashFor(text)};
      });
      if (!bounded.length) {
        await this.db.query(
          "DELETE FROM orbit_knowledge_embeddings WHERE workspace_id=$1 AND owner_plugin_id=$2 AND collection_id=$3 AND model=$4",
          [scope.workspaceId, scope.pluginId, scope.collectionId, model.id],
        );
        observation.cacheHits=0;observation.cacheMisses=0;observation.status='recorded';
        return [];
      }
      const byHash = new Map<string, number[]>();
      const hashes = [...new Set(bounded.map((item) => item.hash))];
      const rows = await this.db.query<{ content_hash: string; embedding: number[] | string }>(
        `SELECT content_hash,embedding FROM orbit_knowledge_embeddings
         WHERE workspace_id=$1 AND owner_plugin_id=$2 AND collection_id=$3 AND model=$4 AND content_hash=ANY($5::text[])`,
        [scope.workspaceId, scope.pluginId, scope.collectionId, model.id, hashes],
      );
      for (const row of rows) {
        const embedding = typeof row.embedding === "string" ? JSON.parse(row.embedding) as unknown : row.embedding;
        if (Array.isArray(embedding) && embedding.length === model.dimensions
          && embedding.every((value) => typeof value === "number" && Number.isFinite(value))) byHash.set(row.content_hash, embedding as number[]);
      }
      if (byHash.size) {
        await this.db.query(
          `UPDATE orbit_knowledge_embeddings SET updated_at=now()
           WHERE workspace_id=$1 AND owner_plugin_id=$2 AND collection_id=$3 AND model=$4 AND content_hash=ANY($5::text[])`,
          [scope.workspaceId, scope.pluginId, scope.collectionId, model.id, [...byHash.keys()]],
        );
      }
      const missing = [...new Map(bounded.filter((item) => !byHash.has(item.hash)).map((item) => [item.hash, item.text])).entries()];
      observation.cacheHits=byHash.size;observation.cacheMisses=missing.length;
      for (let offset = 0; offset < missing.length; offset += 64) {
        const batch = missing.slice(offset, offset + 64);
        observation.requests++;
        const vectors = await this.embeddings.embed(batch.map(([, text]) => text),"passage",signal);
        observation.embeddedPassages+=vectors.length;
        signal?.throwIfAborted();
        const rows = batch.map(([hash], index) => ({ content_hash: hash, embedding: vectors[index] }));
        for (let index = 0; index < batch.length; index++) {
          const [hash] = batch[index];
          byHash.set(hash, vectors[index]);
        }
        await this.db.query(
          `INSERT INTO orbit_knowledge_embeddings(workspace_id,owner_plugin_id,collection_id,model,content_hash,dimensions,embedding)
           SELECT $1,$2,$3,$4,row.content_hash,$5,row.embedding
           FROM jsonb_to_recordset($6::jsonb) AS row(content_hash text,embedding jsonb)
           ON CONFLICT(workspace_id,owner_plugin_id,collection_id,model,content_hash)
           DO UPDATE SET embedding=EXCLUDED.embedding,dimensions=EXCLUDED.dimensions,updated_at=now()`,
          [scope.workspaceId, scope.pluginId, scope.collectionId, model.id, model.dimensions, JSON.stringify(rows)],
        );
      }
      await this.db.query(
        `DELETE FROM orbit_knowledge_embeddings WHERE workspace_id=$1 AND owner_plugin_id=$2 AND collection_id=$3
         AND model=$4 AND NOT(content_hash=ANY($5::text[]))`,
        [scope.workspaceId, scope.pluginId, scope.collectionId, model.id, hashes],
      );
      observation.requests++;
      const [queryVector] = await this.embeddings.embed([query.slice(0, 8_000)],"query",signal);
      observation.embeddedQueries=1;
      signal?.throwIfAborted();
      const ranked = bounded.map((item) => ({ value: item.value, hash:item.hash, score: cosineSimilarity(queryVector, byHash.get(item.hash)!) }))
        .sort((a, b) => b.score - a.score);
      observation.status='recorded';
      if(model.minimumMargin!==undefined){
        const best=ranked[0],second=ranked.find(item=>item.hash!==best.hash);
        return confidentEmbeddingMatch(model,best.score,second?.score)?[{value:best.value,score:best.score}]:[];
      }
      return ranked.filter(item=>item.score>=model.minimumSimilarity).slice(0, Math.max(1, Math.min(8, limit))).map(({value,score})=>({value,score}));
    }finally{
      if(observe)observe({...observation,durationMs:Math.round(performance.now()-started)});
    }
  }
}
