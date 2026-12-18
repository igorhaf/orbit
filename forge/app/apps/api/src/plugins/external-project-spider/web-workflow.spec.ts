import { strict as assert } from 'node:assert';
import { test } from 'node:test';
import { runWebWorkflow, type WebWorkflowAdapter } from './web-workflow';
import { secureWebRequest } from './secure-web-request';

const target = async (url: string) => ({ url: new URL(url), hostname: new URL(url).hostname, address: '8.8.8.8', family: 4 });
function fixture() {
  const calls: string[] = [];
  const adapter: WebWorkflowAdapter = {
    navigate: async () => { calls.push('navigate'); },
    read: async () => { calls.push('read'); },
    fill: async () => { calls.push('fill'); },
    upload: async () => { calls.push('upload'); },
    submit: async () => { calls.push('submit'); },
  };
  return { calls, adapter };
}
test('workflow validates plan before interacting and isolates target', async () => {
  const { calls, adapter } = fixture();
  const result = await runWebWorkflow({ allowedHostname: 'example.org', steps: [{ id: 'n', kind: 'navigate', url: 'https://example.org/' }, { id: 'n', kind: 'submit', selector: '#go' }] }, adapter, target);
  assert.equal(result.errorCode, 'INVALID_STEP'); assert.deepEqual(calls, []);
  const other = await runWebWorkflow({ allowedHostname: 'example.org', steps: [{ id: 'n', kind: 'navigate', url: 'https://other.org/' }] }, adapter, target);
  assert.equal(other.errorCode, 'TARGET_REJECTED'); assert.deepEqual(calls, []);
});
test('submission errors are inconclusive and never automatically retried', async () => {
  const { calls, adapter } = fixture();
  adapter.submit = async () => { calls.push('submit'); throw new Error('secret must not leak'); };
  const result = await runWebWorkflow({ allowedHostname: 'example.org', steps: [{ id: 'n', kind: 'navigate', url: 'https://example.org/' }, { id: 's', kind: 'submit', selector: '#go' }] }, adapter, target);
  assert.deepEqual(result, { state: 'inconclusive', completedStepIds: ['n'], failedStepId: 's', errorCode: 'ADAPTER_ERROR' });
  assert.deepEqual(calls, ['navigate', 'submit']);
});
test('cancelled workflow performs no action', async () => {
  const { calls, adapter } = fixture(); const abort = new AbortController(); abort.abort();
  const result = await runWebWorkflow({ allowedHostname: 'example.org', signal: abort.signal, steps: [{ id: 'n', kind: 'navigate', url: 'https://example.org/' }] }, adapter, target);
  assert.equal(result.state, 'cancelled'); assert.deepEqual(calls, []);
});
test('secure request rejects invalid destinations and headers without network', async () => {
  for (const url of ['http://example.org/', 'https://user:pass@example.org/', 'https://other.org/', 'https://example.org:444/', 'https://example.org/#fragment']) {
    await assert.rejects(() => secureWebRequest({ url, allowedHostname: 'example.org', method: 'GET' }));
  }
  await assert.rejects(() => secureWebRequest({ url: 'https://example.org/', allowedHostname: 'example.org', method: 'GET', authorization: 'bad\r\nheader' }), /INVALID_REQUEST/);
});

test('errors after submission require reconciliation', async () => {
  const { calls, adapter } = fixture();
  adapter.read = async () => { calls.push('read'); throw new Error('failed'); };
  const result = await runWebWorkflow({ allowedHostname: 'example.org', steps: [
    { id: 'n', kind: 'navigate', url: 'https://example.org/' },
    { id: 's', kind: 'submit', selector: '#go' },
    { id: 'r', kind: 'read', selector: '#confirmation' },
  ] }, adapter, target);
  assert.deepEqual(result, { state: 'inconclusive', completedStepIds: ['n', 's'], failedStepId: 'r', errorCode: 'ADAPTER_ERROR' });
  assert.deepEqual(calls, ['navigate', 'submit', 'read']);
});
