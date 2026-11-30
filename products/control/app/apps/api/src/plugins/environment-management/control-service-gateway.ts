import { createHash, createHmac, timingSafeEqual } from 'node:crypto';
import type { IncomingMessage, ServerResponse } from 'node:http';
import { HttpException } from '@nestjs/common';

export const controlServiceGatewayPath = '/internal/workspace/control-proxy';
export const controlServiceGatewayAudience = 'orbit-workspace-control';
const maxAgeMs = 30_000;
const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const header = (req: IncomingMessage, name: string) => {
  const value = req.headers[name];
  return typeof value === 'string' ? value : '';
};
const directLoopback = (address: string | undefined) => address === '127.0.0.1' || address === '::ffff:127.0.0.1' || address === '::1';

export type ControlServiceRequest = {
  path: string;
  method: 'GET' | 'POST';
  actorId: string;
  body?: Record<string, unknown>;
};

function validTarget(path: unknown, method: unknown): path is string {
  if (typeof path !== 'string' || !path.startsWith('/') || path.startsWith('//') || path.includes('\\') || /[\r\n\0]/.test(path)) return false;
  let parsed: URL;
  try { parsed = new URL(path, 'http://control.invalid'); } catch { return false; }
  if (parsed.origin !== 'http://control.invalid' || parsed.hash || parsed.pathname.includes('..') || /%2f|%5c/i.test(parsed.pathname)) return false;
  const route = parsed.pathname;
  if (method === 'GET') {
    if (!/^\/environment-management(?:\/(?:overview|rag|runtime|environments|provision\/(?:workspaces|options)|jobs(?:\/[0-9a-f-]{36}(?:\/log)?)?|ai-metrics))?$/.test(route)
      && !/^\/spider-operations(?:\/jobs\/[a-zA-Z0-9][a-zA-Z0-9._:-]{0,119}\/(?:logs|demands))?$/.test(route)) return false;
    if (route.endsWith('/ai-metrics')) return [...parsed.searchParams.keys()].every(key => key === 'days') && ['7', '30', '90'].includes(parsed.searchParams.get('days') || '30');
    if (route.endsWith('/logs')) return [...parsed.searchParams.keys()].every(key => key === 'after') && (parsed.searchParams.get('after') || '').length <= 200;
    return parsed.search === '';
  }
  if (method !== 'POST' || parsed.search) return false;
  return /^\/environment-management\/(?:plans|jobs|provision\/environments|provision\/workspace-project|applications\/[a-z][a-z0-9-]{0,79}\/actions|docker\/[a-zA-Z0-9][a-zA-Z0-9_.:-]{0,127}\/stop)$/.test(route)
    || /^\/spider-operations\/jobs\/[a-zA-Z0-9][a-zA-Z0-9._:-]{0,119}\/(?:demands\/[a-zA-Z0-9][a-zA-Z0-9._:-]{0,119}\/approve|actions)$/.test(route);
}

function verify(input: {
  secret: string; method: string; path: string; rawBody: Buffer; audience: string; expires: string;
  nonce: string; requestId: string; signature: string; now?: number;
}) {
  const { secret, method, path, rawBody, audience, expires, nonce, requestId, signature, now = Date.now() } = input;
  if (secret.length < 32 || method !== 'POST' || path !== controlServiceGatewayPath || audience !== controlServiceGatewayAudience) return false;
  if (!/^\d{13}$/.test(expires) || Number(expires) <= now || Number(expires) > now + maxAgeMs
    || !uuid.test(nonce) || !uuid.test(requestId) || !/^[0-9a-f]{64}$/.test(signature)) return false;
  const digest = createHash('sha256').update(rawBody).digest('hex');
  const expected = createHmac('sha256', secret).update([
    'orbit-service-v1', method, path, audience, expires, nonce, requestId, digest,
  ].join('\n')).digest();
  return timingSafeEqual(expected, Buffer.from(signature, 'hex'));
}

function httpError(error: unknown) {
  if (error instanceof HttpException) {
    const status = error.getStatus();
    const response = error.getResponse();
    return { status, body: typeof response === 'string' ? { message: response } : response };
  }
  return { status: 503, body: { message: 'O serviço do Control não conseguiu concluir a solicitação.' } };
}

