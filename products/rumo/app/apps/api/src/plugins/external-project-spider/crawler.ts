import { lookup } from 'node:dns/promises';
import { isIP, type LookupFunction } from 'node:net';
import { Agent as HttpAgent, request as httpRequest } from 'node:http';
import { Agent as HttpsAgent, request as httpsRequest } from 'node:https';
import {beginIntegrationObservation,type IntegrationObserver} from '../integration-observation';
import { unsafeHttpsAddress } from '../../secure-https-target';

export const MAX_SPIDER_DEPTH = 3;
export const MAX_SPIDER_PAGES = 80;
export const MAX_SPIDER_BYTES_PER_PAGE = 512_000;
export const MAX_SPIDER_TEXT_CHARS = 18_000;
export const MAX_SPIDER_REDIRECTS = 3;
export const SPIDER_TIMEOUT_MS = 8_000;
export const SPIDER_USER_AGENT = 'Orbita-Project-Discovery/1.0 (+public-documentation-only)';

export class UnsafeSpiderTargetError extends Error {
  constructor(message = 'URL fora do escopo público permitido.') { super(message); this.name = 'UnsafeSpiderTargetError'; }
}

export type SafeTarget = { url: URL; hostname: string; address: string; family: number };
export type SpiderPage = { url: string; status: number; contentType: string; body: Buffer; location?: string };
export type ParsedPage = { title: string; text: string; links: string[]; sensitiveSignals: string[] };
type Resolver = typeof lookup;
type PageTransport = (target: SafeTarget, timeoutMs: number, maxBytes: number) => Promise<SpiderPage>;

export async function resolvePublicHttpTarget(raw: string, resolver: Resolver = lookup): Promise<SafeTarget> {
  let url: URL;
  try { url = new URL(raw); } catch { throw new UnsafeSpiderTargetError(); }
  if (!['http:', 'https:'].includes(url.protocol) || url.username || url.password || url.hash || url.search ||
      (url.port && url.port !== (url.protocol === 'https:' ? '443' : '80')) || !url.hostname) throw new UnsafeSpiderTargetError();
  const hostname = url.hostname.replace(/^\[|\]$/g, '').replace(/\.$/, '').toLowerCase();
  if (!hostname || hostname === 'localhost' || hostname.endsWith('.localhost') || hostname.endsWith('.local') || hostname.endsWith('.internal')) throw new UnsafeSpiderTargetError();
  const family = isIP(hostname);
  const addresses = family ? [{ address: hostname, family }] : await resolver(hostname, { all: true, verbatim: true }).catch(() => []);
  if (!addresses.length || addresses.some(({ address }) => unsafeHttpsAddress(address))) throw new UnsafeSpiderTargetError();
  return { url, hostname, address: addresses[0].address, family: addresses[0].family };
}

function pinnedLookup(target: SafeTarget): LookupFunction {
  return (hostname, options, callback) => {
    const normalized = hostname.replace(/^\[|\]$/g, '').replace(/\.$/, '').toLowerCase();
    if (normalized !== target.hostname) { callback(new UnsafeSpiderTargetError(), '', 0); return; }
    if (typeof options === 'object' && options !== null && 'all' in options && options.all) {
      callback(null, [{ address: target.address, family: target.family }]); return;
    }
    callback(null, target.address, target.family);
  };
}

async function requestPage(target: SafeTarget, timeoutMs: number, maxBytes: number): Promise<SpiderPage> {
  const secure = target.url.protocol === 'https:';
  const agent = secure ? new HttpsAgent({ keepAlive: false, lookup: pinnedLookup(target) }) : new HttpAgent({ keepAlive: false, lookup: pinnedLookup(target) });
  const request = secure ? httpsRequest : httpRequest;
  try {
    return await new Promise((resolve, reject) => {
      const req = request(target.url, { method: 'GET', agent, headers: { accept: 'text/html,application/xhtml+xml,text/plain;q=0.9', 'user-agent': SPIDER_USER_AGENT }, timeout: timeoutMs }, res => {
        const chunks: Buffer[] = []; let size = 0;
        res.on('data', (chunk: Buffer | string) => {
          const buffer = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk); size += buffer.length;
          if (size > maxBytes) { res.destroy(new Error('PAGE_TOO_LARGE')); return; }
          chunks.push(buffer);
        });
        res.on('end', () => resolve({ url: target.url.toString(), status: res.statusCode || 0, contentType: String(res.headers['content-type'] || ''), body: Buffer.concat(chunks), ...(typeof res.headers.location === 'string' ? { location: res.headers.location } : {}) }));
        res.on('error', reject);
      });
      req.on('timeout', () => req.destroy(new Error('SPIDER_TIMEOUT')));
      req.on('error', reject); req.end();
    });
  } finally { agent.destroy(); }
}

