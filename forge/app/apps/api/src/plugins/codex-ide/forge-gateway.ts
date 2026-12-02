import {createHash, createHmac, timingSafeEqual} from 'node:crypto';

export const forgeGatewayPath = '/internal/workspace/codex';
export const forgeGatewayAudience = 'orbit-forge-codex';
const maxAgeMs = 120_000;
const token = /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/;

export function authenticateForgeGateway(input: {
  secret: string;
  method: string;
  path: string;
  rawBody: Buffer;
  audience: string;
  expires: string;
  nonce: string;
  requestId: string;
  signature: string;
  now?: number;
}): boolean {
  const {secret, method, path, rawBody, audience, expires, nonce, requestId, signature, now = Date.now()} = input;
  if (secret.length < 32 || method !== 'POST' || path !== forgeGatewayPath || audience !== forgeGatewayAudience) return false;
  if (!/^\d{13}$/.test(expires) || Number(expires) <= now || Number(expires) > now + maxAgeMs) return false;
  if (!token.test(nonce) || !token.test(requestId) || !/^[0-9a-f]{64}$/.test(signature)) return false;
  const digest = createHash('sha256').update(rawBody).digest('hex');
  const expected = createHmac('sha256', secret)
    .update(['orbit-service-v1', method, path, audience, expires, nonce, requestId, digest].join('\n'))
    .digest();
  return timingSafeEqual(expected, Buffer.from(signature, 'hex'));
}

export function directLoopback(address: string | undefined): boolean {
  return address === '127.0.0.1' || address === '::ffff:127.0.0.1' || address === '::1';
}
