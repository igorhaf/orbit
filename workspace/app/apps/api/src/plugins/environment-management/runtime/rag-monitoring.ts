import { Injectable } from '@nestjs/common';
import { readFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { parseEnv } from 'node:util';
import { createRequire } from 'node:module';
import { Pool, type PoolClient } from 'pg';
import { numeric } from './model';

const orbitRoot = process.env.ORBIT_ROOT_DIR || resolve(process.cwd(), '../../../..');
const runtimeSources = {
  dev: { name: 'Forge', envFile: process.env.ORBIT_WORKSPACE_RAG_ENV_DEV || `${process.env.HOME || ''}/.config/orbit/environments/orbit-dev/api.env`, database: 'orbit_native_dev', aiMode: 'development' },
  prod: { name: 'Workspace', envFile: process.env.ORBIT_WORKSPACE_RAG_ENV_PROD || `${process.env.HOME || ''}/.config/orbit/environments/orbit/api.env`, database: 'orbit_native_prod', aiMode: 'development' },
  safdoulas: { name: 'Safdoulas', envFile: process.env.ORBIT_WORKSPACE_RAG_ENV_SAFDOULAS || `${process.env.HOME || ''}/.config/orbit/environments/safdoulas/api.env`, database: 'safdoulas_native', aiMode: 'none' },
  suinda: { name: 'Suindá', envFile: process.env.ORBIT_WORKSPACE_RAG_ENV_SUINDA || `${process.env.HOME || ''}/.config/orbit/environments/suinda/api.env`, database: 'suinda_native', aiMode: 'none' },
  'gastro-oceanica': { name: 'Gastro Oceânica', envFile: process.env.ORBIT_WORKSPACE_RAG_ENV_GASTRO || `${orbitRoot}/products/gastro-oceanica/.env`, database: 'orbit_gastro_oceanica', aiMode: 'none' },
  rumo: { name: 'Rumo', envFile: process.env.ORBIT_WORKSPACE_RAG_ENV_RUMO || `${orbitRoot}/products/rumo/.env`, database: 'orbit_rumo', aiMode: 'assistive' },
} as const;

type Metric = { status: 'available' | 'unavailable'; [key: string]: unknown };
type RagEnvironment = {
  id: string;
  name: string;
  status: 'available' | 'partial' | 'unavailable';
  databaseConnected: boolean;
  embeddingsEnabled: boolean;
  ai: { mode: 'none' | 'assistive' | 'development'; enabled: boolean | null };
  projectRetrieval: Metric;
  dynamicSearch: Metric;
  domainAssistant: Metric;
  vectorStore: Metric;
  activity: {
    status: 'available' | 'partial' | 'unavailable';
    cardExecutions: Metric;
    aiExecutions: Metric;
    aiComments: Metric;
  };
  architecture: {
    plugins: Metric;
    audit: Metric;
    worktrees: Metric;
    executionHistory: Metric;
    delivery: Metric;
    discovery: Metric;
  };
};

export type KnowledgeBankOverview = {
  status: 'available' | 'unavailable';
  indexedAt?: string;
  schemaVersion?: number;
  documents?: number;
  chunks?: number;
  uniqueBodies?: number;
  bodyPostings?: number;
  labelPostings?: number;
  databaseBytes?: number;
  scopes?: Array<{ runtime: string; documents: number; chunks: number }>;
};

/** Read the OKE's materialized metadata directly. No child process or search is
 * started by the monitoring poll. The local tool owns schema and scope checks. */
export function inspectKnowledgeBank(root = orbitRoot): KnowledgeBankOverview {
  try {
    const tool = createRequire(__filename)(resolve(root, 'tools/orbit/knowledge-bank.mjs')) as {
      inspectRepositoryKnowledgeBank(root: string): KnowledgeBankOverview;
    };
    const observed = tool.inspectRepositoryKnowledgeBank(root);
    if (observed.status !== 'available') return { status: 'unavailable' };
    const { indexedAt, schemaVersion, documents, chunks, uniqueBodies, bodyPostings, labelPostings, databaseBytes, scopes } = observed;
    return { status: 'available', indexedAt, schemaVersion, documents, chunks, uniqueBodies, bodyPostings, labelPostings, databaseBytes, scopes };
  } catch { return { status: 'unavailable' }; }
}

const empty = (keys: Record<string, number | boolean>): Metric => ({ status: 'unavailable', ...keys });
const count = (row: Record<string, unknown> | undefined, key: string) => numeric(row?.[key]);
const timestamp = (value: unknown) => value instanceof Date ? value.toISOString() : typeof value === 'string' ? value : null;

export function monitoringAiEnabled(metric: Metric): boolean | null {
  return metric.status === 'available' && typeof metric.enabled === 'boolean' ? metric.enabled : null;
}

async function safeAggregate(client: PoolClient, sql: string, defaults: Record<string, number | boolean>): Promise<Metric> {
  try {
    await client.query('SAVEPOINT rag_metric');
    const result = await client.query<Record<string, unknown>>(sql);
    await client.query('RELEASE SAVEPOINT rag_metric');
    return { status: 'available', ...defaults, ...(result.rows[0] || {}) };
  } catch {
    try { await client.query('ROLLBACK TO SAVEPOINT rag_metric'); await client.query('RELEASE SAVEPOINT rag_metric'); } catch { /* Preserve the unavailable source status. */ }
    return empty(defaults);
  }
}

export function normalizeProviderUsage(row: Record<string, unknown> | null) {
  if (!row) return null;
  const measuredActions = numeric(row.measured);
  return { measuredActions, unmeasuredActions: numeric(row.unmeasured),
    inputTokens: measuredActions ? numeric(row.input) : null,
    cachedInputTokens: measuredActions ? numeric(row.cached) : null,
    outputTokens: measuredActions ? numeric(row.output) : null,
    totalTokens: measuredActions ? numeric(row.total) : null };
}

/** Use the configured native database port, while retaining loopback and database identity checks. */
function monitoringConnectionString(rawUrl: string, expectedDatabase: string): string | null {
  const url = new URL(rawUrl);
  const port = url.port ? Number(url.port) : 5432;
  if (!['postgres:', 'postgresql:'].includes(url.protocol) || !['127.0.0.1', 'localhost', '[::1]'].includes(url.hostname)
    || !Number.isInteger(port) || port < 1 || port > 65535 || url.pathname.slice(1) !== expectedDatabase
    || !url.username || !url.password) return null;
  // pg connection-string options must not replace the validated endpoint or identity.
  const overrides = ['host','hostaddr','port','database','dbname','user','password'];
  if ([...url.searchParams.keys()].some(key => overrides.includes(key.toLowerCase()))) return null;
  return url.href;
}

export async function inspectRuntime(id: keyof typeof runtimeSources, dependencies = { readFile, createPool: (options: ConstructorParameters<typeof Pool>[0]) => new Pool(options) }): Promise<RagEnvironment> {
  const source = runtimeSources[id];
  const unavailable: RagEnvironment = {
    id, name: source.name, status: 'unavailable', databaseConnected: false, embeddingsEnabled: false,
    ai: { mode: source.aiMode, enabled: source.aiMode === 'none' ? false : null },
    projectRetrieval: empty({ retrievals: 0, matched: 0, no_match: 0, insufficient_corpus: 0, selected_chunks: 0 }),
    dynamicSearch: empty({ searches: 0, failures: 0, found: 0, returned: 0, omitted: 0 }),
    domainAssistant: empty({ searches: 0, matched: 0, no_match: 0, candidates: 0, selected: 0, lexical_searches: 0, vector_searches: 0, vector_fallbacks: 0 }),
    vectorStore: empty({ embeddings: 0, plugins: 0, workspaces: 0 }),
    activity: {
      status: 'unavailable',
      cardExecutions: empty({ queued: 0, running: 0 }),
      aiExecutions: empty({ queued: 0, running: 0, waiting_answer: 0 }),
      aiComments: empty({ queued: 0, running: 0 }),
    },
    architecture: {
      plugins: empty({ configured: 0, enabled: 0, disabled: 0 }),
      audit: empty({ events_5m: 0, denied_5m: 0 }),
      worktrees: empty({ preparing: 0, ready: 0, running: 0, waiting: 0, blocked: 0, quarantined: 0 }),
      executionHistory: empty({ code_success_24h: 0, code_failed_24h: 0, ai_success_24h: 0, ai_failed_24h: 0 }),
      delivery: empty({ queued: 0, running: 0, waiting_approval: 0, success_24h: 0, failed_24h: 0, rejected_24h: 0 }),
      discovery: empty({ proposals: 0, captures: 0, review_required: 0 }),
    },
  };

  if (source.aiMode === 'none') return unavailable;

  let pool: Pool | undefined;
  let client: PoolClient | undefined;
  try {
    const environment = parseEnv(await dependencies.readFile(source.envFile, 'utf8'));
    const rawUrl = environment.DATABASE_URL;
    if (!rawUrl) return unavailable;
    const connectionString = monitoringConnectionString(rawUrl,source.database);
    if (!connectionString) return unavailable;

    pool = dependencies.createPool({ connectionString, max: 1, connectionTimeoutMillis: 1500, idleTimeoutMillis: 500, statement_timeout: 2500 });
    client = await pool.connect();
    await client.query('BEGIN READ ONLY');
    await client.query("SET LOCAL statement_timeout = '2500ms'");

    const aiPlugin = await safeAggregate(client, `SELECT enabled FROM plugin_settings WHERE plugin_id='ai'`, { enabled: true });
    if (monitoringAiEnabled(aiPlugin) !== true) {
      await client.query('COMMIT');
      return { ...unavailable, databaseConnected: true, ai: { mode: source.aiMode, enabled: monitoringAiEnabled(aiPlugin) } };
    }

    const projectRetrieval = await safeAggregate(client, `SELECT count(*)::int AS retrievals,
          count(*) FILTER(WHERE created_at>=now()-interval '5 minutes')::int AS recent,
          count(*) FILTER(WHERE manifest->'configuration'->'knowledgeRetrieval'->>'status'='matched')::int AS matched,
          count(*) FILTER(WHERE manifest->'configuration'->'knowledgeRetrieval'->>'status'='no_match')::int AS no_match,
          count(*) FILTER(WHERE manifest->'configuration'->'knowledgeRetrieval'->>'status'='insufficient_corpus')::int AS insufficient_corpus,
          COALESCE(sum(jsonb_array_length(CASE WHEN jsonb_typeof(manifest->'configuration'->'knowledgeRetrieval'->'selected')='array' THEN manifest->'configuration'->'knowledgeRetrieval'->'selected' ELSE '[]'::jsonb END)),0)::int AS selected_chunks
        FROM context_run_manifests WHERE created_at>=now()-interval '30 days'
          AND manifest->'configuration'->'knowledgeRetrieval'->'policy'->>'id'='orbit-lexical-retrieval/1'`,
      { retrievals: 0, recent: 0, matched: 0, no_match: 0, insufficient_corpus: 0, selected_chunks: 0 });
    const dynamicSearch = await safeAggregate(client, `SELECT count(*)::int AS searches,
          count(*) FILTER(WHERE observed_at>=now()-interval '5 minutes')::int AS recent,
          count(*) FILTER(WHERE status IS DISTINCT FROM 'ok')::int AS failures,
          COALESCE(sum((knowledge_metadata->>'found')::int),0)::int AS found,
          COALESCE(sum((knowledge_metadata->>'returned')::int),0)::int AS returned,
          COALESCE(sum((knowledge_metadata->>'omitted')::int),0)::int AS omitted
        FROM context_bridge_events WHERE observed_at>=now()-interval '30 days' AND capability='knowledge.search'
          AND (phase='denied' OR (phase='response_prepared' AND knowledge_metadata IS NOT NULL))`,
      { searches: 0, recent: 0, failures: 0, found: 0, returned: 0, omitted: 0 });
    const domainAssistant = await safeAggregate(client, `SELECT count(*)::int AS searches,
          count(*) FILTER(WHERE created_at>=now()-interval '5 minutes')::int AS recent,
          count(*) FILTER(WHERE target::jsonb->>'status'='matched')::int AS matched,
          count(*) FILTER(WHERE target::jsonb->>'status'='no_match')::int AS no_match,
          COALESCE(sum((target::jsonb->>'candidates')::int),0)::int AS candidates,
          COALESCE(sum((target::jsonb->>'selected')::int),0)::int AS selected,
          count(*) FILTER(WHERE target::jsonb->>'method'='lexical')::int AS lexical_searches,
          count(*) FILTER(WHERE target::jsonb->>'method'='vector')::int AS vector_searches,
          count(*) FILTER(WHERE target::jsonb->>'vector_fallback'='true')::int AS vector_fallbacks
        FROM access_audit WHERE created_at>=now()-interval '30 days' AND action='knowledge.retrieval.completed'`,
      { searches: 0, recent: 0, matched: 0, no_match: 0, candidates: 0, selected: 0, lexical_searches: 0, vector_searches: 0, vector_fallbacks: 0 });
    const vectorStore = await safeAggregate(client, `SELECT count(*)::int AS embeddings,
          count(DISTINCT owner_plugin_id)::int AS plugins,
          count(DISTINCT workspace_id)::int AS workspaces,
          max(updated_at) AS last_updated_at
        FROM orbit_knowledge_embeddings`,
      { embeddings: 0, plugins: 0, workspaces: 0 });
    const cardExecutions = await safeAggregate(client, `SELECT count(*) FILTER(WHERE status='queued')::int AS queued,
          count(*) FILTER(WHERE status='running')::int AS running
        FROM card_runs WHERE status IN ('queued','running')`, { queued: 0, running: 0 });
    const aiExecutions = await safeAggregate(client, `SELECT count(*) FILTER(WHERE status='queued')::int AS queued,
          count(*) FILTER(WHERE status='running')::int AS running,
          count(*) FILTER(WHERE status='waiting_answer')::int AS waiting_answer
        FROM card_ai_runs WHERE status IN ('queued','running','waiting_answer')`, { queued: 0, running: 0, waiting_answer: 0 });
    const aiComments = await safeAggregate(client, `SELECT count(*) FILTER(WHERE status='queued')::int AS queued,
          count(*) FILTER(WHERE status='running')::int AS running
        FROM card_ai_comment_jobs WHERE status IN ('queued','running')`, { queued: 0, running: 0 });
    const plugins = await safeAggregate(client, `SELECT count(*)::int AS configured,
          count(*) FILTER(WHERE enabled)::int AS enabled,
          count(*) FILTER(WHERE NOT enabled)::int AS disabled
        FROM plugin_settings`, { configured: 0, enabled: 0, disabled: 0 });
    const audit = await safeAggregate(client, `SELECT count(*)::int AS events_5m,
          count(*) FILTER(WHERE action='access.denied')::int AS denied_5m
        FROM access_audit WHERE created_at>=now()-interval '5 minutes'`, { events_5m: 0, denied_5m: 0 });
    const worktrees = await safeAggregate(client, `SELECT
          count(*) FILTER(WHERE state='preparing')::int AS preparing,
          count(*) FILTER(WHERE state='ready')::int AS ready,
          count(*) FILTER(WHERE state='running')::int AS running,
          count(*) FILTER(WHERE state='awaiting_answer')::int AS waiting,
          count(*) FILTER(WHERE state='blocked')::int AS blocked,
          count(*) FILTER(WHERE state='quarantined')::int AS quarantined
        FROM isolated_run_checkouts WHERE state IN ('preparing','ready','running','awaiting_answer','blocked','quarantined')`,
      { preparing: 0, ready: 0, running: 0, waiting: 0, blocked: 0, quarantined: 0 });
    const executionHistory = await safeAggregate(client, `SELECT
          count(*) FILTER(WHERE source='code' AND status='success')::int AS code_success_24h,
          count(*) FILTER(WHERE source='code' AND status IN ('failed','error'))::int AS code_failed_24h,
          count(*) FILTER(WHERE source='ai' AND status='success')::int AS ai_success_24h,
          count(*) FILTER(WHERE source='ai' AND status IN ('failed','error'))::int AS ai_failed_24h
        FROM (
          SELECT 'code'::text AS source,status,created_at FROM card_runs WHERE created_at>=now()-interval '24 hours'
          UNION ALL SELECT 'ai',status,created_at FROM card_ai_runs WHERE created_at>=now()-interval '24 hours'
          UNION ALL SELECT 'ai',status,created_at FROM card_ai_comment_jobs WHERE created_at>=now()-interval '24 hours'
        ) runs`, { code_success_24h: 0, code_failed_24h: 0, ai_success_24h: 0, ai_failed_24h: 0 });
    const delivery = await safeAggregate(client, `SELECT
          count(*) FILTER(WHERE status='queued')::int AS queued,
          count(*) FILTER(WHERE status='running')::int AS running,
          count(*) FILTER(WHERE status='waiting_approval')::int AS waiting_approval,
          count(*) FILTER(WHERE status='success' AND finished_at>=now()-interval '24 hours')::int AS success_24h,
          count(*) FILTER(WHERE status='failed' AND finished_at>=now()-interval '24 hours')::int AS failed_24h,
          count(*) FILTER(WHERE status='rejected' AND finished_at>=now()-interval '24 hours')::int AS rejected_24h
        FROM delivery_runs WHERE status IN ('queued','running','waiting_approval','success','failed','rejected')`,
      { queued: 0, running: 0, waiting_approval: 0, success_24h: 0, failed_24h: 0, rejected_24h: 0 });
    const discovery = await safeAggregate(client, `SELECT
          (SELECT count(*)::int FROM discovery_journal_entries) AS proposals,
          (SELECT count(*)::int FROM discovery_journal_captures) AS captures,
          count(*) FILTER(WHERE review_state='proposed' AND verification='review_required')::int AS review_required
        FROM discovery_journal_entries`, { proposals: 0, captures: 0, review_required: 0 });
    await client.query('COMMIT');
    const available = [projectRetrieval, dynamicSearch, domainAssistant, vectorStore, cardExecutions, aiExecutions, aiComments].filter(metric => metric.status === 'available').length;
    const embeddingsEnabled = environment.ORBIT_AI_EMBEDDINGS_ENABLED?.trim().toLowerCase() === 'true'
      && Boolean(environment.ORBIT_OPENAI_EMBEDDINGS_API_KEY?.trim());
    return {
      id, name: source.name, status: available === 7 ? 'available' : available === 0 ? 'unavailable' : 'partial', databaseConnected: true, embeddingsEnabled,
      ai: { mode: source.aiMode, enabled: true },
      projectRetrieval: { ...projectRetrieval, retrievals: count(projectRetrieval, 'retrievals'), recent: count(projectRetrieval, 'recent'), matched: count(projectRetrieval, 'matched'), no_match: count(projectRetrieval, 'no_match'), insufficient_corpus: count(projectRetrieval, 'insufficient_corpus'), selected_chunks: count(projectRetrieval, 'selected_chunks') },
      dynamicSearch: { ...dynamicSearch, searches: count(dynamicSearch, 'searches'), recent: count(dynamicSearch, 'recent'), failures: count(dynamicSearch, 'failures'), found: count(dynamicSearch, 'found'), returned: count(dynamicSearch, 'returned'), omitted: count(dynamicSearch, 'omitted') },
      domainAssistant: { ...domainAssistant, searches: count(domainAssistant, 'searches'), recent: count(domainAssistant, 'recent'), matched: count(domainAssistant, 'matched'), no_match: count(domainAssistant, 'no_match'), candidates: count(domainAssistant, 'candidates'), selected: count(domainAssistant, 'selected'), lexical_searches: count(domainAssistant, 'lexical_searches'), vector_searches: count(domainAssistant, 'vector_searches'), vector_fallbacks: count(domainAssistant, 'vector_fallbacks') },
      vectorStore: { ...vectorStore, embeddings: count(vectorStore, 'embeddings'), plugins: count(vectorStore, 'plugins'), workspaces: count(vectorStore, 'workspaces'), last_updated_at: timestamp(vectorStore.last_updated_at) },
      activity: {
        status: [cardExecutions, aiExecutions, aiComments].filter(metric => metric.status === 'available').length === 3 ? 'available' : [cardExecutions, aiExecutions, aiComments].some(metric => metric.status === 'available') ? 'partial' : 'unavailable',
        cardExecutions: { ...cardExecutions, queued: count(cardExecutions, 'queued'), running: count(cardExecutions, 'running') },
        aiExecutions: { ...aiExecutions, queued: count(aiExecutions, 'queued'), running: count(aiExecutions, 'running'), waiting_answer: count(aiExecutions, 'waiting_answer') },
        aiComments: { ...aiComments, queued: count(aiComments, 'queued'), running: count(aiComments, 'running') },
      },
      architecture: {
        plugins: { ...plugins, configured: count(plugins, 'configured'), enabled: count(plugins, 'enabled'), disabled: count(plugins, 'disabled') },
        audit: { ...audit, events_5m: count(audit, 'events_5m'), denied_5m: count(audit, 'denied_5m') },
        worktrees: { ...worktrees, preparing: count(worktrees, 'preparing'), ready: count(worktrees, 'ready'), running: count(worktrees, 'running'), waiting: count(worktrees, 'waiting'), blocked: count(worktrees, 'blocked'), quarantined: count(worktrees, 'quarantined') },
        executionHistory: { ...executionHistory, code_success_24h: count(executionHistory, 'code_success_24h'), code_failed_24h: count(executionHistory, 'code_failed_24h'), ai_success_24h: count(executionHistory, 'ai_success_24h'), ai_failed_24h: count(executionHistory, 'ai_failed_24h') },
        delivery: { ...delivery, queued: count(delivery, 'queued'), running: count(delivery, 'running'), waiting_approval: count(delivery, 'waiting_approval'), success_24h: count(delivery, 'success_24h'), failed_24h: count(delivery, 'failed_24h'), rejected_24h: count(delivery, 'rejected_24h') },
        discovery: { ...discovery, proposals: count(discovery, 'proposals'), captures: count(discovery, 'captures'), review_required: count(discovery, 'review_required') },
      },
    };
  } catch {
    try { await client?.query('ROLLBACK'); } catch { /* Keep the source unavailable without exposing database errors. */ }
    return unavailable;
  } finally {
    client?.release();
    await pool?.end().catch(() => undefined);
  }
}

@Injectable()
export class RagMonitoringService {
  private cache?: { at: number; value: unknown };
  private pending?: Promise<unknown>;

  private async inspectEconomy(id: keyof typeof runtimeSources, days: number) {
    const source = runtimeSources[id];
    const unavailable = { id, name: source.name, status: 'unavailable', successfulActions: 0, failedActions: 0, measuredActions: 0, unmeasuredActions: 0, estimatedTokensSaved: null, averageEstimatedTokensSaved: null, error: 'Banco indisponível ou sem o schema de telemetria.' };
    let pool: Pool | undefined;
    let client: PoolClient | undefined;
    try {
      const environment = parseEnv(await readFile(source.envFile, 'utf8'));
      const rawUrl = environment.DATABASE_URL;
      if (!rawUrl) return unavailable;
      const connectionString = monitoringConnectionString(rawUrl,source.database);
      if (!connectionString) return unavailable;
      pool = new Pool({ connectionString, max: 1, connectionTimeoutMillis: 1500, idleTimeoutMillis: 500, statement_timeout: 2500 });
      client = await pool.connect();
      await client.query('BEGIN READ ONLY');
      await client.query("SET LOCAL statement_timeout = '2500ms'");
      const schema = (await client.query<Record<string, boolean>>(`SELECT
          to_regclass('card_ai_runs') IS NOT NULL AS card_ai_runs,
          to_regclass('card_runs') IS NOT NULL AS card_runs,
          to_regclass('ai_activity_events') IS NOT NULL AS ai_activity_events,
          to_regclass('context_run_manifests') IS NOT NULL AS context_run_manifests,
          to_regclass('context_manifest_verifications') IS NOT NULL AS context_manifest_verifications`)).rows[0] || {};
      // Keep runtime-local code runs separate from assistance. A remote execution
      // can have a record at both ends, so never add the two hosts' run counts.
      const sources = [
        schema.card_ai_runs && "SELECT 'card_ai_runs' AS queue,id AS run_id,status FROM card_ai_runs WHERE created_at>=now()-($1::int*interval '1 day') AND status IN ('success','error')",
        schema.card_runs && source.aiMode === 'development' && "SELECT 'card_runs' AS queue,id AS run_id,status FROM card_runs WHERE created_at>=now()-($1::int*interval '1 day') AND status IN ('success','failed','error')",
        schema.ai_activity_events && "SELECT 'activity' AS queue,NULL::uuid AS run_id,status FROM ai_activity_events WHERE created_at>=now()-($1::int*interval '1 day') AND kind IN ('assistant','planning','plugin') AND status IN ('success','error')",
      ].filter((query): query is string => typeof query === 'string');
      if (!sources.length) throw new Error('Nenhuma fonte de ações de IA disponível.');
      const hasCompiler = schema.context_run_manifests && schema.context_manifest_verifications;
      const actions = await client.query(`WITH actions AS (
          ${sources.join('\n          UNION ALL ')}
        ), contexts AS (
          ${hasCompiler ? `SELECT m.queue,m.run_id,
              m.manifest#>'{configuration,contextCompilation,metrics}' AS metrics,
              EXISTS(SELECT 1 FROM context_manifest_verifications v WHERE v.manifest_id=m.id
                AND v.phase='delivered' AND v.status='compatible' AND jsonb_typeof(v.observation->'delivery')='object') AS delivered
            FROM context_run_manifests m JOIN actions a USING(queue,run_id)
            WHERE a.status='success' AND m.manifest#>>'{configuration,contextCompilation,status}'='ready'`
          : 'SELECT queue,run_id,NULL::jsonb AS metrics,false AS delivered FROM actions WHERE false'}
        ), runs AS (
          SELECT queue,run_id,
            sum((metrics->>'originalEligibleEstimatedTokens')::numeric) FILTER (WHERE delivered AND valid) AS original,
            sum((metrics->>'compiledEstimatedTokens')::numeric) FILTER (WHERE delivered AND valid) AS compiled
          FROM (SELECT *, metrics->>'estimator'='utf8-bytes-upper-bound/1'
              AND metrics->>'originalEligibleEstimatedTokens' ~ '^[0-9]{1,15}$'
              AND metrics->>'compiledEstimatedTokens' ~ '^[0-9]{1,15}$' AS valid FROM contexts) c
          GROUP BY queue,run_id
        )
        SELECT a.queue='card_runs' AS engineering,
          count(*) FILTER (WHERE a.status='success') AS successful,
          count(*) FILTER (WHERE a.status<>'success') AS failed,
          count(r.run_id) AS prepared, count(r.original) AS measured,
          sum(r.original) AS original,sum(r.compiled) AS compiled
        FROM actions a LEFT JOIN runs r USING(queue,run_id) GROUP BY 1`, [days]);
      function summary(engineering: boolean) {
        const row = actions.rows.find(item => item.engineering === engineering);
        const successfulActions = numeric(row?.successful), measuredActions = numeric(row?.measured);
        const original = numeric(row?.original), compiled = numeric(row?.compiled);
        const estimatedTokensSaved = measuredActions ? Math.max(0, original - compiled) : null;
        return { successfulActions, failedActions: numeric(row?.failed), preparedActions: numeric(row?.prepared),
          measuredActions, unmeasuredActions: successfulActions - measuredActions,
          originalEstimatedTokens: measuredActions ? original : null, compiledEstimatedTokens: measuredActions ? compiled : null,
          estimatedTokensSaved, averageEstimatedTokensSaved: estimatedTokensSaved === null ? null : estimatedTokensSaved / measuredActions };
      }
      const hasUsage = schema.ai_activity_events && (await client.query<{present:boolean}>(`SELECT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema=current_schema() AND table_name='ai_activity_events' AND column_name='provider_total_tokens') AS present`)).rows[0]?.present;
      const observed = hasUsage ? (await client.query<Record<string, unknown>>(`SELECT count(*) FILTER (WHERE provider_total_tokens IS NOT NULL)::int AS measured,
        count(*) FILTER (WHERE provider_total_tokens IS NULL)::int AS unmeasured,
        sum(provider_input_tokens) AS input, sum(provider_cached_input_tokens) AS cached,
        sum(provider_output_tokens) AS output, sum(provider_total_tokens) AS total
        FROM ai_activity_events WHERE created_at>=now()-($1::int*interval '1 day') AND kind IN ('card','comment','planning','assistant','plugin') AND status IN ('success','error')`, [days])).rows[0] : null;
      await client.query('COMMIT');
      const providerUsage = normalizeProviderUsage(observed);
      return { id, name: source.name, status: 'available', providerUsage, ...summary(false),
        engineering: schema.card_runs && source.aiMode === 'development' ? summary(true) : null };
    } catch {
      try { await client?.query('ROLLBACK'); } catch { /* Do not expose query or connection details. */ }
      return unavailable;
    } finally {
      client?.release();
      await pool?.end().catch(() => undefined);
    }
  }

  async aiEconomy(days = 30) {
    if (![7, 30, 90].includes(days)) throw new Error('Período inválido; use 7, 30 ou 90 dias.');
    const aiEnvironments = (Object.keys(runtimeSources) as Array<keyof typeof runtimeSources>).filter(id => runtimeSources[id].aiMode !== 'none');
    const environments = await Promise.all(aiEnvironments.map(id => this.inspectEconomy(id, days)));
    const available = environments.filter(environment => environment.status === 'available');
    const total = (key: 'successfulActions' | 'failedActions' | 'measuredActions' | 'unmeasuredActions' | 'estimatedTokensSaved') => available.reduce((sum, environment) => sum + Number(environment[key] || 0), 0);
    const measuredActions = total('measuredActions');
    const estimatedTokensSaved = measuredActions ? total('estimatedTokensSaved') : null;
    return {
      generatedAt: new Date().toISOString(), windowDays: days, estimator: 'utf8-bytes-upper-bound/1',
      totals: { successfulActions: total('successfulActions'), failedActions: total('failedActions'), measuredActions,
        unmeasuredActions: total('unmeasuredActions'), estimatedTokensSaved,
        averageEstimatedTokensSaved: estimatedTokensSaved === null ? null : estimatedTokensSaved / measuredActions,
        availableEnvironments: available.length, environmentCount: environments.length },
      environments,
      limitations: [
        'Consumo observado cobre somente eventos assistivos com usage completo; execuções de código, embeddings, latência e hits/misses permanecem sem captura comprovada.',
        'A economia estimada vem apenas de contextos compilados e entregues com sucesso pelo Context Compiler; ações sem essa evidência não entram na média.',
        'O estimador usa bytes UTF-8 como limite superior aproximado. Isso não mede tokens faturados, cache do provedor, imagens nem o contexto interno do modelo.',
        'Cada ambiente conta suas execuções de desenvolvimento separadamente. Uma execução remota pode aparecer em dois ambientes.'
      ],
    };
  }

  private async sharedPackages() {
    try {
      const workspace = JSON.parse(await readFile(`${orbitRoot}/orbit.workspace.json`, 'utf8')) as { runtimes?: unknown[]; sharedPackages?: Array<{ id?: string; version?: string }> };
      const packages = new Map((workspace.sharedPackages || []).map(item => [item.id, item.version]));
      return { runtimes: Array.isArray(workspace.runtimes) ? workspace.runtimes.length : 0, core: packages.get('@orbit/core-source') || null, ui: packages.get('@orbit/ui-source') || null };
    } catch { return { runtimes: 0, core: null, ui: null }; }
  }

  async overview() {
    if (this.cache && Date.now() - this.cache.at < 5000) return this.cache.value;
    if (this.pending) return this.pending;
    this.pending = Promise.all([Promise.all((Object.keys(runtimeSources) as Array<keyof typeof runtimeSources>).filter(id => runtimeSources[id].aiMode !== 'none').map(id => inspectRuntime(id))), this.sharedPackages(), Promise.resolve().then(() => inspectKnowledgeBank())])
      .then(([environments, sharedPackages, knowledgeBank]) => {
        const value = { window: '30 dias', observedAt: new Date().toISOString(), sharedPackages, environments, knowledgeBank };
        this.cache = { at: Date.now(), value };
        return value;
      }).finally(() => { this.pending = undefined; });
    return this.pending;
  }
}