export async function fetchPublicPage(
  raw: string,
  allowedHostname: string,
  options: { resolver?: Resolver; transport?: PageTransport; maxBytes?: number; timeoutMs?: number; maxRedirects?: number; observer?:IntegrationObserver } = {},
): Promise<SpiderPage> {
  const resolver = options.resolver || lookup, transport = options.transport || requestPage;
  const maxBytes = options.maxBytes || MAX_SPIDER_BYTES_PER_PAGE, timeoutMs = options.timeoutMs || SPIDER_TIMEOUT_MS;
  const maxRedirects = options.maxRedirects ?? MAX_SPIDER_REDIRECTS;
  let current = raw;
  for (let redirects = 0; redirects <= maxRedirects; redirects++) {
    const target = await resolvePublicHttpTarget(current, resolver);
    if (target.hostname !== allowedHostname.toLowerCase()) throw new UnsafeSpiderTargetError('O endereço saiu do host permitido pelo projeto.');
    const finish=beginIntegrationObservation(options.observer,'spider','GET',0);
    let result:SpiderPage;
    try{
      result=await transport(target,timeoutMs,maxBytes);
      finish(result.status||null,result.body.length,result.status<200||result.status>=400);
    }catch(error){finish(null,null,true);throw error;}
    if ([301, 302, 303, 307, 308].includes(result.status)) {
      const location = result.location;
      if (!location || redirects === maxRedirects) throw new UnsafeSpiderTargetError('Redirecionamento inválido ou acima do limite.');
      current = new URL(location, target.url).toString();
      continue;
    }
    if (result.status < 200 || result.status >= 300) throw new Error(`HTTP_${result.status}`);
    if (!/^(text\/html|application\/xhtml\+xml|text\/plain)(?:\s*;|$)/i.test(result.contentType)) throw new Error('UNSUPPORTED_CONTENT_TYPE');
    if (result.body.length > maxBytes) throw new Error('PAGE_TOO_LARGE');
    return { ...result, url: target.url.toString() };
  }
  throw new UnsafeSpiderTargetError('Limite de redirecionamentos excedido.');
}

function decodeEntities(input: string): string {
  return input.replace(/&nbsp;|&#160;/gi, ' ').replace(/&amp;/gi, '&').replace(/&lt;/gi, '<').replace(/&gt;/gi, '>').replace(/&quot;/gi, '"').replace(/&#39;|&apos;/gi, "'").replace(/&#(\d+);/g, (_, n: string) => String.fromCodePoint(Math.min(0x10ffff, Number(n))));
}

export function redactSensitiveText(input: string): { text: string; sensitiveSignals: string[] } {
  const sensitiveSignals: string[] = [];
  let text = input;
  const replace = (pattern: RegExp, label: string) => { if (pattern.test(text)) sensitiveSignals.push(label); text = text.replace(pattern, '[removido]'); };
  replace(/\b[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}\b/gi, 'email');
  replace(/\b(?:\+?\d{1,3}[\s.-]?)?(?:\(?\d{2,3}\)?[\s.-]?)?\d{4,5}[\s.-]?\d{4}\b/g, 'telefone');
  replace(/\b\d{3}\.?\d{3}\.?\d{3}-?\d{2}\b/g, 'cpf');
  replace(/\b\d{2}\.?\d{3}\.?\d{3}\/?\d{4}-?\d{2}\b/g, 'cnpj');
  replace(/\b(?:bearer\s+)[A-Za-z0-9._~+/-]+=*/gi, 'credencial');
  replace(/\b(?:api[_-]?key|access[_-]?token|refresh[_-]?token|password|senha)\s*[:=]\s*[^\s,;"']+/gi, 'segredo');
  return { text: text.replace(/[\t\f\v ]+/g, ' ').replace(/\n{3,}/g, '\n\n').trim(), sensitiveSignals };
}

export function parsePublicDocument(body: Buffer | string, baseUrl: string, maxChars = MAX_SPIDER_TEXT_CHARS): ParsedPage {
  const html = Buffer.isBuffer(body) ? body.toString('utf8') : body;
  const titleRaw = html.match(/<title[^>]*>([\s\S]*?)<\/title\s*>/i)?.[1] || html.match(/<h1[^>]*>([\s\S]*?)<\/h1\s*>/i)?.[1] || '';
  const links: string[] = [];
  for (const match of html.matchAll(/<a\b[^>]*\bhref\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+))[^>]*>/gi)) {
    const href = decodeEntities(match[1] || match[2] || match[3] || '').trim();
    try {
      const url = new URL(href, baseUrl);
      if (!['http:', 'https:'].includes(url.protocol) || url.username || url.password) continue;
      url.hash = ''; url.search = '';
      links.push(url.toString());
    } catch { /* Ignore invalid links. */ }
  }
  const visible = html.replace(/<(script|style|template|svg|noscript|iframe|form|textarea|select|button)\b[^>]*>[\s\S]*?<\/\1\s*>/gi, ' ')
    .replace(/<(script|style|template|svg|noscript|iframe|form|textarea|select|button)\b[^>]*\/?\s*>/gi, ' ')
    .replace(/<!--([\s\S]*?)-->/g, ' ').replace(/<[^>]+>/g, ' ');
  const cleanedTitle = redactSensitiveText(decodeEntities(titleRaw.replace(/<[^>]+>/g, ' '))).text.slice(0, 240);
  const redacted = redactSensitiveText(decodeEntities(visible).replace(/\s+/g, ' ').slice(0, maxChars));
  return { title: cleanedTitle, text: redacted.text, links: [...new Set(links)], sensitiveSignals: [...new Set(redacted.sensitiveSignals)] };
}

export function canonicalCrawlUrl(raw: string, hostname: string): string | null {
  try {
    const url = new URL(raw);
    if (!['http:', 'https:'].includes(url.protocol) || url.hostname.replace(/^\[|\]$/g, '').replace(/\.$/, '').toLowerCase() !== hostname.toLowerCase() || url.username || url.password) return null;
    url.hash = ''; url.search = '';
    if (url.port && url.port !== (url.protocol === 'https:' ? '443' : '80')) return null;
    return url.toString();
  } catch { return null; }
}
