import { setTimeout as delay } from 'node:timers/promises';
import { runtimeEnvironment } from './plugin-state.mjs';

const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const terminal = new Set(['success', 'failed', 'cancelled']);
const statuses = new Set(['queued', 'running', ...terminal]);

/** Local Workspace API only. The versioned Card owns the authorized demand,
 * project, facet, execution configuration and physical Forge dispatch policy. */
export function workspaceDemandDispatcher(context, { request = fetch, readEnvironment = runtimeEnvironment, waitMs = 900000, intervalMs = 3000 } = {}) {
  const runtime = context.config.runtimes.find(item => item.id === 'prod');
  if (!runtime || !Number.isInteger(runtime.apiPort) || runtime.apiPort < 1 || runtime.apiPort > 65535) throw new Error('Workspace API indisponível.');
  const origin = `http://127.0.0.1:${runtime.apiPort}`;
  let token;
  async function call(path, method = 'GET', body) {
    const response = await request(`${origin}${path}`, { method, redirect: 'error', signal: AbortSignal.timeout(method === 'POST' ? 90000 : 15000),
      headers: { 'cache-control': 'no-store', ...(body === undefined ? {} : { 'content-type': 'application/json' }), ...(token ? { authorization: `Bearer ${token}` } : {}) }, ...(body === undefined ? {} : { body: JSON.stringify(body) }) });
    if (!response.ok) {
      await response.body?.cancel().catch(() => {});
      throw new Error(`Workspace recusou a operação (HTTP ${response.status}).`);
    }
    try { return await response.json(); }
    catch { throw new Error('Resposta Workspace inválida.'); }
  }
  async function login() {
    if (token) return;
    const env = readEnvironment(context.root, runtime);
    if (!env.ORBIT_BOOTSTRAP_ROOT_EMAIL || !env.ORBIT_BOOTSTRAP_ROOT_PASSWORD) throw new Error('Credencial de operação Workspace indisponível.');
    const session = await call('/auth/login', 'POST', { email: env.ORBIT_BOOTSTRAP_ROOT_EMAIL, password: env.ORBIT_BOOTSTRAP_ROOT_PASSWORD });
    if (session?.mfa_required || typeof session?.token !== 'string' || !session.token || session.user?.is_root !== true) throw new Error('Sessão ROOT Workspace não autorizada.');
    token = session.token;
  }
  return async (card, requestKey) => {
    await login();
    // First verify the approved Card belongs to its expected board and project.
    // The enqueue endpoint revalidates both revisions and authorization itself.
    const board = await call(`/boards/${card.boardId}`);
    const demand = Array.isArray(board?.lists) ? board.lists.flatMap(list => Array.isArray(list.cards) ? list.cards : []).find(item => item.id === card.id) : null;
    if (board?.id !== card.boardId || board.project_environment_id !== card.environmentId || !demand) throw new Error('O Card aprovado não pertence ao projeto/quadro esperado.');
    if (demand.card_revision !== card.expectedCardRevision) throw new Error('A revisão do Card aprovado mudou.');
    const facets = await call(`/cards/${card.id}/facets`);
    if (facets?.development?.revision !== card.expectedDevelopmentFacetRevision || facets.development.empty || facets.development.legacy_pending) throw new Error('A revisão de desenvolvimento aprovada não está disponível.');
    let run = await call(`/cards/${card.id}/runs`, 'POST', { request_key: requestKey, expected_card_revision: card.expectedCardRevision, expected_development_facet_revision: card.expectedDevelopmentFacetRevision });
    if (!uuid.test(run?.id ?? '') || !statuses.has(run.status)) throw new Error('Recibo de execução Workspace inválido.');
    const runId = run.id, deadline = Date.now() + waitMs;
    let cursor = '0', observationError;
    while (!terminal.has(run.status) && Date.now() < deadline) {
      await delay(Math.min(intervalMs, Math.max(1, deadline - Date.now())));
      try {
        const observed = await call(`/execution/runs/${runId}?after=${cursor}`);
        if (observed?.id !== runId || !statuses.has(observed.status)) throw new Error('Recibo de acompanhamento Workspace inválido.');
        run = observed;
        if (typeof run.logsCursor === 'string' && /^\d{1,20}$/.test(run.logsCursor)) cursor = run.logsCursor;
      } catch {
        // The enqueue receipt remains authoritative when a status read fails.
        // A repeat uses the same request key and can recover the pending run.
        observationError = 'workspace-status-unavailable';
        break;
      }
    }
    return { runId, status: run.status, terminal: terminal.has(run.status), stage: typeof run.stage === 'string' && /^[a-zA-Z0-9_.:-]{1,80}$/.test(run.stage) ? run.stage : null, ...(observationError ? { observationError } : {}) };
  };
}
