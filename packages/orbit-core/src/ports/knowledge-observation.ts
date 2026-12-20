export type LexicalRetrievalObservation = {
  durationMs: number;
  candidateCount: number;
  corpusBytes: number;
  chunkCacheHits: number;
  chunkCacheMisses: number;
  selectedChunks: number;
  semanticReplays: number;
  /** Synchronous preparation and initial lexical ranking; asynchronous authorization is excluded. */
  threadCpuMicros?: number | null;
};

export type EmbeddingRankObservation = {
  model: string;
  durationMs: number;
  cacheHits: number | null;
  cacheMisses: number | null;
  requests: number;
  embeddedPassages: number;
  embeddedQueries: number;
  status: 'recorded' | 'error' | 'unavailable';
};

export type RetrievalObservation =
  | { component: 'lexical'; purpose: 'initial' | 'dynamic'; measurement: LexicalRetrievalObservation }
  | { component: 'semantic'; purpose: 'initial' | 'dynamic' | 'compaction'; measurement: EmbeddingRankObservation };