export function controlServiceGatewayHandler(options: {
  secret?: string;
  allowLoopbackHttp: boolean;
  consumeNonce: (nonce: string, expiryMs: number) => Promise<boolean>;
  dispatch: (request: ControlServiceRequest) => Promise<unknown>;
}) {
  return async (req: IncomingMessage, res: ServerResponse) => {
    const reply = (status: number, body?: unknown) => {
      if (!res.headersSent) res.writeHead(status, { 'Cache-Control': 'no-store', ...(body === undefined ? {} : { 'Content-Type': 'application/json' }) });
      if (!res.writableEnded) res.end(body === undefined ? undefined : JSON.stringify(body));
      req.resume();
    };
    if (req.method !== 'POST' || req.url !== controlServiceGatewayPath) { reply(404); return; }
    const tls = 'encrypted' in req.socket && req.socket.encrypted === true;
    const loopback = options.allowLoopbackHttp && directLoopback(req.socket.remoteAddress)
      && !Object.keys(req.headers).some(name => name === 'forwarded' || name.startsWith('x-forwarded-'));
    if (req.headers.authorization !== undefined || req.headers.cookie !== undefined || req.headers['x-orbit-profile-simulation'] !== undefined
      || req.headers['x-orbit-act-as'] !== undefined || (!tls && !loopback)) { reply(403, { message: 'Acesso negado.' }); return; }
    const secret = options.secret || '';
    if (secret.length < 32) { reply(503, { message: 'A ponte autenticada do Control não está configurada.' }); return; }
    if (header(req, 'content-type').split(';', 1)[0].trim().toLowerCase() !== 'application/json'
      || (req.headers['content-encoding'] !== undefined && header(req, 'content-encoding') !== 'identity')) { reply(415, { message: 'Formato de solicitação inválido.' }); return; }
    const chunks: Buffer[] = [];
    let size = 0;
    try {
      for await (const chunk of req.iterator({ destroyOnReturn: false })) {
        if (!Buffer.isBuffer(chunk)) { reply(400, { message: 'Corpo inválido.' }); return; }
        size += chunk.length;
        if (size > 1024 * 1024) { reply(413, { message: 'Solicitação excede o limite.' }); return; }
        chunks.push(chunk);
      }
    } catch { if (!res.destroyed) reply(400, { message: 'Corpo inválido.' }); return; }
    const rawBody = Buffer.concat(chunks, size);
    const nonce = header(req, 'x-orbit-nonce'), expires = header(req, 'x-orbit-expires');
    if (!verify({
      secret, method: req.method, path: req.url, rawBody, nonce, expires,
      audience: header(req, 'x-orbit-audience'), requestId: header(req, 'x-orbit-request-id'), signature: header(req, 'x-orbit-signature'),
    })) { reply(401, { message: 'Assinatura da ponte inválida ou expirada.' }); return; }
    try {
      if (!await options.consumeNonce(nonce, Number(expires))) { reply(409, { message: 'Solicitação já processada.' }); return; }
      if (Number(expires) <= Date.now()) { reply(401, { message: 'Assinatura da ponte expirada.' }); return; }
      let value: unknown;
      try { value = JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(rawBody)); }
      catch { reply(400, { message: 'Solicitação inválida.' }); return; }
      if (!value || typeof value !== 'object' || Array.isArray(value)) { reply(400, { message: 'Solicitação inválida.' }); return; }
      const payload = value as Record<string, unknown>;
      if (Object.keys(payload).some(key => !['path', 'method', 'body', 'actorId'].includes(key))
        || !validTarget(payload.path, payload.method) || !uuid.test(String(payload.actorId || ''))
        || (payload.body !== undefined && (!payload.body || typeof payload.body !== 'object' || Array.isArray(payload.body)))) {
        reply(400, { message: 'Solicitação inválida.' }); return;
      }
      const result = await options.dispatch(payload as unknown as ControlServiceRequest);
      reply(200, result);
    } catch (error) {
      const result = httpError(error);
      reply(result.status, result.body);
    }
  };
}
