import { test } from 'node:test';
import assert from 'node:assert/strict';
import { compareJsonTrees, compareTextLines } from './json-tree-diff';

test('compares keys, missing and null, types and nested changes', () => {
  const diff = compareJsonTrees({ nested: { a: 1, removed: null }, type: '1' },
    { type: 1, nested: { a: 2, added: null } });
  const nested = diff.children.find(node => node.label === 'nested')!;
  assert.equal(nested.changes, 3);
  assert.deepEqual(nested.children.map(node => node.kind), ['modified', 'added', 'removed']);
  assert.equal(diff.children.find(node => node.label === 'type')?.kind, 'type-changed');
  assert.equal(compareJsonTrees({ b: 2, a: 1 }, { a: 1, b: 2 }).changes, 0);
});

test('tracks stable ids and preserves order for ordinary arrays', () => {
  const moved = compareJsonTrees([{ id: 'a', x: 1 }, { id: 'b', x: 2 }], [{ id: 'b', x: 3 }, { id: 'a', x: 1 }]);
  assert.equal(moved.children[0].kind, 'moved');
  assert.equal(moved.children[1].kind, 'moved');
  assert.equal(moved.children[1].children.find(node => node.label === 'x')?.kind, 'modified');
  assert.equal(compareJsonTrees([1, 2], [2, 1]).changes, 2);
  assert.equal(compareJsonTrees({ 'a/b': 1 }, { 'a/b': 2 }).children[0].pointer, '/a~1b');
});

test('keeps distinct row keys when a removed item and its successor share an index', () => {
  const diff = compareJsonTrees([{ id: 'a' }, { id: 'b' }], [{ id: 'b' }]);
  assert.equal(diff.children[0].pointer, diff.children[1].pointer);
  assert.notEqual(diff.children[0].key, diff.children[1].key);
  assert.equal(diff.children[0].kind, 'removed');
  assert.equal(diff.children[1].kind, 'moved');
});

test('compares long text without losing the changed lines', () => {
  assert.deepEqual(compareTextLines('first\nold\nlast', 'first\nnew\nlast'), {
    unchangedBefore: 1, removed: 'old', added: 'new', unchangedAfter: 1,
  });
});
