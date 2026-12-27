import { createHash } from 'node:crypto';
import { createRequire } from 'node:module';
import { readFileSync, readdirSync } from 'node:fs';
import { safePath } from './shared.mjs';
import { runtimeEnvironment } from './plugin-state.mjs';
import { runtimeModulePath } from './runtime-module-dependencies.mjs';

const hash = value => createHash('sha256').update(value).digest('hex');
const migrationName = /^\d+_[\w-]+\.sql$/;
const checksumPattern = /^[a-f0-9]{64}$/;

export function compareMigrationLedger(expected, applied, acceptsReplacement = () => false) {
  const ledger = new Map(applied.map(row => [row.version, row.checksum]));
  if (ledger.size !== applied.length || applied.some(row => !migrationName.test(row.version) || !checksumPattern.test(row.checksum))) throw new Error('invalid-migration-ledger');
  const missing = [], mismatches = [], acceptedReplacements = [];
  for (const [version, checksum] of expected) {
    const installed = ledger.get(version);
    if (!installed) missing.push(version);
    else if (installed !== checksum) {
      (acceptsReplacement(version, installed, checksum) ? acceptedReplacements : mismatches).push(version);
    }
  }
  const extraApplied = [...ledger.keys()].filter(version => !expected.has(version)).sort();
  return { status: missing.length || mismatches.length ? 'divergent' : 'aligned', expectedCount: expected.size, appliedCount: ledger.size, missing, mismatches, acceptedReplacements, extraApplied };
}

async function httpProbe(port, path, isApi) {
  const observedAt = new Date().toISOString();
  if (!Number.isInteger(port) || port < 1 || port > 65535) return { status: 'unavailable', observedAt, reason: 'invalid-port' };
  let response;
  const start = performance.now();
  try {
    response = await fetch(`http://127.0.0.1:${port}${path}`, { redirect: 'manual', signal: AbortSignal.timeout(4_000) });
    const status = response.status;
    const healthy = status === 200 && (!isApi || (await response.json())?.status === 'ok');
    return { status: healthy ? 'available' : 'unhealthy', httpStatus: status, durationMs: Math.round(performance.now() - start), observedAt };
  } catch {
    return { status: 'unavailable', observedAt, durationMs: Math.round(performance.now() - start) };
  } finally { await response?.body?.cancel().catch(() => undefined); }
}

async function databaseProbe(root, runtime) {
  const observedAt = new Date().toISOString();
  let client;
  try {
    const require = createRequire(safePath(root, `${runtime.app}/package.json`));
    const { Client } = require('pg');
    const url = runtimeEnvironment(root, runtime).DATABASE_URL;
    if (typeof url !== 'string' || !url) throw new Error('database-not-configured');
    client = new Client({ connectionString: url, connectionTimeoutMillis: 3_000, statement_timeout: 4_000, application_name: 'orbit-psr-read-only' });
    await client.connect();
    await client.query('BEGIN READ ONLY');
    const { rows: [identity] } = await client.query(`SELECT current_database() AS database, current_schema() AS schema,
      inet_server_addr()::text AS server, current_setting('port') AS port, pg_postmaster_start_time()::text AS started,
      current_setting('server_version_num') AS version, current_setting('transaction_read_only') AS read_only`);
    if (identity.read_only !== 'on') throw new Error('transaction-not-read-only');
    const databaseFingerprint = hash(JSON.stringify([identity.server, identity.port, identity.started, identity.database]));
    const directory = `${runtime.app}/apps/api/sql/migrations`;
    const files = readdirSync(safePath(root, directory)).filter(name => migrationName.test(name)).sort();
    const expected = new Map(files.map(name => [name, hash(readFileSync(safePath(root, `${directory}/${name}`)))]));
    const { rows } = await client.query('SELECT version,checksum FROM schema_migrations ORDER BY version');
    require('tsx/cjs');
    const { acceptsAppliedMigrationChecksumReplacement } = require(safePath(root, runtimeModulePath('migration-equivalence',runtime)));
    return { status: 'available', observedAt, authority: 'read-only-postgresql-ledger', databaseFingerprint, schemaFingerprint: hash(JSON.stringify([databaseFingerprint, identity.schema])), serverVersion: Number(identity.version), migrations: compareMigrationLedger(expected, rows, acceptsAppliedMigrationChecksumReplacement) };
  } catch (error) {
    return { status: 'unavailable', observedAt, authority: 'read-only-postgresql-ledger', error: typeof error?.code === 'string' && /^[0-9A-Z]{5}$/.test(error.code) ? error.code : 'read-failed' };
  } finally {
    if (client) { await client.query('ROLLBACK').catch(() => undefined); await client.end().catch(() => undefined); }
  }
}

