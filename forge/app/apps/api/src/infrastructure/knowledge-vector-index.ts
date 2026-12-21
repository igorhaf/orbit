import type {DatabasePort} from '../database-port';
import type {KnowledgeScope} from '../domain/knowledge-ranking';
import type {CachedEmbedding,KnowledgeVectorIndex,NewEmbedding} from '../ports/knowledge-vector-index';

export class PostgresKnowledgeVectorIndex implements KnowledgeVectorIndex {
  constructor(private db:Pick<DatabasePort,'query'>){}
  async clear(scope:KnowledgeScope,model:string){
    await this.db.query('DELETE FROM orbit_knowledge_embeddings WHERE workspace_id=$1 AND owner_plugin_id=$2 AND collection_id=$3 AND model=$4',[scope.workspaceId,scope.pluginId,scope.collectionId,model]);
  }
  read(scope:KnowledgeScope,model:string,hashes:string[]){
    return this.db.query<CachedEmbedding>(`SELECT content_hash,embedding FROM orbit_knowledge_embeddings
         WHERE workspace_id=$1 AND owner_plugin_id=$2 AND collection_id=$3 AND model=$4 AND content_hash=ANY($5::text[])`,[scope.workspaceId,scope.pluginId,scope.collectionId,model,hashes]);
  }
  async touch(scope:KnowledgeScope,model:string,hashes:string[]){
    await this.db.query(`UPDATE orbit_knowledge_embeddings SET updated_at=now()
           WHERE workspace_id=$1 AND owner_plugin_id=$2 AND collection_id=$3 AND model=$4 AND content_hash=ANY($5::text[])`,[scope.workspaceId,scope.pluginId,scope.collectionId,model,hashes]);
  }
  async write(scope:KnowledgeScope,model:string,dimensions:number,rows:NewEmbedding[]){
    await this.db.query(`INSERT INTO orbit_knowledge_embeddings(workspace_id,owner_plugin_id,collection_id,model,content_hash,dimensions,embedding)
           SELECT $1,$2,$3,$4,row.content_hash,$5,row.embedding
           FROM jsonb_to_recordset($6::jsonb) AS row(content_hash text,embedding jsonb)
           ON CONFLICT(workspace_id,owner_plugin_id,collection_id,model,content_hash)
           DO UPDATE SET embedding=EXCLUDED.embedding,dimensions=EXCLUDED.dimensions,updated_at=now()`,[scope.workspaceId,scope.pluginId,scope.collectionId,model,dimensions,JSON.stringify(rows)]);
  }
  async prune(scope:KnowledgeScope,model:string,hashes:string[]){
    await this.db.query(`DELETE FROM orbit_knowledge_embeddings WHERE workspace_id=$1 AND owner_plugin_id=$2 AND collection_id=$3
         AND model=$4 AND NOT(content_hash=ANY($5::text[]))`,[scope.workspaceId,scope.pluginId,scope.collectionId,model,hashes]);
  }
}
