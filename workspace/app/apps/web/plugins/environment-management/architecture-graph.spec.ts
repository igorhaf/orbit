import assert from 'node:assert/strict';
import test from 'node:test';
import registry from '../../public/architecture-registry.json';
import {architectureGraph,graphNodeWidth} from './architecture-graph';

test('all registered flows render every structural node once with bounded coordinates', () => {
  for (const view of registry.views) {
    const graph = architectureGraph(view.paths);
    const expected = new Set(view.paths.flat());
    // These approved flows include revision, knowledge and recovery feedback.
    assert.equal(graph.cyclic, ['consistency','context','attached_agents'].includes(view.id), view.id);
    assert.equal(graph.nodes.length, expected.size, view.id);
    assert.equal(new Set(graph.edges.map(edge => edge.id)).size, graph.edges.length, view.id);
    for (const point of graph.nodes) {
      assert.ok(point.x >= 0 && point.x + graphNodeWidth <= graph.width, `${view.id}: ${point.id}`);
      assert.ok(point.y >= 0 && point.y < graph.height, `${view.id}: ${point.id}`);
    }
  }
});

test('collapsing a branch retains shared descendants reachable from another parent', () => {
  const paths = [['root', 'left', 'shared', 'end'], ['root', 'right', 'shared', 'end']];
  const graph = architectureGraph(paths, new Set(['left']));
  assert.ok(graph.nodes.some(node => node.id === 'shared'));
  assert.ok(graph.edges.some(edge => edge.id === 'right>shared'));
  assert.ok(!graph.edges.some(edge => edge.id === 'left>shared'));
  const rootOnly = architectureGraph(paths, new Set(['root']));
  assert.deepEqual(rootOnly.nodes.map(node => node.id), ['root']);
});

test('a cyclic source graph is reported without an infinite traversal', () => {
  const graph = architectureGraph([['a', 'b', 'c', 'a']]);
  assert.equal(graph.cyclic, true);
  assert.equal(graph.nodes.length, 3);
});


test('architecture catalog hierarchy covers each component independently of flow edges', () => {
  const nodes = new Map(registry.nodes.map(node => [node.id, node]));
  const visited = new Set<string>();
  const walk = (id:string) => {
    assert.ok(!visited.has(id), `duplicate or cyclic hierarchy: ${id}`);
    visited.add(id);
    const node = nodes.get(id)!;
    assert.ok(node.responsibility && node.interface.input && node.interface.output);
    assert.ok(node.ownership.module && node.ownership.source);
    for (const child of node.children) {
      assert.equal(nodes.get(child)?.parent,id);
      walk(child);
    }
  };
  for (const root of registry.nodes.filter(node => node.parent === null)) walk(root.id);
  assert.equal(visited.size,nodes.size);
  assert.equal(nodes.get('control')?.parent,'workspace');
  assert.equal(nodes.get('memory')?.parent,'ce');
  assert.equal(Array.from<string>(nodes.get('memory')?.instrumentation.components||[]).includes('memory'),true);
  const expected = new Set(registry.views.flatMap(view => view.paths.flatMap(path => path.slice(1).map((next,index) => `${path[index]}>${next}`))));
  assert.deepEqual(new Set(registry.relations.map(relation=>relation.id)),expected);
});
