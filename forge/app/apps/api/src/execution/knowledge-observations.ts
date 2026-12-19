import {randomUUID} from 'node:crypto';
import type {DatabasePort} from '../database-port';
import type {ContextManifestIdentity} from './context-manifest';
import type {LexicalRetrievalObservation} from './knowledge-retrieval';
import type {EmbeddingRankObservation} from '../plugins/ai/knowledge-retrieval';

type RetrievalObservation={component:'lexical';purpose:'initial'|'dynamic';measurement:LexicalRetrievalObservation}
  |{component:'semantic';purpose:'initial'|'dynamic'|'compaction';measurement:EmbeddingRankObservation};

/** Operational data is kept separate from immutable context identity. A telemetry
 * failure cannot change the selected sources or prevent an authorized retrieval. */
export async function recordKnowledgeObservation(db:Pick<DatabasePort,'query'>|undefined,scope:ContextManifestIdentity,observation:RetrievalObservation){
  if(!db)return;
  const {component,purpose,measurement}=observation;
  const {durationMs}=measurement;
  const counters=observation.component==='lexical'?{
    lexicalCandidates:observation.measurement.candidateCount,lexicalCorpusBytes:observation.measurement.corpusBytes,
    lexicalCacheHits:observation.measurement.chunkCacheHits,lexicalCacheMisses:observation.measurement.chunkCacheMisses,
    lexicalSelectedChunks:observation.measurement.selectedChunks,semanticSelectionReplays:observation.measurement.semanticReplays,
  }:{
    embeddingCacheHits:observation.measurement.cacheHits,embeddingCacheMisses:observation.measurement.cacheMisses,
    embeddingRequests:observation.measurement.requests,embeddingPassages:observation.measurement.embeddedPassages,
    embeddingQueries:observation.measurement.embeddedQueries,
  };
  const model=observation.component==='semantic'?observation.measurement.model:null;
  const status=observation.component==='semantic'?observation.measurement.status:'recorded';
  const count=(item:unknown)=>item===null||typeof item==='number'&&Number.isSafeInteger(item)&&item>=0&&item<=1_000_000_000;
  if(!count(durationMs)||!Object.values(counters).every(count))return;
  try{
    await db.query(`WITH expired AS (
      SELECT id FROM context_retrieval_observations WHERE observed_at<now()-interval '30 days' ORDER BY observed_at,id LIMIT 1000 FOR UPDATE SKIP LOCKED
    ), pruned AS (DELETE FROM context_retrieval_observations r USING expired e WHERE r.id=e.id)
    INSERT INTO context_retrieval_observations(id,queue,run_id,card_id,project_id,card_revision,component,purpose,model,status,duration_ms,counters)
    VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12::jsonb)`,
    [randomUUID(),scope.queue,scope.runId==='pending'?null:scope.runId,scope.cardId,scope.projectId,scope.cardRevision,component,purpose,model,status,durationMs,JSON.stringify(counters)]);
  }catch{console.warn('Knowledge retrieval observation unavailable.');}
}
