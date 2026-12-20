import {startThreadCpuMeter} from '../adapters/thread-cpu-meter';
import { ProjectKnowledgeRetrieval } from '../application/knowledge-retrieval';
import { knowledgeLexicalEngine } from './knowledge-lexical-loader';

export * from '../application/knowledge-retrieval';
export type { SemanticRanker } from '../ports/knowledge-lexical-engine';
export type { LexicalRetrievalObservation } from '../ports/knowledge-observation';

/** Compatibility for existing host callers. Application callers supply the engine. */
export class ProjectKnowledgeRetriever extends ProjectKnowledgeRetrieval {
  constructor() { super(knowledgeLexicalEngine,startThreadCpuMeter); }
}
