import type { SpiderJob, Reject } from '../domain/external-spider';
export interface SpiderHost {
  fail: Reject;
  pluginId: string;
  maxDepth: number;
  maxPages: number;
  isEnabled(id: string): boolean;
  getById(id: string): { parentPlugin?: string };
  require(user: string, permission: string, scope: 'workspace', id: string): Promise<unknown>;
  audit(user: string, action: string, id: string, context: { type: 'workspace'; id: string }): Promise<unknown>;
  resolve(raw: string): Promise<{ url: URL; hostname: string }>;
  canonical(url: string, hostname: string): string | null;
  readPage(
    url: string,
    hostname: string,
  ): Promise<{
    url: string;
    status: number;
    digest: string;
    title: string;
    text: string;
    links: string[];
    sensitiveSignals: string[];
  }>;
  fingerprint(value: string): string;
  available(): boolean;
  redact(value: string): string;
  draft(prompt: string, user: string): Promise<string>;
}
export type ApprovedSource = { id: string; source_url: string; title: string; excerpt: string; fetched_at: string };
export interface SpiderStore {
  interrupt(): Promise<{ id: string }[]>;
  event(jobId: string, level: string, stage: string, message: string): Promise<Record<string, unknown>[]>;
  workspace(workspaceId: string): Promise<{ id: string } | null>;
  jobs(workspaceId: string): Promise<Record<string, unknown>[]>;
  create(
    workspaceId: string,
    saasPluginId: string,
    sourceUrl: string,
    hostname: string,
    maxDepth: number,
    maxPages: number,
    userId: string,
  ): Promise<SpiderJob | null>;
  claim(id: string, status: string): Promise<SpiderJob | null>;
  workerError(id: string): Promise<Record<string, unknown>[]>;
  begin(id: string): Promise<{ id: string } | null>;
  seen(id: string, size: number): Promise<Record<string, unknown>[]>;
  saveEvidence(
    id: string,
    url: string,
    depth: number,
    status: number,
    digest: string,
    title: string,
    excerpt: string,
    signals: string[],
  ): Promise<Record<string, unknown>[]>;
  succeeded(id: string, succeeded: number): Promise<Record<string, unknown>[]>;
  rejected(id: string, url: string, depth: number, code: string): Promise<Record<string, unknown>[]>;
  finish(id: string, succeeded: number): Promise<Record<string, unknown>[]>;
  failJob(id: string, code: string): Promise<Record<string, unknown>[]>;
  job(id: string): Promise<SpiderJob | null>;
  evidence(id: string): Promise<Record<string, unknown>[]>;
  demands(id: string): Promise<Record<string, unknown>[]>;
  findEvidence(evidenceId: string): Promise<{ id: string; job_id: string } | null>;
  reviewEvidence(id: string, state: string): Promise<Record<string, unknown>[]>;
  sources(id: string): Promise<ApprovedSource[]>;
  drafts(
    id: string,
    candidates: Record<string, unknown>[],
    userId: string,
    sources: ApprovedSource[],
  ): Promise<{ id: string; title: string }[]>;
  findDemand(demandId: string): Promise<{ id: string; job_id: string } | null>;
  reviewDemand(id: string, state: string, userId: string): Promise<Record<string, unknown>[]>;
  page(after: string | null, limit: number): Promise<SpiderJob[]>;
  exists(id: string): Promise<{ id: string } | null>;
  logs(id: string, after: string): Promise<{ id: string; at: Date; level: string; stage: string; message: string }[]>;
  operationsDemands(id: string): Promise<
    {
      id: string;
      title: string;
      description: string;
      category: string;
      classification: 'observed' | 'inferred' | 'gap';
      review_state: string;
      evidence_url: string | null;
      evidence_excerpt: string | null;
    }[]
  >;
  decision(
    demandKey: string,
    id: string,
  ): Promise<{
    id: string;
    job_id: string;
    classification: string;
    source_evidence_ids: string[];
    review_state: string;
  } | null>;
  approve(jobId: string, demandId: string, message: string): Promise<boolean>;
}
