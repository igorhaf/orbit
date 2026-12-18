import assert from 'node:assert/strict';
import test from 'node:test';
import { setCardArchivedWithCardsPlugin } from '../plugins/cards-archive';

test('archive and restore use returned rows and preserve the optimistic revision', async () => {
  const calls: Array<{sql: string; params: unknown[]}> = [];
  let matches = true;
  const db = { async query(sql: string, params: unknown[] = []) {
    calls.push({sql, params});
    return matches ? [{id: 'card'}] : [];
  } } as never;
  assert.equal(await setCardArchivedWithCardsPlugin(db, 'card', true, 3), true);
  matches = false;
  assert.equal(await setCardArchivedWithCardsPlugin(db, 'card', true, 2), false);
  assert.equal(await setCardArchivedWithCardsPlugin(db, 'card', false, 2, {touchUpdatedAt:true}), false);
  matches = true;
  assert.equal(await setCardArchivedWithCardsPlugin(db, 'card', false), true);
  assert.deepEqual(calls.map(call => call.params), [['card', 3], ['card', 2], ['card', 2], ['card', null]]);
  for (const call of calls) {
    assert.match(call.sql, /card_revision=\$2/);
    assert.match(call.sql, /RETURNING id$/);
  }
  assert.match(calls[2].sql, /archived_at IS NOT NULL/);
  assert.match(calls[2].sql, /updated_at=now/);
  assert.doesNotMatch(calls[3].sql, /updated_at=now/);
});
