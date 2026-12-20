import { compileWithCompaction as compileWithEngine, type CompactionOptions } from '../application/context-compactor';
import type { ContextCompilerInput } from './context-compiler';
import { knowledgeLexicalEngine } from './knowledge-lexical-loader';

export { contextCompactionForManifest } from '../application/context-compactor';
export type { ContextCompactionCapture } from '../application/context-compactor';

export function compileWithCompaction(input: ContextCompilerInput, query: string, options: CompactionOptions = {}) {
  return compileWithEngine(knowledgeLexicalEngine, input, query, options);
}
