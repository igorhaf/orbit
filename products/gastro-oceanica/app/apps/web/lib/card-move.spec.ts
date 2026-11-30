import test from 'node:test';
import assert from 'node:assert/strict';
import { planCardMove } from './card-move';

const list = (id: string, ...cardIds: string[]) => ({
  id,
  cards: cardIds.map((cardId, position) => ({ id: cardId, list_id: id, position })),
});

test('single card move is atomic and undo restores its original list and position', () => {
  const lists = [list('source', 'a', 'b', 'c'), list('target', 'd', 'e')];
  const plan = planCardMove(lists, 'b', [], 'target', 'e');

  assert.ok(plan);
  assert.deepEqual(plan.ids, ['b']);
  assert.deepEqual(plan.nextLists.map(item => item.cards.map(card => card.id)), [['a', 'c'], ['d', 'b', 'e']]);
  assert.deepEqual(plan.undo, [{ path: '/cards/move', method: 'POST', body: { card_ids: ['b'], list_id: 'source', position: 1 } }]);
  assert.deepEqual(plan.redo, [{ path: '/cards/move', method: 'POST', body: { card_ids: ['b'], list_id: 'target', position: 1 } }]);
});

test('selected cards retain board order and can be restored across their original lists', () => {
  const lists = [list('first', 'a', 'b', 'c'), list('second', 'd', 'e'), list('target', 'f')];
  const plan = planCardMove(lists, 'b', ['e', 'b'], 'target');

  assert.ok(plan);
  assert.deepEqual(plan.ids, ['b', 'e']);
  assert.deepEqual(plan.nextLists.map(item => item.cards.map(card => card.id)), [['a', 'c'], ['d'], ['f', 'b', 'e']]);
  assert.deepEqual(plan.undo.map(item => item.body), [
    { card_ids: ['b'], list_id: 'first', position: 1 },
    { card_ids: ['e'], list_id: 'second', position: 1 },
  ]);
  assert.deepEqual(plan.redo[0].body, { card_ids: ['b', 'e'], list_id: 'target', position: 1 });
});

test('dropping on a selected card or a missing destination is a no-op', () => {
  const lists = [list('source', 'a', 'b'), list('target', 'c')];
  assert.equal(planCardMove(lists, 'a', ['a', 'b'], 'target', 'b'), null);
  assert.equal(planCardMove(lists, 'a', [], 'missing'), null);
});