/** Compare declared products with the actual native application registry. */
export function compareProductRegistry(runtimes, applications) {
  const byPath = new Map(applications.map(app => [app.path, app]));
  const entries = runtimes.map(runtime => {
    const app = byPath.get(runtime.app);
    const expectedId = ({ dev: 'orbit-dev', prod: 'orbit' })[runtime.id] ?? runtime.id;
    const matches = app && app.id === expectedId && app.webPort === runtime.webPort && app.apiPort === runtime.apiPort && app.webUrl === `http://127.0.0.1:${runtime.webPort}` && app.apiUrl === `http://127.0.0.1:${runtime.apiPort}/health`;
    return { runtime: runtime.id, application: app?.id ?? null, status: matches ? 'aligned' : app ? 'divergent' : 'missing', app: runtime.app, apiPort: runtime.apiPort, webPort: runtime.webPort };
  });
  const ports = applications.flatMap(app => [app.webPort, app.apiPort]);
  const duplicates = new Set(applications.map(app => app.path)).size !== applications.length || new Set(applications.map(app => app.id)).size !== applications.length || new Set(ports).size !== ports.length;
  return { status: duplicates || entries.some(entry => entry.status !== 'aligned') ? 'divergent' : 'aligned', entries, otherApplications: applications.filter(app => !runtimes.some(runtime => runtime.app === app.path)).map(app => app.id), duplicates };
}

export function assessRuntimeHealth(productRegistry, isolation, checks) {
  const aligned = checks.length > 0 && checks.every(item => {
    const live = item.livePluginState;
    return item.serviceHealth.status === 'available' && item.databaseState.migrations?.status === 'aligned' &&
      item.core.status === 'aligned' && live?.status === 'available' && !live.versionDifferences.length &&
      live.configurationComparison?.status === 'compared-visible-overrides' && !live.configurationComparison.differingOverrideIds.length &&
      live.lifecycleComparison?.status === 'aligned' && !live.lifecycle.versionDifferences.length;
  });
  if (productRegistry.status === 'aligned' && !productRegistry.otherApplications.length && isolation.status === 'distinct' && aligned)
    return 'aligned';
  const divergent = checks.some(item => {
    const live = item.livePluginState;
    return item.serviceHealth.api.status === 'unhealthy' || item.serviceHealth.web.status === 'unhealthy' ||
      item.databaseState.migrations?.status === 'divergent' || item.core.status === 'divergent' ||
      live?.versionDifferences?.length || live?.configurationComparison?.differingOverrideIds?.length ||
      live?.lifecycleComparison?.status === 'divergent' || live?.lifecycle?.versionDifferences?.length;
  });
  return productRegistry.status === 'divergent' || isolation.status === 'shared-database-detected' || divergent ? 'divergent' : 'not-verified';
}

export async function withRuntimeHealth(state, root, config) {
  const declared = new Map(config.runtimes.map(runtime => [runtime.id, runtime]));
  let productRegistry;
  try {
    const workspace = declared.get('prod');
    if (!workspace || !['workspace/app','products/workspace'].includes(workspace.app)) throw Error('invalid-workspace');
    const require = createRequire(safePath(root, workspace.app + '/package.json'));
    require('tsx/cjs');
    const { readRegistry } = require(safePath(root, runtimeModulePath('workspace-registry',workspace)));
    const catalog = readRegistry(root, safePath(root, workspace.app + '/apps/api/config/environment-catalog.json'));
    if (!Array.isArray(catalog.applications)) throw new Error('invalid-product-registry');
    productRegistry = compareProductRegistry(config.runtimes, catalog.applications);
  } catch { productRegistry = { status: 'unavailable', entries: [] }; }
  const runtimes = await Promise.all(state.runtimes.map(async item => {
    const runtime = declared.get(item.id);
    const [api, web, databaseState] = await Promise.all([
      httpProbe(runtime?.apiPort, '/health', true), httpProbe(runtime?.webPort, '/', false), databaseProbe(root, runtime),
    ]);
    const identity = item.observed.livePluginState?.identity;
    const core = identity?.status === 'verified'
      ? { status: identity.coreVersion === item.known?.coreVersion?.version && identity.pluginApiVersion === item.known?.coreVersion?.pluginApiVersion ? 'aligned' : 'divergent', source: item.known?.coreVersion ?? null, live: { version: identity.coreVersion, pluginApiVersion: identity.pluginApiVersion } }
      : { status: 'not-verified' };
    const serviceHealth = { status: api.status === 'available' && web.status === 'available' ? 'available' : 'degraded', api, web };
    return { ...item, observed: { ...item.observed, serviceHealth, databaseState, core } };
  }));
  const databaseIds = runtimes.map(item => item.observed.databaseState.databaseFingerprint).filter(Boolean);
  const isolation = { scope: runtimes.map(item=>item.id), status: databaseIds.length !== runtimes.length ? 'not-verified' : new Set(databaseIds).size === databaseIds.length ? 'distinct' : 'shared-database-detected', observedCount: databaseIds.length };
  const checks = runtimes.map(item => item.observed);
  return { ...state, runtimes, productRegistry, databaseIsolation: isolation, runtimeHealth: { status: assessRuntimeHealth(productRegistry, isolation, checks), scope: runtimes.map(item=>item.id), authority: 'local-http-authenticated-catalog-lifecycle-read-only-db' }, limitations: [...state.limitations.filter(item => item !== 'service-plugin-and-database-health-not-verified'), 'external-provider-and-functional-health-not-certified'] };
}
