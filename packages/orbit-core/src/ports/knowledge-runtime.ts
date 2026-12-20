import type { ProjectKnowledgeRetrieval } from '../application/knowledge-retrieval';
import type { DatabasePort } from '../database-port';
import type { ContextManifestIdentity } from '../execution/context-manifest';
import type { KnowledgeLexicalEngine, SemanticRanker } from './knowledge-lexical-engine';
import type { RetrievalObservation } from './knowledge-observation';

type QueryDatabase = Pick<DatabasePort, 'query'>;

export type KnowledgeRuntime = {
  lexicalEngine: KnowledgeLexicalEngine;
  retrieval: Pick<ProjectKnowledgeRetrieval, 'retrieve'>;
  semanticRanker(db: QueryDatabase, scope: ContextManifestIdentity, signal?: AbortSignal, purpose?: 'retrieval' | 'compaction' | 'dynamic'): SemanticRanker;
  recordObservation(db: QueryDatabase | undefined, scope: ContextManifestIdentity, observation: RetrievalObservation): Promise<void>;
};
