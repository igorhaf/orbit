import type { chunkLexical, lexicalAlgorithm, lexicalWords, rankLexical } from '../execution/knowledge-lexical';

/** Deterministic lexical operations supplied by the host. */
export type KnowledgeLexicalEngine = {
  lexicalAlgorithm: typeof lexicalAlgorithm;
  lexicalWords: typeof lexicalWords;
  rankLexical: typeof rankLexical;
  chunkLexical: typeof chunkLexical;
};

export type SemanticRanker = {
  model: string;
  rank(query: string, candidates: ReadonlyArray<{ id: string; text: string }>): Promise<Array<{ id: string; score: number }> | null>;
};
