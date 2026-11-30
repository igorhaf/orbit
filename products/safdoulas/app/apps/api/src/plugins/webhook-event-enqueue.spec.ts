import assert from 'node:assert/strict';
import test from 'node:test';
import { enqueueWebhookEvent } from './webhook-event-enqueue';

test('webhook event and matching deliveries are written in one idempotent SQL statement', async () => {
  const calls: Array<{ sql: string; values: unknown[] }> = [];
  const client = { async query(sql: string, values: unknown[]) { calls.push({ sql, values }); return { rows: [] }; } };

  await enqueueWebhookEvent(client as never, {
    id: 'record-1', workspace_id: 'workspace-1', plugin_id: 'gastro-clinic', kind: 'patient', state: 'active', revision: 3,
  }, 'gastro-clinic.patient.updated', 2);

  assert.equal(calls.length, 1);
  assert.match(calls[0].sql, /matching_subscriptions AS MATERIALIZED/);
  assert.match(calls[0].sql, /WHERE EXISTS \(SELECT 1 FROM matching_subscriptions\)/);
  assert.match(calls[0].sql, /INSERT INTO webhook_events[\s\S]*ON CONFLICT\(workspace_id,record_id,revision,event_type\) DO NOTHING/);
  assert.match(calls[0].sql, /INSERT INTO webhook_deliveries[\s\S]*CROSS JOIN inserted_event/);
  assert.match(calls[0].sql, /ON CONFLICT\(subscription_id,event_id\) DO NOTHING/);
  assert.deepEqual(calls[0].values, ['workspace-1', 'record-1', 'gastro-clinic', 'patient', 'active', 3, 'gastro-clinic.patient.updated', 2]);
});

test('webhook event contract rejects malformed types and versions before SQL', async () => {
  let calls = 0;
  const client = { async query() { calls++; return { rows: [] }; } };
  const resource = { id: 'record-1', workspace_id: 'workspace-1', plugin_id: 'forms', kind: 'form', state: 'draft', revision: 1 };

  await assert.rejects(() => enqueueWebhookEvent(client as never, resource, 'record.updated', 0), /Contrato de webhook inválido/);
  await assert.rejects(() => enqueueWebhookEvent(client as never, resource, 'Invalid Type', 1), /Contrato de webhook inválido/);
  assert.equal(calls, 0);
});
