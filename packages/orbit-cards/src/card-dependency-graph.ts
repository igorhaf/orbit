/** Deterministic, AI-independent consistency analysis for host-authorized Card snapshots. */
export type CardDependencyKind = 'mandatory' | 'contextual' | 'informative' | 'execution';
export type CardDependencyNode = { id: string; revision: number };
export type CardDependencyEdge = { cardId: string; dependsOnCardId: string; kind: CardDependencyKind; capturedRevision?: number | null };
export type CardDependencyIssue = { code: 'unknown-card' | 'duplicate-edge' | 'self-dependency' | 'execution-cycle' | 'stale-reference'; cardId: string; dependsOnCardId?: string; path?: string[] };
export type CardDependencyCause = { sourceCardId: string; previousCardId: string; kind: CardDependencyKind; distance: number };
export type CardDependencyImpact = { cardId: string; changedSources: string[]; kinds: CardDependencyKind[]; causes: CardDependencyCause[]; reviewRequired: boolean; contextRefreshRequired: boolean; executionRevalidationRequired: boolean; noticeOnly: boolean };

const kinds = new Set<CardDependencyKind>(['mandatory', 'contextual', 'informative', 'execution']);
const blocking = new Set<CardDependencyKind>(['mandatory', 'execution']);

export function analyzeCardDependencies(nodes: readonly CardDependencyNode[], edges: readonly CardDependencyEdge[], changedCardIds: readonly string[] = []) {
  if (nodes.length > 100_000 || edges.length > 250_000 || changedCardIds.length > 10_000) throw new Error('Card dependency graph exceeds analysis limits.');
  const byId = new Map<string, CardDependencyNode>();
  for (const node of nodes) {
    if (!node.id || !Number.isSafeInteger(node.revision) || node.revision < 1 || byId.has(node.id)) throw new Error('Card dependency graph contains an invalid or duplicate node.');
    byId.set(node.id, node);
  }
  const issues: CardDependencyIssue[] = [], valid: CardDependencyEdge[] = [], seen = new Set<string>();
  for (const edge of edges) {
    if (!kinds.has(edge.kind)) throw new Error('Unknown Card dependency kind.');
    if (!byId.has(edge.cardId) || !byId.has(edge.dependsOnCardId)) { issues.push({code:'unknown-card',cardId:edge.cardId,dependsOnCardId:edge.dependsOnCardId}); continue; }
    if (edge.cardId === edge.dependsOnCardId) { issues.push({code:'self-dependency',cardId:edge.cardId}); continue; }
    const key = `${edge.cardId}\u0000${edge.dependsOnCardId}`;
    if (seen.has(key)) { issues.push({code:'duplicate-edge',cardId:edge.cardId,dependsOnCardId:edge.dependsOnCardId}); continue; }
    seen.add(key);
    valid.push(edge);
    if (edge.capturedRevision != null && edge.capturedRevision !== byId.get(edge.dependsOnCardId)!.revision) issues.push({code:'stale-reference',cardId:edge.cardId,dependsOnCardId:edge.dependsOnCardId});
  }
  const dependencies = new Map<string,string[]>(), dependents = new Map<string,CardDependencyEdge[]>();
  for (const edge of valid) {
    const reverse = dependents.get(edge.dependsOnCardId) || [];
    reverse.push(edge);
    dependents.set(edge.dependsOnCardId,reverse);
    if (blocking.has(edge.kind)) {
      const next = dependencies.get(edge.cardId) || [];
      next.push(edge.dependsOnCardId);
      dependencies.set(edge.cardId,next);
    }
  }
  for (const next of dependencies.values()) next.sort();
  for (const next of dependents.values()) next.sort((a,b)=>a.cardId.localeCompare(b.cardId)||a.kind.localeCompare(b.kind));
  const visiting = new Set<string>(), visited = new Set<string>(), cycleKeys = new Set<string>();
  for (const root of [...byId.keys()].sort()) {
    if (visited.has(root)) continue;
    const frames:{id:string;index:number}[] = [{id:root,index:0}];
    visiting.add(root);
    while (frames.length) {
      const frame = frames.at(-1)!, next = (dependencies.get(frame.id) || [])[frame.index++];
      if (next === undefined) { frames.pop();visiting.delete(frame.id);visited.add(frame.id);continue; }
      if (visiting.has(next)) {
        const path = [...frames.slice(frames.findIndex(item=>item.id===next)).map(item=>item.id),next];
        const key = [...new Set(path)].sort().join('\u0000');
        if (!cycleKeys.has(key)) { cycleKeys.add(key);issues.push({code:'execution-cycle',cardId:next,path}); }
      } else if (!visited.has(next)) { visiting.add(next);frames.push({id:next,index:0}); }
    }
  }
  const impacts = new Map<string,{sources:Set<string>;kinds:Set<CardDependencyKind>;causes:CardDependencyCause[]}>();
  for (const source of [...new Set(changedCardIds)].sort()) {
    if (!byId.has(source)) throw new Error(`Unknown changed Card: ${source}`);
    const reached = new Set([source]), queue = [{ id: source, distance: 0 }];
    for (let index = 0; index < queue.length; index++) {
      const previous = queue[index];
      for (const edge of dependents.get(previous.id) || []) {
        if (edge.cardId === source) continue;
        const impact = impacts.get(edge.cardId) || {sources:new Set<string>(),kinds:new Set<CardDependencyKind>(),causes:[]};
        impact.sources.add(source);impact.kinds.add(edge.kind);impacts.set(edge.cardId,impact);
        if (!reached.has(edge.cardId)) {
          const distance = previous.distance + 1;
          // A stable shortest causal path per source, stored as predecessor links.
          impact.causes.push({ sourceCardId: source, previousCardId: previous.id, kind: edge.kind, distance });
          reached.add(edge.cardId);
          queue.push({ id: edge.cardId, distance });
        }
      }
    }
  }
  const affected: CardDependencyImpact[] = [...impacts].map(([cardId,impact])=>({
    cardId,changedSources:[...impact.sources].sort(),kinds:[...impact.kinds].sort(),causes:impact.causes,
    reviewRequired:impact.kinds.has('mandatory'),contextRefreshRequired:impact.kinds.has('contextual'),
    executionRevalidationRequired:impact.kinds.has('execution'),noticeOnly:[...impact.kinds].every(kind=>kind==='informative'),
  })).sort((a,b)=>a.cardId.localeCompare(b.cardId));
  return {schemaVersion:1,kind:'card-dependency-analysis' as const,nodes:byId.size,edges:valid.length,issues:issues.sort((a,b)=>a.code.localeCompare(b.code)||a.cardId.localeCompare(b.cardId)),affected};
}
