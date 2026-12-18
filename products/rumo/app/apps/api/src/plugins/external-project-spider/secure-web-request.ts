import { Agent, request } from 'node:https';
import type { LookupFunction } from 'node:net';
import { resolvePublicHttpTarget, UnsafeSpiderTargetError } from './crawler';

export type SecureWebResponse = { status: number; contentType: string; body: Buffer };
export type SecureWebRequest = {
  url: string;
  allowedHostname: string;
  method: 'GET' | 'POST' | 'PUT' | 'DELETE';
  accept?: string;
  /** Credentials are supplied per request and are never included in errors or logs. */
  authorization?: string;
  contentType?: string;
  body?: Buffer;
  signal?: AbortSignal;
};
const MAX_BYTES = 1_048_576;
const TIMEOUT_MS = 10_000;

/**
 * HTTPS-only, exact-host, public-IP pinned request. No redirects, cookie jar,
 * logging or retries. A query string is permitted; its contents are not logged.
 * Application code must classify uncertain mutation results and reconcile them.
 */
export async function secureWebRequest(input: SecureWebRequest): Promise<SecureWebResponse> {
  let url: URL;
  try { url = new URL(input.url); } catch { throw new UnsafeSpiderTargetError(); }
  if (url.protocol !== 'https:' || url.username || url.password || url.hash || url.port && url.port !== '443' || url.hostname.toLowerCase() !== input.allowedHostname.toLowerCase() || input.url.length > 8192) throw new UnsafeSpiderTargetError();
  if (!['GET', 'POST', 'PUT', 'DELETE'].includes(input.method) || input.body && input.body.length > MAX_BYTES || input.method === 'GET' && input.body) throw new Error('INVALID_REQUEST');
  if (input.authorization && (input.authorization.length > 8192 || /[\r\n]/.test(input.authorization)) || input.contentType && (input.contentType.length > 200 || /[\r\n]/.test(input.contentType)) || input.accept && (input.accept.length > 200 || /[\r\n]/.test(input.accept))) throw new Error('INVALID_REQUEST');
  // Resolve using the shared spider boundary, retaining the query only for the
  // outgoing request. The resolved IP is pinned in the TLS agent below.
  const base = new URL(url); base.search = '';
  const target = await resolvePublicHttpTarget(base.toString());
  if (target.hostname !== input.allowedHostname.toLowerCase()) throw new UnsafeSpiderTargetError();
  if (input.signal?.aborted) throw new Error('REQUEST_CANCELLED');
  const lookup: LookupFunction = (hostname, options, callback) => {
    if (hostname.toLowerCase().replace(/\.$/, '') !== target.hostname) { callback(new UnsafeSpiderTargetError(), '', 0); return; }
    if (typeof options === 'object' && options !== null && 'all' in options && options.all) { callback(null, [{ address: target.address, family: target.family }]); return; }
    callback(null, target.address, target.family);
  };
  const agent = new Agent({ keepAlive: false, lookup });
  try {
    return await new Promise((resolve, reject) => {
      const req = request(url, { method: input.method, agent, signal: input.signal, timeout: TIMEOUT_MS, headers: { accept: input.accept || 'application/json', ...(input.authorization ? { authorization: input.authorization } : {}), ...(input.contentType ? { 'content-type': input.contentType } : {}), ...(input.body ? { 'content-length': input.body.length } : {}) } }, res => {
        if ((res.statusCode || 0) >= 300 && (res.statusCode || 0) < 400) { res.resume(); reject(new Error('REDIRECT_REJECTED')); return; }
        const chunks: Buffer[] = []; let size = 0;
        res.on('data', (part: Buffer | string) => { const bytes = Buffer.isBuffer(part) ? part : Buffer.from(part); size += bytes.length; if (size > MAX_BYTES) { res.destroy(new Error('RESPONSE_TOO_LARGE')); return; } chunks.push(bytes); });
        res.on('end', () => resolve({ status: res.statusCode || 0, contentType: String(res.headers['content-type'] || ''), body: Buffer.concat(chunks) }));
        res.on('error', () => reject(new Error('NETWORK_ERROR')));
      });
      req.on('timeout', () => req.destroy(new Error('REQUEST_TIMEOUT')));
      req.on('error', (error: Error) => reject(new Error(error.message === 'REQUEST_TIMEOUT' ? 'REQUEST_TIMEOUT' : input.signal?.aborted ? 'REQUEST_CANCELLED' : 'NETWORK_ERROR')));
      req.end(input.body);
    });
  } finally { agent.destroy(); }
}
