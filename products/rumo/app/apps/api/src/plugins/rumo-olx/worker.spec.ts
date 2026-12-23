import { strict as assert } from 'node:assert';
import { test } from 'node:test';
import { RumoOlxWorker, type AdapterResult, type OlxOperationAdapter } from './worker';
import type { ClaimedOperation } from './operation-ledger';

const sync: AdapterResult = {
  state: 'synchronized',
  externalId: '42',
  url: 'https://www.olx.com.br/42',
  snapshot: { title: 'Mesa', description: null, priceCents: null, availability: null },
};
function fixture(kind: ClaimedOperation['kind'], result: AdapterResult | null = sync, enabled = true) {
  const operation: ClaimedOperation = {
    id: 'op',
    owner_id: 'owner',
    listing_id: 'item',
    kind,
    state: 'running',
    attempts: 1,
    lease_id: 'lease',
    lease_until: new Date(Date.now() + 60000),
  };
  const queries: string[] = [],
    events: string[] = [],
    sessions: unknown[] = [],
    results: unknown[][] = [];
  const db = {
    query: async (sql: string) => queries.push(sql),
    one: async (sql: string, args: string[]) => {
      queries.push(sql);
      if (sql.includes('rumo_olx_sessions')) {
        assert.deepEqual(args, ['owner']);
        return null;
      }
      assert.deepEqual(args, ['item', 'owner']);
      return { id: 'item' };
    },
  };
  const ledger = {
    recoverExpired: async () => {},
    claim: async () => operation,
    workerSynchronized: async () => ({ sync_state: 'partial' }),
    workerResult: async (...args: unknown[]) => results.push(args),
  };
  const notifications = {
    publish: async (_: string, owner: string, e: { kind: string }) => {
      assert.equal(owner, 'owner');
      events.push(e.kind);
    },
  };
  const adapter: OlxOperationAdapter | undefined = result
    ? {
        execute: async ({ session }) => {
          sessions.push(session);
          return result;
        },
      }
    : undefined;
  const worker = new RumoOlxWorker(
    db as never,
    ledger as never,
    { isEnabled: () => enabled } as never,
    notifications as never,
    adapter,
  );
  return { worker, queries, events, sessions, results };
}
test('public OLX sync avoids private session reads and overlapping ticks', async () => {
  const f = fixture('sync');
  await Promise.all([f.worker.tick(), f.worker.tick()]);
  assert.deepEqual(f.sessions, [{}]);
  assert.deepEqual(f.events, ['listing_synced']);
  assert.equal(f.queries.length, 2);
  assert.ok(f.queries.every((q) => !q.includes('rumo_olx_sessions')));
});
test('publish and update require a session before external dispatch', async () => {
  for (const kind of ['publish', 'update'] as const) {
    const f = fixture(kind);
    await f.worker.tick();
    assert.deepEqual(f.sessions, []);
    assert.deepEqual(f.results, [['op', 'lease', 'intervention', 'AUTHENTICATION_REQUIRED']]);
    assert.equal(f.queries.length, 3);
  }
});
test('public sync rejects publication and confirmation outcomes', async () => {
  for (const result of [
    { state: 'published', externalId: '42', url: sync.url },
    { state: 'awaiting_confirmation', correlationId: 'abc' },
  ] as const) {
    const f = fixture('sync', result);
    await f.worker.tick();
    assert.deepEqual(f.results, [['op', 'lease', 'inconclusive', 'INVALID_SYNC_RESULT']]);
    assert.deepEqual(f.events, ['operation_attention']);
  }
});
test('disabled plugin and unavailable adapter avoid listing and session access', async () => {
  const disabled = fixture('sync', sync, false);
  await disabled.worker.tick();
  assert.equal(disabled.queries.length, 0);
  const absent = fixture('update', null);
  await absent.worker.tick();
  assert.equal(absent.queries.length, 1);
  assert.deepEqual(absent.results, [['op', 'lease', 'intervention', 'ADAPTER_UNAVAILABLE']]);
});
