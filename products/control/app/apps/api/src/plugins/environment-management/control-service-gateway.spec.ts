import assert from 'node:assert/strict';
import { createHash, createHmac, randomUUID } from 'node:crypto';
import { createServer } from 'node:http';
import { once } from 'node:events';
import test from 'node:test';
import { controlServiceGatewayAudience, controlServiceGatewayHandler, controlServiceGatewayPath } from './control-service-gateway';

const secret = 'test-only-workspace-control-bridge-secret-32-bytes';
const actorId = '11111111-1111-4111-8111-111111111111';

async function withGateway(run: (origin: string, callCount: () => number) => Promise<void>) {
  const consumed = new Set<string>(), calls = { count: 0 };
  const server = createServer(controlServiceGatewayHandler({
    secret,
    allowLoopbackHttp: true,
    consumeNonce: async nonce => { if (consumed.has(nonce)) return false; consumed.add(nonce); return true; },
    dispatch: async payload => { calls.count++; return { ok: true, path: payload.path, actorId: payload.actorId }; },
  }));
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  const address = server.address();
  assert.ok(address && typeof address !== 'string');
  try { await run(`http://127.0.0.1:${address.port}`, () => calls.count); }
  finally { server.close(); await once(server, 'close'); }
}

function request(origin: string, payload: Record<string, unknown>, nonce = randomUUID(), overrides: Record<string, string> = {}) {
  const body = JSON.stringify(payload), expires = String(Date.now() + 10_000), requestId = randomUUID();
  const digest = createHash('sha256').update(body).digest('hex');
  const signature = createHmac('sha256', secret).update([
    'orbit-service-v1', 'POST', controlServiceGatewayPath, controlServiceGatewayAudience, expires, nonce, requestId, digest,
  ].join('\n')).digest('hex');
  const init: RequestInit = {
    method: 'POST', body,
    headers: {
      'content-type': 'application/json',
      'x-orbit-audience': controlServiceGatewayAudience,
      'x-orbit-expires': expires,
      'x-orbit-nonce': nonce,
      'x-orbit-request-id': requestId,
      'x-orbit-signature': overrides['x-orbit-signature'] || signature,
      ...Object.fromEntries(Object.entries(overrides).filter(([key]) => key !== 'x-orbit-signature')),
    },
  };
  return { url: `${origin}${controlServiceGatewayPath}`, init };
}

test('Control gateway accepts a signed, scoped Workspace read and rejects replay or tampering', async () => {
  await withGateway(async (origin, count) => {
    const payload = { path: '/environment-management/overview', method: 'GET', actorId };
    const signed = request(origin, payload);
    const response = await fetch(signed.url, signed.init);
    assert.equal(response.status, 200);
    assert.deepEqual(await response.json(), { ok: true, path: payload.path, actorId });
    assert.equal(count(), 1);
    const replay = await fetch(signed.url, signed.init);
    assert.equal(replay.status, 409);
    assert.equal(count(), 1);

    const forged = request(origin, payload, randomUUID(), { 'x-orbit-signature': '0'.repeat(64) });
    assert.equal((await fetch(forged.url, forged.init)).status, 401);
    assert.equal(count(), 1);

    const outOfScope = request(origin, { ...payload, path: '/auth/me' });
    assert.equal((await fetch(outOfScope.url, outOfScope.init)).status, 400);
    assert.equal(count(), 1);
  });
});
