import { HttpException, Injectable } from '@nestjs/common';

export type SpiderJob = {
  id: string;
  source: string | null;
  project: string | null;
  status: string;
  stage: string | null;
  createdAt: string | null;
  updatedAt: string | null;
};

export type SpiderLogEntry = {
  id: string;
  at: string | null;
  level: string;
  stage: string | null;
  event: string;
};

export type SpiderDemand = {
  id: string;
  title: string;
  description: string;
  list: string;
  evidenceUrl: string | null;
  evidenceExcerpt: string | null;
  confidence: number | null;
  classification: 'observed' | 'inferred' | 'gap';
  reviewStatus: 'proposed' | 'approved' | 'rejected';
};

type ForgeConnection = { baseUrl: URL; token: string };
const SECRET = /(?:bearer\s+)[a-z0-9._~+/=-]+|((?:api[_-]?key|token|password|secret|authorization)\s*[:=]\s*)[^\s,;]+/gi;
const EMAIL = /[a-z0-9.!#$%&'*+/=?^_`{|}~-]+@[a-z0-9-]+(?:\.[a-z0-9-]+)+/gi;
const PHONE = /\+?\d(?:[\s().-]*\d){7,14}/g;
const CREDENTIAL = /((?:login|username|user|email|senha|password|passcode|cookie|session|credential)\s*[:=]\s*)[^\s,;]+/gi;

function safeText(value: unknown, max = 2000): string | null {
  if (typeof value !== 'string') return null;
  const printable = Array.from(value, character => {
    const code = character.charCodeAt(0);
    return code < 32 || code === 127 ? ' ' : character;
  }).join('');
  return printable
    .replace(SECRET, (_match, prefix: string | undefined) => prefix ? `${prefix}[redacted]` : 'Bearer [redacted]')
    .replace(CREDENTIAL, '$1[redacted]')
    .replace(EMAIL, '[email removido]')
    .replace(/\b\d{3}\.\d{3}\.\d{3}-\d{2}\b/g, '[CPF removido]')
    .replace(/\b\d{2}\.\d{3}\.\d{3}\/\d{4}-\d{2}\b/g, '[CNPJ removido]')
    .replace(PHONE, '[telefone removido]')
    .slice(0, max);
}

function safeId(value: unknown): string | null {
  if (typeof value !== 'string' || value.length > 120 || !/^[a-zA-Z0-9][a-zA-Z0-9._:-]*$/.test(value)) return null;
  return value;
}

function isoDate(value: unknown): string | null {
  if (typeof value !== 'string' || value.length > 64 || Number.isNaN(Date.parse(value))) return null;
  return new Date(value).toISOString();
}

function normalizeJob(value: unknown): SpiderJob | null {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return null;
  const item = value as Record<string, unknown>;
  const id = safeId(item.id);
  if (!id) return null;
  return {
    id,
    source: safeText(item.source, 180),
    project: safeText(item.project, 180),
    status: safeText(item.status, 60) || 'unknown',
    stage: safeText(item.stage, 120),
    createdAt: isoDate(item.createdAt),
    updatedAt: isoDate(item.updatedAt),
  };
}

function normalizeLog(value: unknown, index: number): SpiderLogEntry | null {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return null;
  const item = value as Record<string, unknown>;
  const id = safeId(item.id) || `entry-${index + 1}`;
  const event = safeText(item.event || item.eventCode || item.type, 80);
  if (!event) return null;
  return { id, at: isoDate(item.at), level: safeText(item.level, 30) || 'info', stage: safeText(item.stage, 120), event };
}

function normalizeEvidenceUrl(value: unknown): string | null {
  if (typeof value !== 'string' || value.length > 2000) return null;
  try {
    const url = new URL(value);
    if (!['https:', 'http:'].includes(url.protocol) || url.username || url.password) return null;
    // Keep origin only: page paths, query strings and fragments can encode user identities or session data.
    return url.origin.slice(0, 1200);
  } catch {
    return null;
  }
}

function normalizeDemand(value: unknown): SpiderDemand | null {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return null;
  const item = value as Record<string, unknown>;
  const id = safeId(item.id);
  const title = safeText(item.title, 180);
  if (!id || !title) return null;
  const rawClassification = item.classification;
  const rawReviewStatus = item.reviewStatus;
  return {
    id,
    title,
    description: safeText(item.description, 12000) || '',
    list: safeText(item.list, 100) || 'Descoberta',
    evidenceUrl: normalizeEvidenceUrl(item.evidenceUrl),
    evidenceExcerpt: safeText(item.evidenceExcerpt, 4000),
    // The spider does not emit calibrated confidence scores; ignore any provider field.
    confidence: null,
    classification: rawClassification === 'observed' || rawClassification === 'gap' ? rawClassification : 'inferred',
    reviewStatus: rawReviewStatus === 'approved' || rawReviewStatus === 'rejected' ? rawReviewStatus : 'proposed',
  };
}

@Injectable()
export class SpiderOperationsService {
  private connection(): ForgeConnection | null {
    const configuredUrl = process.env.ORBIT_SPIDER_FORGE_API_URL?.trim();
    const token = process.env.ORBIT_SPIDER_FORGE_API_TOKEN?.trim();
    if (!configuredUrl || !token) return null;
    try {
      const baseUrl = new URL(configuredUrl);
      const local = ['localhost', '127.0.0.1', '::1'].includes(baseUrl.hostname);
      if ((!local && baseUrl.protocol !== 'https:') || (local && !['http:', 'https:'].includes(baseUrl.protocol)) || baseUrl.username || baseUrl.password || baseUrl.search || baseUrl.hash) return null;
      baseUrl.pathname = baseUrl.pathname.replace(/\/+$/, '');
      return { baseUrl, token };
    } catch {
      return null;
    }
  }

  private endpoint(connection: ForgeConnection, path: string): URL {
    return new URL(`${connection.baseUrl.pathname.replace(/\/$/, '')}${path}`, connection.baseUrl.origin);
  }

  private async request(connection: ForgeConnection, path: string, init: RequestInit = {}): Promise<unknown> {
    let response: Response;
    try {
      response = await fetch(this.endpoint(connection, path), {
        ...init,
        redirect: 'error',
        signal: AbortSignal.timeout(5000),
        headers: { Accept: 'application/json', Authorization: `Bearer ${connection.token}`, ...init.headers },
      });
    } catch {
      throw new HttpException('A API do Forge não está disponível para os rastreios.', 502);
    }
    if (!response.ok) throw new HttpException(response.status === 404 ? 'A API de rastreios ainda não está disponível no Forge.' : 'O Forge recusou a consulta operacional.', response.status === 404 ? 503 : response.status === 401 || response.status === 403 ? 502 : 502);
    try {
      return await response.json() as unknown;
    } catch {
      throw new HttpException('A API do Forge retornou uma resposta inválida.', 502);
    }
  }

  async overview(): Promise<{ connection: 'connected' | 'disconnected' | 'unavailable'; message: string; observedAt: string; jobs: SpiderJob[]; nextCursor: string | null }> {
    const connection = this.connection();
    if (!connection) return { connection: 'disconnected', message: 'A integração com a API do Forge não está configurada.', observedAt: new Date().toISOString(), jobs: [], nextCursor: null };
    try {
      const raw = await this.request(connection, '/spider-operations/jobs?limit=100');
      const payload = raw && typeof raw === 'object' && !Array.isArray(raw) ? raw as Record<string, unknown> : {};
      const jobs = Array.isArray(payload.jobs) ? payload.jobs.slice(0, 100).map(normalizeJob).filter((job): job is SpiderJob => job !== null) : [];
      const nextCursor = safeText(payload.nextCursor, 200);
      return { connection: 'connected', message: '', observedAt: new Date().toISOString(), jobs, nextCursor };
    } catch {
      return { connection: 'unavailable', message: 'Não foi possível consultar a API do Forge. O último estado não foi presumido como atual.', observedAt: new Date().toISOString(), jobs: [], nextCursor: null };
    }
  }

  async logs(jobId: string, cursor?: string): Promise<{ jobId: string; observedAt: string; entries: SpiderLogEntry[]; nextCursor: string | null }> {
    const connection = this.connection();
    if (!connection) throw new HttpException('A integração com a API do Forge não está configurada.', 503);
    const query = cursor ? `?after=${encodeURIComponent(cursor.slice(0, 200))}` : '';
    const raw = await this.request(connection, `/spider-operations/jobs/${encodeURIComponent(jobId)}/logs${query}`);
    const payload = raw && typeof raw === 'object' && !Array.isArray(raw) ? raw as Record<string, unknown> : {};
    const entries = Array.isArray(payload.entries) ? payload.entries.slice(-200).map(normalizeLog).filter((entry): entry is SpiderLogEntry => entry !== null) : [];
    return { jobId, observedAt: new Date().toISOString(), entries, nextCursor: safeText(payload.nextCursor, 200) };
  }

  private async loadDemands(jobId: string): Promise<{ demands: SpiderDemand[]; truncated: boolean }> {
    const connection = this.connection();
    if (!connection) throw new HttpException('A integração com a API do Forge não está configurada.', 503);
    const raw = await this.request(connection, `/spider-operations/jobs/${encodeURIComponent(jobId)}/demands?limit=501`);
    const payload = raw && typeof raw === 'object' && !Array.isArray(raw) ? raw as Record<string, unknown> : {};
    const source = Array.isArray(payload.demands) ? payload.demands : [];
    const demands = source.slice(0, 501).map(normalizeDemand).filter((demand): demand is SpiderDemand => demand !== null);
    return { demands: demands.slice(0, 500), truncated: source.length > 500 || demands.length > 500 || payload.truncated === true };
  }

  async demands(jobId: string): Promise<{ jobId: string; observedAt: string; demands: SpiderDemand[]; truncated: boolean }> {
    const result = await this.loadDemands(jobId);
    return { jobId, observedAt: new Date().toISOString(), ...result };
  }

  /** Re-fetches authoritative Forge state and only returns unique, explicitly approved demands. */
  async approvedDemands(jobId: string, demandIds: string[]): Promise<SpiderDemand[]> {
    if (!Array.isArray(demandIds) || demandIds.length < 1 || demandIds.length > 500 || demandIds.some(id => !safeId(id)) || new Set(demandIds).size !== demandIds.length) {
      throw new HttpException('Selecione entre 1 e 500 demandas únicas e válidas.', 400);
    }
    const { demands, truncated } = await this.loadDemands(jobId);
    if (truncated) throw new HttpException('O Forge retornou mais de 500 demandas; reduza o escopo antes de exportar.', 409);
    const byId = new Map(demands.map(demand => [demand.id, demand]));
    const selected = demandIds.map(id => byId.get(id));
    if (selected.some(demand => !demand || demand.reviewStatus !== 'approved')) {
      throw new HttpException('Todas as demandas precisam continuar aprovadas no Forge antes da criação do quadro.', 409);
    }
    return selected as SpiderDemand[];
  }

  async approveDemand(jobId: string, demandId: string, reason: string): Promise<{ status: 'approved' }> {
    const connection = this.connection();
    if (!connection) throw new HttpException('A integração com a API do Forge não está configurada.', 503);
    const result = await this.request(connection, `/spider-operations/jobs/${encodeURIComponent(jobId)}/demands/${encodeURIComponent(demandId)}/approve`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ reason: safeText(reason, 4000) || '' }),
    });
    const status = result && typeof result === 'object' && !Array.isArray(result) ? (result as Record<string, unknown>).status : null;
    if (status !== 'approved') throw new HttpException('O Forge não confirmou a aprovação da demanda.', 502);
    return { status: 'approved' };
  }

  async action(jobId: string, action: 'retry' | 'intervene', reason: string): Promise<{ ok: true; message: string }> {
    const connection = this.connection();
    if (!connection) throw new HttpException('A integração com a API do Forge não está configurada.', 503);
    await this.request(connection, `/spider-operations/jobs/${encodeURIComponent(jobId)}/actions`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action, reason }),
    });
    return { ok: true, message: action === 'retry' ? 'Solicitação de nova tentativa enviada ao Forge.' : 'Solicitação de intervenção enviada ao Forge.' };
  }
}
