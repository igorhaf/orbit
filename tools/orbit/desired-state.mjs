import { existsSync, lstatSync, readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { isDeepStrictEqual } from 'node:util';
import { preflight, projectState, execute as preflightExecute } from './preflight.mjs';
import { inspectShared, persistSharedPlan, safePath } from './shared.mjs';
import { loadWorkspaceConfig } from './workspace-config.mjs';
import { workspaceDemandDispatcher } from './dsr-dispatch.mjs';
import { reconciliationObservation, publishReconciliation } from './dsr-telemetry.mjs';
import { observeConsistency } from './consistency.mjs';

const idPattern = /^@?[a-zA-Z0-9][a-zA-Z0-9._@/-]*$/;
const own = (value, key) => Object.prototype.hasOwnProperty.call(value, key);
const digest = value => createHash('sha256').update(value).digest('hex');
const sha256 = /^[a-f0-9]{64}$/;
const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const versionPattern = /^\d+\.\d+\.\d+$/;
const readHash = (root, path) => digest(readFileSync(safePath(root, path)));
const invalid = message => { throw new Error(`Invalid desired state: ${message}`); };

/** A declaration is an input to reconciliation, never proof that the runtime is healthy. */
export function desiredFromWorkspace(config, source = 'orbit.workspace.json') {
  return {
    schemaVersion: 1, authority: 'workspace-declaration', source,
    sharedPackages: config.sharedPackages.map(({ id, version }) => ({ id, version })),
    runtimes: config.runtimes.map(({ id, webPort, apiPort }) => ({ id, webPort: webPort ?? null, apiPort: apiPort ?? null })),
  };
}

function validate(desired) {
  if (!desired || desired.schemaVersion !== 1 || !['workspace-declaration', 'proposal', 'approved'].includes(desired.authority)
    || typeof desired.source !== 'string' || !desired.source || !Array.isArray(desired.runtimes)
    || !Array.isArray(desired.sharedPackages)) invalid('schema, authority, source and arrays are required');
  if (desired.planningMap !== undefined && desired.planningMap !== true) invalid('planningMap must require an aligned project map');
  const ids = new Set();
  for (const runtime of desired.runtimes) {
    if (!runtime || !idPattern.test(runtime.id || '') || ids.has(runtime.id)) invalid('runtime IDs must be unique');
    ids.add(runtime.id);
    for (const port of ['webPort', 'apiPort']) if (own(runtime, port) && runtime[port] !== null
      && (!Number.isInteger(runtime[port]) || runtime[port] < 1 || runtime[port] > 65535)) invalid(`${runtime.id}.${port} is not a port`);
    if (own(runtime, 'telemetry')) {
      const item = runtime.telemetry;
      if (!item || typeof item !== 'object' || Array.isArray(item) || !Object.keys(item).length ||
        Object.keys(item).some(key => !['sourceAvailable', 'metricsAvailable'].includes(key) || item[key] !== true))
        invalid(`${runtime.id}.telemetry must require sourceAvailable and/or metricsAvailable`);
    }
    if (own(runtime, 'plugins')) {
      if (!Array.isArray(runtime.plugins)) invalid(`${runtime.id}.plugins must be an array`);
      const plugins = new Set();
      for (const plugin of runtime.plugins) {
        if (!plugin || !idPattern.test(plugin.id || '') || plugins.has(plugin.id)) invalid(`${runtime.id} plugin IDs must be unique`);
        plugins.add(plugin.id);
        if (own(plugin, 'version') && (typeof plugin.version !== 'string' || !plugin.version)) invalid(`${runtime.id}/${plugin.id}.version is invalid`);
        if (own(plugin, 'enabled') && typeof plugin.enabled !== 'boolean') invalid(`${runtime.id}/${plugin.id}.enabled must be boolean`);
        if (own(plugin, 'installed') && typeof plugin.installed !== 'boolean') invalid(`${runtime.id}/${plugin.id}.installed must be boolean`);
        if (plugin.installed === false && plugin.enabled === true) invalid(`${runtime.id}/${plugin.id} cannot be enabled while uninstalled`);
        for (const key of ['dependencies', 'capabilities']) if (own(plugin, key)
          && (!Array.isArray(plugin[key]) || plugin[key].some(item => typeof item !== 'string' || !idPattern.test(item)) || new Set(plugin[key]).size !== plugin[key].length)) invalid(`${runtime.id}/${plugin.id}.${key} is invalid`);
      }
    }
  }
  if (desired.demands !== undefined) {
    if (!Array.isArray(desired.demands) || desired.demands.length > 100) invalid('demands must be a bounded array of approved Card bindings');
    const keys = new Set(), cards = new Map();
    for (const demand of desired.demands) {
      if (!demand || !(demand.runtime === null || ids.has(demand.runtime)) || typeof demand.kind !== 'string' || !/^[a-z][a-z-]{1,79}$/.test(demand.kind) || typeof demand.subject !== 'string' || !demand.subject || demand.subject.length > 400) invalid('demand discrepancy identity is invalid');
      const card = demand.card;
      if (!card || !uuid.test(card.id || '') || !uuid.test(card.boardId || '') || typeof card.environmentId !== 'string' || !idPattern.test(card.environmentId) || ![card.expectedCardRevision, card.expectedDevelopmentFacetRevision].every(value => Number.isSafeInteger(value) && value >= 1)) invalid('demand requires a Card, board, environment and both approved revisions');
      const key = JSON.stringify([demand.runtime,demand.kind,demand.subject]);
      if (keys.has(key) || cards.has(card.id) && !isDeepStrictEqual(cards.get(card.id), { runtime: demand.runtime, card })) invalid('duplicate discrepancy or conflicting Card binding');
      keys.add(key);cards.set(card.id,{ runtime: demand.runtime, card });
    }
  }
  const packages = new Set();
  for (const pkg of desired.sharedPackages) {
    if (!pkg || !idPattern.test(pkg.id || '') || packages.has(pkg.id) || typeof pkg.version !== 'string' || !/^\d+\.\d+\.\d+$/.test(pkg.version)) invalid('shared package ID/version is invalid or duplicated');
    packages.add(pkg.id);
  }
  if (desired.knowledgeRecords !== undefined) {
    if (!Array.isArray(desired.knowledgeRecords) || desired.knowledgeRecords.length > 100) invalid('knowledgeRecords must be a bounded array');
    const records = new Set();
    for (const item of desired.knowledgeRecords) {
      if (!item || !(item.runtime === 'shared' || ids.has(item.runtime)) || typeof item.key !== 'string' || !/^[a-z0-9][a-z0-9_-]{0,79}$/.test(item.key)) invalid('knowledge record runtime/key is invalid');
      const key = `${item.runtime}/${item.key}`;
      if (records.has(key)) invalid('knowledge record requirement is duplicated');
      records.add(key);
    }
  }
}

/** Builds an evidence-backed discrepancy list and dependency order without changing product state. */
export function reconcileDesiredState(desired, psr, consistency) {
  validate(desired);
  if (!psr || psr.operation !== 'project-state' || psr.schemaVersion !== 1) throw new Error('A source-backed PSR receipt is required.');
  const discrepancies = [], actions = [];
  const add = (kind, runtime, subject, expected, actual, evidence, disposition, automatic = false) => {
    const id = `D${String(discrepancies.length + 1).padStart(4, '0')}`;
    discrepancies.push({ id, kind, runtime, subject, expected, actual, evidence, disposition });
    if (disposition === 'review') actions.push({ id: `A${id.slice(1)}`, discrepancy: id, kind: automatic ? 'sync-shared-projections' : 'review-source-contract', dependsOn: [], automatic, executionAllowed: false });
  };
  if(desired.planningMap===true&&psr.planningMap?.status!=='aligned')add('planning-project-map',null,'workspace-forge','aligned',psr.planningMap?.status??'not-inspected','PSR.planningMap','inspect');
  const knownPackages = new Map(psr.declaredSharedPackages.map(pkg => [pkg.id, pkg.version]));
  for (const pkg of desired.sharedPackages) {
    const actual = knownPackages.get(pkg.id) ?? null;
    if (actual !== pkg.version) add('shared-package-version', null, pkg.id, pkg.version, actual, 'PSR.declaredSharedPackages', 'review');
  }
  const knownRuntimes = new Map(psr.runtimes.map(runtime => [runtime.id, runtime]));
  for (const target of desired.runtimes) {
    const current = knownRuntimes.get(target.id);
    if (!current) { add('runtime-absent-from-receipt', target.id, target.id, 'present', null, 'PSR.runtimes', 'inspect'); continue; }
    for (const field of ['webPort', 'apiPort']) if (own(target, field) && target[field] !== current.declared[field])
      add('declared-port', target.id, field, target[field], current.declared[field], `PSR.runtimes.${target.id}.declared.${field}`, 'review');
    if (target.telemetry) for (const [required, observedField] of [['sourceAvailable', 'status'], ['metricsAvailable', 'metricStatus']])
      if (target.telemetry[required] === true) {
        const actual = current.observed?.telemetry?.[observedField] ?? 'not-inspected';
        if (actual !== 'available') add(actual === 'not-inspected' ? 'telemetry-not-observed' : 'telemetry-unavailable',
          target.id, required, 'available', actual, `PSR.runtimes.${target.id}.observed.telemetry.${observedField}`, 'inspect');
      }
    const plugins = new Map((current.known?.plugins || []).map(plugin => [plugin.id, plugin]));
    for (const targetPlugin of target.plugins || []) {
      const plugin = plugins.get(targetPlugin.id);
      if (!plugin) { add('plugin-missing-or-unresolved', target.id, targetPlugin.id, 'declared', null, `PSR.runtimes.${target.id}.known.plugins`, 'inspect'); continue; }
      if (own(targetPlugin, 'version') && targetPlugin.version !== plugin.version)
        add('plugin-version', target.id, targetPlugin.id, targetPlugin.version, plugin.version, plugin.source, 'review');
      for (const field of ['dependencies', 'capabilities']) if (own(targetPlugin, field)) {
        const expected = [...targetPlugin[field]].sort(), actual = [...plugin[field]].sort();
        if (JSON.stringify(expected) !== JSON.stringify(actual)) add(`plugin-${field}`, target.id, targetPlugin.id, expected, actual, plugin.source, 'review');
      }
      if (own(targetPlugin, 'enabled') || own(targetPlugin, 'installed')) {
        const live = current.observed?.livePluginState;
        const visible = live?.status === 'available' ? live.plugins.find(item => item.id === targetPlugin.id) : null;
        const lifecycle = live?.lifecycle?.status === 'available' ? live.lifecycle.plugins.find(item => item.id === targetPlugin.id) : null;
        const evidence = `PSR.runtimes.${target.id}.observed.livePluginState`;
        const contradictory = live?.lifecycle?.status === 'available' && live.status === 'available' &&
          (Boolean(visible) !== Boolean(lifecycle?.installed) || visible && lifecycle &&
            ['version', 'enabled', 'configuredEnabled'].some(field => visible[field] !== lifecycle[field]));
        if (contradictory) {
          add('plugin-observation-conflict', target.id, targetPlugin.id, 'consistent-catalogs', 'conflicting-observations', evidence, 'inspect');
          continue;
        }
        if (own(targetPlugin, 'installed')) {
          if (!lifecycle) add('plugin-installation-not-observed', target.id, targetPlugin.id, targetPlugin.installed,
            live?.lifecycle?.status === 'available' ? 'not-eligible' : live?.lifecycle?.status || 'not-inspected', `${evidence}.lifecycle`, 'inspect');
          else if (lifecycle.installed !== targetPlugin.installed) add('plugin-installed', target.id, targetPlugin.id,
            targetPlugin.installed, lifecycle.installed, `${evidence}.lifecycle.plugins.${targetPlugin.id}`, 'review');
        }
        if (own(targetPlugin, 'enabled')) {
          const observed = visible ?? lifecycle;
          if (!observed) add(live?.status === 'available' ? 'plugin-not-visible' : 'plugin-live-not-observed',
            target.id, targetPlugin.id, targetPlugin.enabled, live?.status === 'available' ? 'not-visible' : live?.status || 'not-inspected', evidence, 'inspect');
          else if (observed.enabled !== targetPlugin.enabled) add('plugin-enabled', target.id, targetPlugin.id,
            targetPlugin.enabled, observed.enabled, `${evidence}.${visible ? 'plugins' : 'lifecycle.plugins'}.${targetPlugin.id}`, 'review');
        }
      }
    }
    for (const projection of current.projections || []) {
      const stale = projection.classification === 'stale-projection';
      const packageApproved = desired.authority === 'approved' && desired.sharedPackages.some(pkg => pkg.id === projection.package && knownPackages.get(pkg.id) === pkg.version);
      add('shared-projection-drift', target.id, projection.path, projection.canonicalHash, projection.actualHash, projection.path, stale ? 'review' : 'inspect', stale && packageApproved);
    }
    for (const finding of current.findings || []) if (finding.code === 'stale-lock') {
      add('shared-lock-drift', target.id, finding.path, 'canonical-lock', 'stale', finding.path, 'review', desired.authority === 'approved' && desired.sharedPackages.length > 0);
    }
  }
  for (const target of desired.knowledgeRecords || []) {
    const runtime = target.runtime === 'shared' ? null : target.runtime;
    const subject = `${target.runtime}/${target.key}`;
    const item = consistency?.operation === 'project-consistency'
      ? consistency.knowledgeRecords.find(record => record.runtime === target.runtime && record.key === target.key && record.selected) : undefined;
    const evidence = { record: item?.path ?? null, digest: item?.digest ?? null,
      sources: item?.sources.filter(source => source.status !== 'current') ?? [], impactDigest: consistency?.impactDigest ?? null };
    if (!item || item.status === 'missing') {
      add(item ? 'knowledge-record-missing' : 'knowledge-record-not-observed', runtime, subject, 'current', item ? 'missing' : 'not-inspected', evidence, 'inspect');
    } else if (item.status === 'stale') {
      const unavailable = evidence.sources.some(source => source.status === 'unavailable');
      add('knowledge-record-stale', runtime, subject, 'current', 'stale', evidence, unavailable ? 'inspect' : 'review');
    }
  }
  const pluginActions = new Map();
  for (const action of actions) {
    const discrepancy = discrepancies.find(item => item.id === action.discrepancy);
    if (!discrepancy.kind.startsWith('plugin-')) continue;
    const key = `${discrepancy.runtime}/${discrepancy.subject}`;
    const list = pluginActions.get(key) || [];
    list.push(action.id);
    pluginActions.set(key, list);
  }
  for (const target of desired.runtimes) for (const plugin of target.plugins || []) {
    const owned = pluginActions.get(`${target.id}/${plugin.id}`) || [];
    const dependencies = (plugin.dependencies || []).flatMap(id => pluginActions.get(`${target.id}/${id}`) || []);
    for (const action of actions.filter(item => owned.includes(item.id))) action.dependsOn = [...new Set(dependencies)].sort();
  }
  const ordered = [], remaining = new Map(actions.map(action => [action.id, action]));
  while (remaining.size) {
    const ready = [...remaining.values()].filter(action => action.dependsOn.every(id => !remaining.has(id)));
    if (!ready.length) break;
    for (const action of ready) { ordered.push(action.id); remaining.delete(action.id); }
  }
  // The source manifest and PSR are distinct receipts. Neither proves live configuration.
  const blockedByBoundary = consistency?.impact?.structural?.boundary?.status === 'blocked';
  const state = blockedByBoundary ? 'BLOCKED_BY_BOUNDARY' : psr.status === 'BLOCK' ? 'BLOCKED_BY_PSR' : discrepancies.length ? 'DIVERGENT'
    : desired.authority === 'workspace-declaration' ? 'DECLARATION_SELF_CHECK' : 'DESIRED_CHECKS_ALIGNED';
  return {
    schemaVersion: 1, operation: 'desired-state-reconciliation', readOnly: true, written: false,
    authority: desired.authority, desiredSource: desired.source, psrGit: psr.git,
    ...(blockedByBoundary ? {ok:false} : {}),
    state, independentDesiredState: desired.authority !== 'workspace-declaration',
    psrStatus: psr.status ?? 'NOT_VERIFIED', liveState: psr.observabilityProbe && psr.runtimes.some(runtime => runtime.observed?.livePluginState?.status === 'available')
      ? 'OAM_AND_PLUGIN_CATALOG_PARTIALLY_OBSERVED' : psr.observabilityProbe ? 'OAM_PARTIALLY_OBSERVED'
        : psr.runtimes.some(runtime => runtime.observed?.livePluginState?.status === 'available') ? 'PLUGIN_CATALOG_PARTIALLY_OBSERVED' : 'NOT_VERIFIED', promotionReady: false,
    ...(psr.runtimeHealth ? { runtimeHealth: psr.runtimeHealth } : {}),
    ...(psr.planningMap ? { planningMap: psr.planningMap } : {}),
    observabilityEvidence: psr.observabilityProbe ? {
      status: psr.observabilityProbe.status, observedAt: psr.observabilityProbe.observedAt, hours: psr.observabilityProbe.hours,
      sources: psr.runtimes.map(runtime => ({ runtime: runtime.id, ...runtime.observed.telemetry })),
    } : null,
    ...(consistency ? { consistencyEvidence: consistency, impactDigest: consistency.impactDigest } : {}),
    discrepancies, actions, actionOrder: ordered, actionGraphStatus: remaining.size ? 'CYCLE' : 'ACYCLIC',
    limitations: ['live-state-not-fully-verified', 'catalog-excludes-hidden-plugins', 'automatic-actions-require-a-verified-write-plan', 'other-actions-require-independent-review'],
  };
}

/** Release planning reuses the canonical projection inspection. A destination
 * must still contain its recorded prior release; an independent deletion or
 * edit is never inferred to be a stale projection. */
function projectionPlan(context, runtime, desired, before) {
  const { root, config } = context;
  const host = config.runtimes.find(item => item.id === runtime);
  const approved = new Map(desired.sharedPackages.map(pkg => [pkg.id, pkg.version]));
  const state = inspectShared(context, runtime);
  const errors = state.diagnostics.map(item => ({ code: item.code, path: item.path ?? null, package: item.package ?? null }));
  const discrepancies = new Map(before.discrepancies.filter(item => item.runtime === runtime).map(item => [item.subject, item]));
  const entries = [];
  const approvePackage = id => approved.has(id) && state.packages.some(pkg => pkg.id === id && pkg.version === approved.get(id));
  for (const projection of state.projections) {
    const observed = state.projectionStates.find(item => item.path === projection.path);
    const receipt = discrepancies.get(projection.path);
    if (!observed || observed.actual === null || observed.actual !== observed.locked || receipt?.kind !== 'shared-projection-drift' || receipt.actual !== observed.actual || receipt.expected !== observed.canonical || !approvePackage(projection.package)) {
      errors.push({ code: 'unapproved-or-independent-projection', path: projection.path, package: projection.package });
      continue;
    }
    entries.push({ path: projection.path, before: observed.actual, contents: projection.contents });
  }
  for (const lock of state.locks) {
    const path = safePath(root, lock.path);
    if (lock.path !== `${host.app}/orbit.shared-lock.json` || !existsSync(path) || !lstatSync(path).isFile() || !discrepancies.has(lock.path)) {
      errors.push({ code: 'unverified-lock', path: lock.path });
      continue;
    }
    const original = readFileSync(path);
    let old, next;
    try { old = JSON.parse(original); next = JSON.parse(lock.contents); }
    catch { errors.push({ code: 'invalid-lock', path: lock.path }); continue; }
    const known = new Set(state.packages.map(pkg => pkg.id));
    const valid = old?.schemaVersion === 1 && old.runtime === runtime && Array.isArray(old.packages) && Array.isArray(next.packages)
      && new Set(old.packages.map(pkg => pkg?.id)).size === old.packages.length
      && old.packages.every(pkg => pkg && known.has(pkg.id) && versionPattern.test(pkg.version) && sha256.test(pkg.integrity) && pkg.files && typeof pkg.files === 'object' && !Array.isArray(pkg.files) && Object.values(pkg.files).every(hash => typeof hash === 'string' && sha256.test(hash)));
    if (!valid) { errors.push({ code: 'invalid-lock', path: lock.path }); continue; }
    const changed = next.packages.filter(pkg => !isDeepStrictEqual(pkg, old.packages.find(previous => previous.id === pkg.id)));
    if (changed.some(pkg => !approvePackage(pkg.id))) { errors.push({ code: 'unapproved-lock-release', path: lock.path }); continue; }
    entries.push({ path: lock.path, before: digest(original), contents: lock.contents });
  }
  // Verify that every source/lock write identified by this fresh plan has a
  // matching discrepancy in the prior PSR. Any changed input requires replan.
  return { entries, errors, fingerprint: digest(JSON.stringify({ packages: state.packages.map(({ id, version, integrity }) => ({ id, version, integrity })), entries: entries.map(({ path, before, contents }) => ({ path, before, after: digest(contents) })) })) };
}

/** Authorized source reconciliation, followed by fresh projection and PSR
 * verification. Review actions are preserved as handoffs rather than being
 * silently treated as successful or converted to unrelated code changes. */
export async function applyDesiredState(desired, before, context, observe, write = false, assertAuthorityCurrent = () => {}, dispatch, authorityHash = digest(JSON.stringify(desired))) {
  validate(desired);
  if (before.state === 'BLOCKED_BY_BOUNDARY') throw new Error('Resolve architectural ownership before reconciliation.');
  if (dispatch && !write) throw new Error('O despacho exige aplicação autorizada.');
  if (write && desired.authority !== 'approved') throw new Error('Use uma especificação aprovada para aplicar a conciliação.');
  const ordered = before.actionOrder.map(id => before.actions.find(action => action.id === id));
  const runtimes = [...new Set(ordered.filter(action => action?.automatic).map(action => before.discrepancies.find(item => item.id === action.discrepancy).runtime))];
  const batches = [];
  let written = false;
  const configuration = readFileSync(safePath(context.root, 'orbit.workspace.json'));
  const configHash = digest(configuration);
  const declared = JSON.parse(configuration);
  if (!isDeepStrictEqual(declared.sharedPackages, context.config.sharedPackages) || !Array.isArray(declared.runtimes) || declared.runtimes.some(runtime => !context.config.runtimes.some(loaded => loaded.id === runtime.id && loaded.app === runtime.app))) throw new Error('A declaração carregada do workspace mudou; refaça a inspeção.');
  const assertConfigCurrent = () => {
    const liveConfig = loadWorkspaceConfig(context.root);
    if (readHash(context.root, 'orbit.workspace.json') !== configHash || !isDeepStrictEqual(liveConfig.runtimes, context.config.runtimes)) throw new Error('A declaração do workspace mudou durante a conciliação.');
  };
  const mismatchedRelease = before.discrepancies.some(item => item.kind === 'shared-package-version');
  for (const runtime of runtimes) {
    const batch = { runtime, status: 'planned', paths: [], diagnostics: [], verified: false };
    batches.push(batch);
    if (mismatchedRelease) { batch.status = 'blocked'; batch.diagnostics.push({ code: 'desired-version-mismatch' }); continue; }
    try {
      const plan = projectionPlan(context, runtime, desired, before);
      batch.paths = plan.entries.map(({ path, before, contents }) => ({ path, before, after: digest(contents) }));
      batch.planFingerprint = plan.fingerprint;
      batch.diagnostics = plan.errors;
      if (plan.errors.length) { batch.status = 'blocked'; continue; }
      if (!plan.entries.length) { batch.status = 'blocked'; batch.diagnostics.push({ code: 'projection-plan-changed' }); continue; }
      if (!write) continue;
      assertAuthorityCurrent();
      assertConfigCurrent();
      const current = projectionPlan(context, runtime, desired, before);
      if (current.errors.length || current.fingerprint !== plan.fingerprint) throw new Error('O plano de projeções mudou durante a conciliação.');
      persistSharedPlan(context.root, plan.entries);
      written = true;
      batch.status = 'applied';
      const observed = inspectShared(context, runtime);
      batch.verified = !observed.diagnostics.length && !observed.projections.length && !observed.locks.length;
      if (!batch.verified) { batch.status = 'verification-failed'; batch.diagnostics.push({ code: 'projection-verification-failed' }); }
    } catch (error) {
      batch.status = 'failed';
      batch.diagnostics.push({ code: 'reconciliation-failed', message: error.message, ...(error.rollbackFailures?.length ? { rollbackFailures: error.rollbackFailures } : {}) });
    }
  }
  let after = write && batches.length > 0 ? await observe() : before;
  const keyFor = item => JSON.stringify([item.runtime, item.kind, item.subject]);
  const bindings = new Map((desired.demands || []).map(demand => [keyFor(demand), demand.card]));
  const actionState = after;
  const handoffs = actionState.actionOrder.map(id => actionState.actions.find(action => action.id === id)).filter(action => !action.automatic || write).map(action => {
    const item = actionState.discrepancies.find(entry => entry.id === action.discrepancy);
    const card = bindings.get(keyFor(item));
    return { action: action.id, runtime: item.runtime, discrepancy: item.id, kind: item.kind, subject: item.subject, evidence: item.evidence, expected: item.expected, actual: item.actual, dependsOn: action.dependsOn,
      ...(card ? { card } : {}), status: card ? desired.authority === 'approved' ? 'bound-demand-awaiting-verification' : 'requires-approved-spec' : 'requires-authorized-demand', executor: 'forge', promotionAuthorized: false };
  });
  const attempted = new Set();
  let dispatchRequested = false;
  if (dispatch && actionState.actionGraphStatus === 'ACYCLIC') {
    const byId = new Map(handoffs.map(handoff => [handoff.action, handoff]));
    const unresolved = handoff => after.discrepancies.some(item => keyFor(item) === keyFor(handoff));
    for (const handoff of handoffs) {
      if (!unresolved(handoff)) { if (!handoff.run) handoff.status = 'already-reconciled'; continue; }
      if (!handoff.card || attempted.has(handoff.card.id)) continue;
      const group = handoffs.filter(item => item.card?.id === handoff.card.id);
      const groupIds = new Set(group.map(item => item.action));
      const dependenciesPending = group.some(item => item.dependsOn.some(id => !groupIds.has(id) && (!byId.has(id) || unresolved(byId.get(id)))));
      if (dependenciesPending) { for (const item of group) if (unresolved(item)) item.status = 'waiting-on-dependency'; continue; }
      attempted.add(handoff.card.id);
      const requestKey = `dsr:${digest(JSON.stringify({ authorityHash, card: handoff.card }))}`;
      for (const item of group) item.requestKey = requestKey;
      try {
        assertAuthorityCurrent();
        assertConfigCurrent();
        dispatchRequested = true;
        const run = await dispatch(handoff.card, requestKey);
        after = await observe();
        for (const item of group) {
          item.run = run;
          item.status = run.status === 'success' ? unresolved(item) ? 'execution-completed-state-divergent' : 'reconciled' : run.terminal ? 'execution-failed' : 'execution-pending';
        }
      } catch (error) {
        for (const item of group) { item.status = 'dispatch-failed'; item.diagnostic = error.message; }
      }
    }
  }
  return { schemaVersion: 1, operation: 'desired-state-execution', mode: write ? 'apply' : 'plan', written, dispatchRequested, readOnly: !written && !dispatchRequested,
    ok: write ? after.discrepancies.length === 0 && after.state === 'DESIRED_CHECKS_ALIGNED' : batches.every(batch => batch.status === 'planned'),
    before, after, batches, outstanding: after.discrepancies, handoffs, promotionReady: false };
}

export async function execute(command, args, context) {
  if (command !== 'dsr' || !['inspect', 'reconcile'].includes(args[0])) throw new Error('Use dsr inspect ou dsr reconcile [--spec relative.json] [--runtime id] [--write].');
  let files, reference, specPath, runtimeId, observe = false, livePlugins = false, liveHealth = false, actorBootstrap = false, actorEmail, write = false, dispatch = false;
  for (let i = 1; i < args.length; i++) {
    const key = args[i];
    if (key === '--observe') { observe = true; continue; }
    if (key === '--live-plugins') { livePlugins = true; continue; }
    if (key === '--live-health') { liveHealth = true; continue; }
    if (key === '--actor-bootstrap') { actorBootstrap = true; continue; }
    if (key === '--write' && args[0] === 'reconcile') { write = true; continue; }
    if (key === '--dispatch' && args[0] === 'reconcile') { dispatch = true; continue; }
    const value = args[++i];
    if (!value || value.startsWith('--')) throw new Error(`${key} requires a value`);
    if (key === '--spec') specPath = value;
    else if (args[0] === 'inspect' && key === '--files') {
      files = value.split(',').filter(Boolean);
      if (!files.length) throw new Error('Select at least one impact path.');
    }
    else if (args[0] === 'inspect' && key === '--base') reference = value;
    else if (key === '--runtime') runtimeId = value;
    else if (key === '--actor-email') actorEmail = value;
    else throw new Error(`Unknown DSR argument: ${key}`);
  }
  if (reference && !files) throw new Error('--base requires --files for DSR inspection.');
  if (dispatch && (!write || !actorBootstrap || actorEmail)) throw new Error('Use --dispatch com --write e --actor-bootstrap.');
  if (observe && actorBootstrap === Boolean(actorEmail) || !observe && !dispatch && (actorBootstrap || actorEmail))
    throw new Error('Use --observe with exactly one of --actor-bootstrap or --actor-email.');
  if (write && !specPath) throw new Error('A aplicação requer uma especificação independente aprovada.');
  const specBytes = specPath ? readFileSync(safePath(context.root, specPath)) : null;
  const desired = specBytes ? JSON.parse(specBytes) : desiredFromWorkspace(context.config);
  const authorityHash = specBytes ? digest(specBytes) : digest(JSON.stringify(desired));
  const assertAuthorityCurrent = () => { if (specBytes && readHash(context.root, specPath) !== digest(specBytes)) throw new Error('A especificação desejada mudou durante a conciliação.'); };
  validate(desired);
  if (runtimeId) {
    if (!desired.runtimes.some(runtime => runtime.id === runtimeId)) throw new Error('Runtime ausente da especificação desejada.');
    desired.runtimes = desired.runtimes.filter(runtime => runtime.id === runtimeId);
    if (desired.demands) desired.demands = desired.demands.filter(demand => demand.runtime === runtimeId || demand.runtime === null);
    if (desired.knowledgeRecords) desired.knowledgeRecords = desired.knowledgeRecords.filter(record => record.runtime === runtimeId || record.runtime === 'shared');
  }
  const capture = async () => {
    const current = { ...context, config: loadWorkspaceConfig(context.root) };
    const receipt = observe || livePlugins || liveHealth ? await preflightExecute('preflight', ['--state', ...(runtimeId ? ['--runtime', runtimeId] : []),
      ...(observe ? ['--observe', actorBootstrap ? '--actor-bootstrap' : '--actor-email', ...(actorBootstrap ? [] : [actorEmail])] : []),
      ...(liveHealth ? ['--live-health'] : livePlugins ? ['--live-plugins'] : [])], current)
      : projectState(preflight(current, runtimeId), current.config, current.root);
    const consistency = files || desired.knowledgeRecords?.length
      ? await observeConsistency(current, { targets: desired.knowledgeRecords ?? [], files, reference })
      : undefined;
    return reconcileDesiredState(desired, receipt, consistency);
  };
  const started=performance.now();
  let before, result;
  try {
    before=await capture();
    if(args[0]==='inspect')return before;
    result=await applyDesiredState(desired,before,context,capture,write,assertAuthorityCurrent,dispatch?workspaceDemandDispatcher(context):undefined,authorityHash);
  }catch(error){
    if(write)await publishReconciliation(context,reconciliationObservation(null,before,Math.round(performance.now()-started),authorityHash,runtimeId),{actorBootstrap,actorEmail});
    throw error;
  }
  if(write){
    const observation=reconciliationObservation(result,before,Math.round(performance.now()-started),authorityHash,runtimeId);
    result.telemetry={...await publishReconciliation(context,observation,{actorBootstrap,actorEmail}),observation};
  }
  return result;
}
