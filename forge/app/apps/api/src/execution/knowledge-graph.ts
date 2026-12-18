import { hashContextValue, type ContextSource } from './context-manifest';

export const knowledgeRelationKinds = ['depends_on', 'implements', 'documents', 'governs', 'relates_to'] as const;
export type KnowledgeRelationKind = typeof knowledgeRelationKinds[number];
export type KnowledgeRelation = { from: string; to: string; kind: KnowledgeRelationKind; origin: 'project_configuration' | 'source_dependency' | 'reviewed_record' | 'functional_catalog' | 'source_reference' };
export type KnowledgeGraphEntity={id:string;kind:'functional_plugin'|'functional_rule';label:string;version:string;contentHash:string;anchorSourceId:string};
export type KnowledgeGraphNode={id:string;version:string|null;contentHash:string|null;kind?:KnowledgeGraphEntity['kind'];label?:string;anchorSourceId?:string};
export type KnowledgeGraph = {
  schemaVersion: 1;
  algorithm: 'orbit-context-graph/1';
  nodes: KnowledgeGraphNode[];
  edges: KnowledgeRelation[];
  hash: string;
};
export type KnowledgeGraphPath = { sourceId: string; seedSourceId: string; path: KnowledgeRelation[] };
const compare = (left: string, right: string) => left < right ? -1 : left > right ? 1 : 0;
const relationKey = (edge: KnowledgeRelation) => `${edge.from}\0${edge.to}\0${edge.kind}\0${edge.origin}`;

/** Graph nodes and edges contain only identities of currently authorized sources. */
export function buildKnowledgeGraph(sources: ContextSource[], relations: KnowledgeRelation[] = [], entities:KnowledgeGraphEntity[]=[]): KnowledgeGraph | null {
  if (sources.length > 60 || entities.length>256 || relations.length > 1024) throw new Error('Knowledge graph exceeds limits.');
  const sourceIds=new Map(sources.map(source=>[source.id,source]));
  const authorizedEntities=entities.filter(entity=>{
    const anchor=sourceIds.get(entity.anchorSourceId);
    if(!anchor)return false;
    if(anchor.type!=='knowledge_record'||!['functional_plugin','functional_rule'].includes(entity.kind)||!entity.id.startsWith(`functional:${anchor.scope.runtimeId}:`)||!entity.version||!entity.label||!/^[a-f0-9]{64}$/.test(entity.contentHash))throw new Error('Invalid functional graph identity.');
    return true;
  });
  const nodes:KnowledgeGraphNode[] = [...sources.map(({ id, version, contentHash }) => ({id,version,contentHash})),...authorizedEntities].sort((a, b) => compare(a.id, b.id));
  const ids = new Set(nodes.map(node => node.id));
  if (ids.size !== nodes.length) throw new Error('Duplicate graph node identity.');
  const unique = new Map<string, KnowledgeRelation>();
  const include = (edge: KnowledgeRelation) => {
    if (!knowledgeRelationKinds.includes(edge.kind) || !['project_configuration','source_dependency','reviewed_record','functional_catalog','source_reference'].includes(edge.origin)) throw new Error('Invalid knowledge relation.');
    if (edge.from === edge.to || !ids.has(edge.from) || !ids.has(edge.to)) return;
    unique.set(relationKey(edge), edge);
  };
  for (const edge of relations) include(edge);
  for (const source of sources) for (const dependency of source.dependencies) include({ from: source.id, to: dependency, kind: 'depends_on', origin: 'source_dependency' });
  const edges = [...unique.values()].sort((a, b) => compare(relationKey(a), relationKey(b)));
  if (edges.length > 1024) throw new Error('Knowledge graph exceeds limits.');
  if (!edges.length) return null;
  const graph = { schemaVersion: 1 as const, algorithm: 'orbit-context-graph/1' as const, nodes, edges };
  return { ...graph, hash: hashContextValue(graph) };
}

/** Virtual entities are authorized through their current reviewed source. */
export function graphEntitySources(graph:KnowledgeGraph):Map<string,string>{
  return new Map(graph.nodes.map(node=>[node.id,node.anchorSourceId??node.id]));
}

/** Related traversal follows both ends. Impact follows proven dependency direction.
 * A contextual relation alone does not imply that a change affects another source. */
export function traverseKnowledgeGraph(graph: KnowledgeGraph, seeds: string[], mode: 'related' | 'impact', maxDepth = 60): KnowledgeGraphPath[] {
  const nodes = new Set(graph.nodes.map(node => node.id));
  if (!Number.isSafeInteger(maxDepth) || maxDepth < 1 || maxDepth > 60 || seeds.some(id => !nodes.has(id))) throw new Error('Invalid knowledge graph query.');
  const adjacency = new Map<string, { target: string; edge: KnowledgeRelation }[]>();
  const link = (source: string, target: string, edge: KnowledgeRelation) => {
    const entries = adjacency.get(source) ?? [];
    entries.push({ target, edge });
    adjacency.set(source, entries);
  };
  for (const edge of graph.edges) {
    if (mode === 'related') {
      link(edge.from, edge.to, edge);
      link(edge.to, edge.from, edge);
    } else if (edge.kind === 'governs') {
      link(edge.from, edge.to, edge);
    } else if (edge.kind !== 'relates_to') {
      link(edge.to, edge.from, edge);
    }
  }
  for (const entries of adjacency.values()) entries.sort((a, b) => compare(a.target, b.target) || compare(relationKey(a.edge), relationKey(b.edge)));
  const seen = new Set(seeds), queue: KnowledgeGraphPath[] = [...seen].map(sourceId => ({ sourceId, seedSourceId: sourceId, path: [] }));
  const results: KnowledgeGraphPath[] = [];
  for (let i = 0; i < queue.length; i++) {
    const current = queue[i];
    if (current.path.length >= maxDepth) continue;
    for (const { target, edge } of adjacency.get(current.sourceId) ?? []) {
      if (seen.has(target)) continue;
      seen.add(target);
      const next = { sourceId: target, seedSourceId: current.seedSourceId, path: [...current.path, edge] };
      queue.push(next);
      results.push(next);
    }
  }
  return results;
}

/** Validate a recorded related path before crossing a context transport boundary. */
export function validKnowledgeGraphPath(graph: KnowledgeGraph, result: KnowledgeGraphPath): boolean {
  if (!result.path.length || result.path.length > 2) return false;
  const ids = new Set(graph.nodes.map(node => node.id));
  const edges = new Set(graph.edges.map(relationKey));
  if (!ids.has(result.seedSourceId) || !ids.has(result.sourceId)) return false;
  let current = result.seedSourceId;
  const seen = new Set([current]);
  for (const edge of result.path) {
    if (!edges.has(relationKey(edge)) || (edge.from !== current && edge.to !== current)) return false;
    current = edge.from === current ? edge.to : edge.from;
    if (seen.has(current)) return false;
    seen.add(current);
  }
  return current === result.sourceId;
}
