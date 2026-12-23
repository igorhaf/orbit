import test from 'node:test';
import assert from 'node:assert/strict';
import { runRecordOperation } from '../../application/record-operation';
import { PostgresRecordStore } from '../../infrastructure/record-store';
import type { Db } from '../../db';

const key = { workspace: 'workspace', plugin: 'plugin', user: 'actor', operation: 'id', hash: 'hash' };
function fixture(replay: boolean) {
  const events: string[] = [];
  const client = {
    async query(sql: string, values: unknown[]) {
      if (sql.includes('pg_advisory_xact_lock')) {
        assert.deepEqual(values, ['workspace:plugin:actor:id']);
        events.push('lock');
      } else if (sql.startsWith('SELECT request_hash')) {
        assert.deepEqual(values, ['workspace', 'plugin', 'actor', 'id']);
        events.push('read');
        return { rows: replay ? [{ request_hash: 'hash', response: 'sealed' }] : [] };
      } else events.push(sql);
      return { rows: [] };
    },
    release() {
      events.push('release');
    },
  };
  const store = new PostgresRecordStore({ pool: { connect: async () => client } } as unknown as Db);
  const policy = {
    enabled: () => true,
    conflict(message: string): never {
      throw new Error(message);
    },
    seal: () => assert.fail('unexpected seal'),
    open(value: string) {
      assert.equal(value, 'sealed');
      events.push('open');
      return 'visible';
    },
  };
  return { store, policy, events };
}
test('record replay releases the transaction before opening a stored result without repeating work', async () => {
  const { store, policy, events } = fixture(true);
  assert.equal(await runRecordOperation<string>(store, key, async () => assert.fail(), policy), 'visible');
  assert.deepEqual(events, ['BEGIN', 'lock', 'read', 'COMMIT', 'release', 'open']);
});
test('record operation rolls back on plugin deactivation before persisting a result', async () => {
  const { store, policy, events } = fixture(false);
  await assert.rejects(
    runRecordOperation(
      store,
      key,
      async () => {
        events.push('work');
        return 'result';
      },
      { ...policy, enabled: () => false },
    ),
    /Plugin desativado/,
  );
  assert.deepEqual(events, ['BEGIN', 'lock', 'read', 'work', 'ROLLBACK', 'release']);
});
