import {createHash} from 'node:crypto';
import type {Db} from '../../db';
import type {OrbitEmbeddingsService} from './embeddings';
import {KnowledgeVectorRanking} from '../../application/knowledge-vector-ranking';
import {PostgresKnowledgeVectorIndex} from '../../infrastructure/knowledge-vector-index';
export {cosineSimilarity,type KnowledgeScope,type KnowledgeCandidate} from '../../domain/knowledge-ranking';
export type {EmbeddingRankObservation} from '../../ports/knowledge-observation';

export class OrbitKnowledgeRetrievalService extends KnowledgeVectorRanking {
  constructor(db:Pick<Db,'query'>,embeddings:OrbitEmbeddingsService){super(new PostgresKnowledgeVectorIndex(db),embeddings,text=>createHash('sha256').update(text).digest('hex'));}
}
