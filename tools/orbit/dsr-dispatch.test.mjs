import test from 'node:test';
import assert from 'node:assert/strict';
import { workspaceDemandDispatcher } from './dsr-dispatch.mjs';

const card = { id: '00000000-0000-4000-8000-000000000001', boardId: '00000000-0000-4000-8000-000000000002', environmentId: 'orbit-dev', expectedCardRevision: 4, expectedDevelopmentFacetRevision: 2 };
const runId = '00000000-0000-4000-8000-000000000003';
const context = { root: '/fixture', config: { runtimes: [{ id: 'prod', apiPort: 4000, app: 'workspace/app' }] } };
const env = () => ({ ORBIT_BOOTSTRAP_ROOT_EMAIL: 'fixture@example.invalid', ORBIT_BOOTSTRAP_ROOT_PASSWORD: 'fixture-only' });
function fixture(overrides = {}) {
  const calls = [];
  const request = async (url, options) => {
    const path = new URL(url).pathname;
    assert.equal(new URL(url).origin, 'http://127.0.0.1:4000');
    assert.equal(options.redirect, 'error');
    calls.push({ path, method: options.method, body: options.body ? JSON.parse(options.body) : null });
    if (path === '/auth/login') return Response.json({ token: 'synthetic-session', user: { is_root: true } });
    assert.equal(options.headers.authorization, 'Bearer synthetic-session');
    if (path === `/boards/${card.boardId}`) return Response.json({ id: card.boardId, project_environment_id: overrides.environmentId ?? card.environmentId, lists: [{ cards: [{ id: card.id, card_revision: overrides.cardRevision ?? 4 }] }] });
    if (path === `/cards/${card.id}/facets`) return Response.json({ development: { revision: overrides.facetRevision ?? 2 } });
    if (path === `/cards/${card.id}/runs`) return Response.json({ id: runId, status: 'queued' });
    if (path === `/execution/runs/${runId}` && overrides.pollUnavailable) return new Response('', { status: 503 });
    if (path === `/execution/runs/${runId}`) return Response.json({ id: runId, status: overrides.status ?? 'success', stage: 'validation', logsCursor: '12', output: { secret: 'never return raw output' } });
    throw new Error('Unexpected route');
  };
  return { calls, dispatch: workspaceDemandDispatcher(context, { request, readEnvironment: env, waitMs: 500, intervalMs: 1 }) };
}

test('DSR dispatch uses the actual versioned Workspace run contract and returns a bounded receipt', async () => {
  const f = fixture(), result = await f.dispatch(card, 'dsr:fixture');
  assert.deepEqual(result, { runId, status: 'success', terminal: true, stage: 'validation' });
  assert.deepEqual(f.calls[3], { path: `/cards/${card.id}/runs`, method: 'POST', body: { request_key: 'dsr:fixture', expected_card_revision: 4, expected_development_facet_revision: 2 } });
  assert.equal(f.calls.length, 5);
});

test('mismatched environment, card revision or development revision blocks enqueue', async () => {
  for (const overrides of [{ environmentId: 'fixture' }, { cardRevision: 5 }, { facetRevision: 3 }]) {
    const f = fixture(overrides);
    await assert.rejects(() => f.dispatch(card, 'dsr:fixture'), /esperado|revisão/);
    assert.equal(f.calls.some(call => call.path.endsWith('/runs')), false);
  }
});

test('an actual failed run remains failed and a bounded wait does not manufacture success', async () => {
  const f = fixture({ status: 'failed' });
  assert.equal((await f.dispatch(card, 'dsr:fixture')).status, 'failed');
  const pending = workspaceDemandDispatcher(context, { request: async (url, options) => {
    const path = new URL(url).pathname;
    if (path === '/auth/login') return Response.json({ token: 'fixture', user: { is_root: true } });
    if (path === `/boards/${card.boardId}`) return Response.json({ id: card.boardId, project_environment_id: card.environmentId, lists: [{ cards: [{ id: card.id, card_revision: 4 }] }] });
    if (path === `/cards/${card.id}/facets`) return Response.json({ development: { revision: 2 } });
    return Response.json({ id: runId, status: 'running' });
  }, readEnvironment: env, waitMs: 0 });
  assert.deepEqual(await pending(card, 'dsr:fixture'), { runId, status: 'running', terminal: false, stage: null });
});


test('after accepted enqueue an unavailable observation retains the run identity and known status', async () => {
  const f = fixture({ pollUnavailable: true });
  assert.deepEqual(await f.dispatch(card, 'dsr:fixture'), { runId, status: 'queued', terminal: false, stage: null, observationError: 'workspace-status-unavailable' });
});
