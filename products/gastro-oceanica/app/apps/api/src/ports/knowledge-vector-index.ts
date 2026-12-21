import type {KnowledgeScope} from '../domain/knowledge-ranking';
import type {EmbeddingModel,EmbeddingRole} from '../domain/embedding-models';
export type CachedEmbedding={content_hash:string;embedding:number[]|string};
export type NewEmbedding={content_hash:string;embedding:number[]};
export interface KnowledgeVectorIndex {
  clear(scope:KnowledgeScope,model:string):Promise<void>;
  read(scope:KnowledgeScope,model:string,hashes:string[]):Promise<CachedEmbedding[]>;
  touch(scope:KnowledgeScope,model:string,hashes:string[]):Promise<void>;
  write(scope:KnowledgeScope,model:string,dimensions:number,rows:NewEmbedding[]):Promise<void>;
  prune(scope:KnowledgeScope,model:string,hashes:string[]):Promise<void>;
}
export interface KnowledgeEmbeddingProvider {
  descriptor?:EmbeddingModel;
  isAvailable():boolean;
  embed(inputs:string[],role:EmbeddingRole,signal?:AbortSignal):Promise<number[][]>;
}
