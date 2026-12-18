export type GraphNode = { id: string; x: number; y: number; hasChildren: boolean };
export type GraphEdge = { id: string; from: string; to: string; x1: number; y1: number; x2: number; y2: number };
export type GraphLayout = { nodes: GraphNode[]; edges: GraphEdge[]; width: number; height: number; cyclic: boolean };

export const graphNodeWidth = 176;
export const graphNodeHeight = 100;
const columnGap = 86;
const rowGap = 34;
const margin = 24;

/** Layout is derived only from structural edges; telemetry never changes topology. */
export function architectureGraph(paths: readonly (readonly string[])[], collapsed: ReadonlySet<string> = new Set()): GraphLayout {
  const ids = [...new Set(paths.flat())];
  const pairs = [...new Map(paths.flatMap(path => path.slice(1).map((id, index) => {
    const from = path[index];
    return [`${from}>${id}`, { id: `${from}>${id}`, from, to: id }] as const;
  }))).values()];
  const outgoing = new Map(ids.map(id => [id, pairs.filter(edge => edge.from === id)]));
  const incoming = new Map(ids.map(id => [id, pairs.filter(edge => edge.to === id).length]));
  const roots = ids.filter(id => incoming.get(id) === 0);
  if (!roots.length && ids.length) roots.push(ids[0]);
  const visible = new Set<string>();
  const walk = (root: string) => {
    const queue = [root];
    while (queue.length) {
      const id = queue.shift()!;
      if (visible.has(id)) continue;
      visible.add(id);
      if (!collapsed.has(id)) queue.push(...(outgoing.get(id) || []).map(edge => edge.to));
    }
  };
  roots.forEach(walk);
  // A disconnected cyclic component still needs a visible entry point.
  const reachableWithoutCollapse = new Set<string>();
  const traverse = [...roots];
  while (traverse.length) {
    const id = traverse.shift()!;
    if (reachableWithoutCollapse.has(id)) continue;
    reachableWithoutCollapse.add(id);
    traverse.push(...(outgoing.get(id) || []).map(edge => edge.to));
  }
  for (const id of ids) if (!reachableWithoutCollapse.has(id)) walk(id);
  const visiblePairs = pairs.filter(edge => visible.has(edge.from) && visible.has(edge.to) && !collapsed.has(edge.from));
  const degree = new Map([...visible].map(id => [id, visiblePairs.filter(edge => edge.to === id).length]));
  const queue = ids.filter(id => visible.has(id) && degree.get(id) === 0);
  const rank = new Map(queue.map(id => [id, 0]));
  let processed = 0;
  while (queue.length) {
    const id = queue.shift()!;
    processed++;
    for (const edge of visiblePairs.filter(item => item.from === id)) {
      rank.set(edge.to, Math.max(rank.get(edge.to) || 0, (rank.get(id) || 0) + 1));
      degree.set(edge.to, (degree.get(edge.to) || 0) - 1);
      if (degree.get(edge.to) === 0) queue.push(edge.to);
    }
  }
  const cyclic = processed !== visible.size;
  if (cyclic) for (const id of visible) if (!rank.has(id)) rank.set(id, 0);
  const levels = new Map<number, string[]>();
  for (const id of ids) if (visible.has(id)) {
    const level = rank.get(id) || 0;
    levels.set(level, [...(levels.get(level) || []), id]);
  }
  const maxRows = Math.max(1, ...[...levels.values()].map(group => group.length));
  const positioned = [...levels].flatMap(([level, group]) => group.map((id, index) => ({
    id,
    x: margin + level * (graphNodeWidth + columnGap),
    y: margin + (index + (maxRows - group.length) / 2) * (graphNodeHeight + rowGap),
    hasChildren: (outgoing.get(id) || []).length > 0,
  })));
  const byId = new Map(positioned.map(node => [node.id, node]));
  const edges = visiblePairs.map(edge => {
    const from = byId.get(edge.from)!;
    const to = byId.get(edge.to)!;
    return { ...edge, x1: from.x + graphNodeWidth, y1: from.y + graphNodeHeight / 2, x2: to.x, y2: to.y + graphNodeHeight / 2 };
  });
  return {
    nodes: positioned, edges, cyclic,
    width: Math.max(240, margin * 2 + (Math.max(0, ...levels.keys()) + 1) * graphNodeWidth + Math.max(0, ...levels.keys()) * columnGap),
    height: margin * 2 + maxRows * graphNodeHeight + (maxRows - 1) * rowGap,
  };
}
