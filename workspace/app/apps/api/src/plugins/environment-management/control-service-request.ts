import { createHash, createHmac, randomUUID } from 'node:crypto';
import { HttpException } from '@nestjs/common';

export const controlServiceGatewayPath = '/internal/workspace/control-proxy';
export const controlServiceGatewayAudience = 'orbit-workspace-control';

function serviceRequest(origin: string, path: string, method: 'GET' | 'POST', body: Record<string, unknown> | undefined, actorId: string, secret: string, allowLoopbackHttp: boolean) {
  const base = new URL(origin);
  const loopback = /^http:\/\/(?:127\.0\.0\.1|\[::1\])(?::[0-9]+)?\/?$/.test(origin);
  if (base.username || base.password || base.pathname !== '/' || base.search || base.hash || (base.protocol !== 'https:' && !(allowLoopbackHttp && loopback))) {
    throw new Error('Origem privada do Control inválida.');
  }
  if (secret.length < 32) throw new Error('Chave da ponte privada indisponível.');
  if (!/^\/[a-zA-Z0-9/?=&%._:-]{1,1500}$/.test(path) || path.includes('..') || path.includes('\\') || /%(?![0-9a-f]{2})/i.test(path)) throw new Error('Rota do Control inválida.');

  const target = new URL(controlServiceGatewayPath, base.origin);
  const serialized = JSON.stringify({ path, method, ...(body ? { body } : {}), actorId });
  if (Buffer.byteLength(serialized, 'utf8') > 1024 * 1024) throw new Error('Solicitação ao Control excede o limite.');
  const expires = String(Date.now() + 30_000), nonce = randomUUID(), requestId = randomUUID();
  const digest = createHash('sha256').update(serialized).digest('hex');
  const signature = createHmac('sha256', secret).update([
    'orbit-service-v1', 'POST', target.pathname, controlServiceGatewayAudience, expires, nonce, requestId, digest,
  ].join('\n')).digest('hex');
  return new Request(target, {
    method: 'POST', body: serialized, redirect: 'error', signal: AbortSignal.timeout(20_000),
    headers: {
      'content-type': 'application/json',
      'x-orbit-audience': controlServiceGatewayAudience,
      'x-orbit-expires': expires,
      'x-orbit-nonce': nonce,
      'x-orbit-request-id': requestId,
      'x-orbit-signature': signature,
    },
  });
}

export async function callControlService(origin: string, path: string, method: 'GET' | 'POST', body: Record<string, unknown> | undefined, actorId: string) {
  const secret = process.env.ORBIT_ENVIRONMENT_CONTROL_SECRET || '';
  let request: Request;
  try {
    request = serviceRequest(origin, path, method, body, actorId, secret, process.env.ORBIT_ENVIRONMENT_CONTROL_ALLOW_LOOPBACK_HTTP === '1');
  } catch {
    throw new HttpException('A ponte autenticada do Control não está configurada corretamente.', 503);
  }
  let response: Response;
  try {
    response = await fetch(request);
  } catch {
    throw new HttpException('O Control não respondeu. As operações já registradas continuam disponíveis.', 503);
  }
  let result: unknown;
  try { result = await response.json(); } catch { result = { message: 'Resposta inválida do Control.' }; }
  if (!response.ok) throw new HttpException(
    typeof result === 'string' ? result : result && typeof result === 'object' && !Array.isArray(result) ? result as Record<string, unknown> : { message: 'Falha na solicitação ao Control.' },
    response.status,
  );
  return result;
}
