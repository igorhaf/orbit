import type {CardDependencyKind} from '../card-dependency-graph';
import type {LinkInput,SuccessionRow,SuccessionInput,CardLinkHost} from '../ports/card-links';
type Failure = CardLinkHost['fail'];
export const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const kinds = new Set<CardDependencyKind>(['mandatory', 'contextual', 'informative', 'execution']);
export const graphLimit = (error: unknown, fail:Failure): never => {
  if (error instanceof Error && error.message === 'Card dependency graph exceeds analysis limits.') return fail('O grafo excede os limites de análise.', 413);
  throw error;
};

export function parseReplacement(body: unknown, fail:Failure): { expectedCardRevision: number; expectedDependencyRevision: number; dependencies: LinkInput[] } {
  if (!body || typeof body !== 'object' || Array.isArray(body)) return fail('Vínculos inválidos.');
  const value = body as Record<string, unknown>;
  if (Object.keys(value).some(key => !['expectedCardRevision', 'expectedDependencyRevision', 'dependencies'].includes(key)) ||
      !Number.isSafeInteger(value.expectedCardRevision) || Number(value.expectedCardRevision) < 1 ||
      !Number.isSafeInteger(value.expectedDependencyRevision) || Number(value.expectedDependencyRevision) < 0 ||
      !Array.isArray(value.dependencies) || value.dependencies.length > 100) return fail('Vínculos inválidos.');
  const seen = new Set<string>();
  const dependencies: LinkInput[] = [];
  for (const item of value.dependencies) {
    if (!item || typeof item !== 'object' || Array.isArray(item)) return fail('Vínculo inválido.');
    const entry = item as Record<string, unknown>;
    if (Object.keys(entry).some(key => !['cardId', 'kind'].includes(key)) || typeof entry.cardId !== 'string' ||
        !uuid.test(entry.cardId) || !kinds.has(entry.kind as CardDependencyKind) || seen.has(entry.cardId.toLowerCase())) return fail('Vínculo inválido.');
    seen.add(entry.cardId.toLowerCase());
    dependencies.push({ cardId: entry.cardId.toLowerCase(), kind: entry.kind as CardDependencyKind });
  }
  return { expectedCardRevision: value.expectedCardRevision as number,
    expectedDependencyRevision: value.expectedDependencyRevision as number, dependencies };
}

export function parseInput(body: unknown, fail:Failure): SuccessionInput {
  if (!body || typeof body !== 'object' || Array.isArray(body)) return fail('Sucessão inválida.');
  const value = body as Record<string, unknown>;
  if (Object.keys(value).some(key => !['successorCardId', 'expectedPredecessorRevision', 'expectedSuccessorRevision', 'reason'].includes(key)) ||
    typeof value.successorCardId !== 'string' || !uuid.test(value.successorCardId) ||
    !Number.isSafeInteger(value.expectedPredecessorRevision) || Number(value.expectedPredecessorRevision) < 1 ||
    !Number.isSafeInteger(value.expectedSuccessorRevision) || Number(value.expectedSuccessorRevision) < 1 ||
    typeof value.reason !== 'string' || value.reason.trim().length < 1 || value.reason.trim().length > 4000)
    return fail('Sucessão inválida.');
  return { successorCardId: value.successorCardId.toLowerCase(),
    expectedPredecessorRevision: value.expectedPredecessorRevision as number,
    expectedSuccessorRevision: value.expectedSuccessorRevision as number, reason: (value.reason as string).trim() };
}

/** True when adding predecessor → successor would close a chain or reveal corrupted cyclic history. */
export function wouldCycleSuccessions(rows: readonly Pick<SuccessionRow, 'predecessor_id' | 'successor_id'>[], predecessor: string, successor: string): boolean {
  const next = new Map(rows.map(row => [row.predecessor_id, row.successor_id]));
  const seen = new Set<string>();
  let current: string | undefined = successor;
  while (current) {
    if (current === predecessor || seen.has(current)) return true;
    seen.add(current);
    if (seen.size > 100_000) return true;
    current = next.get(current);
  }
  return false;
}
