import {productDirectory} from './stable-sources.mjs';
import { createRequire } from 'node:module';
import { lstatSync, readFileSync, realpathSync } from 'node:fs';
import { relative, resolve, sep } from 'node:path';
import { safePath } from './shared.mjs';

const knownErrorCode = value => typeof value === 'string' && /^[0-9A-Z]{5}$/.test(value) ? value : 'read-failed';
const validId = value => typeof value === 'string' && /^[a-z][a-z0-9._:-]{0,159}$/.test(value);
const ids = values => Array.isArray(values) ? [...new Set(values.filter(validId))].sort() : [];

function runtimeIdentity(expected, value) {
  if (value === undefined) return { status: 'missing' };
  if (value?.id !== expected || !/^\d+\.\d+\.\d+$/.test(value?.core?.version ?? '') || !Number.isSafeInteger(value?.core?.pluginApiVersion) || value.core.pluginApiVersion < 1) throw new Error('invalid-runtime-identity');
  return { status: 'verified', id: value.id, coreVersion: value.core.version, pluginApiVersion: value.core.pluginApiVersion };
}


export function runtimeEnvironmentPath(root, runtime) {
  const productRoot = safePath(root, productDirectory(runtime));
  const apiDir = safePath(root, `${runtime.app}/apps/api`);
  const apiEnv = resolve(apiDir, '.env');
  const localEnv = resolve(productRoot, '.env');
  const configRoot = resolve(root, '../..', '.config/orbit/environments');

  const environment = runtime.id === 'prod' ? 'orbit' : runtime.id === 'dev' ? 'orbit-dev' : runtime.id;
  // Stable native hosts can run directly from their private configuration.
  // Never infer another product's configuration from a checkout directory.
  const native = (runtime.id === 'prod' && runtime.app === 'products/workspace')
    || (runtime.id === 'dev' && runtime.app === 'products/forge');
  const env = lstatSync(apiEnv,{throwIfNoEntry:false}) ? apiEnv :
    native && !lstatSync(localEnv,{throwIfNoEntry:false}) ? resolve(configRoot,environment,'api.env') : localEnv;
  const realEnv = realpathSync(env);
  const insideProduct = realEnv.startsWith(`${productRoot}${sep}`);
  const insideConfig = typeof environment === 'string' && /^[a-z][a-z0-9-]*$/.test(environment)
    && realEnv === resolve(configRoot, environment, 'api.env');
  if (!insideProduct && !insideConfig) throw new Error('database-env-outside-approved-roots');
  return insideProduct ? safePath(root, relative(root, realEnv)) : realEnv;
}

export function runtimeEnvironment(root, runtime) {
  const appPackage = safePath(root, `${runtime.app}/package.json`);
  const dotenv = createRequire(appPackage)('dotenv');
  return dotenv.parse(readFileSync(runtimeEnvironmentPath(root,runtime)));
}

/** Database overrides are persisted configuration, not the effective in-memory registry. */
export function summarizePluginOverrides(runtime, knownIds, settings, installations, observedAt) {
  const known = new Set(knownIds);
  const normalize = (rows, field) => rows.map(row => ({ id: String(row.plugin_id), value: row[field] === true }))
    .sort((a, b) => a.id.localeCompare(b.id));
  const enabled = normalize(settings, 'enabled'), installed = normalize(installations, 'installed');
  return {
    status: 'available', runtime, observedAt, authority: 'database-overrides-only',
    settings: enabled, installations: installed,
    unknownSettings: enabled.filter(row => !known.has(row.id)).map(row => row.id),
    unknownInstallations: installed.filter(row => !known.has(row.id)).map(row => row.id),
    limitations: ['effective-plugin-registry-not-inspected', 'database-overrides-do-not-prove-provider-availability'],
  };
}

export async function readPluginOverrides(root, runtime, knownIds) {
  const observedAt = new Date().toISOString();
  let client;
  try {
    const appPackage = safePath(root, `${runtime.app}/package.json`);
    const require = createRequire(appPackage);
    const { Client } = require('pg');
    const url = runtimeEnvironment(root, runtime).DATABASE_URL;
    if (typeof url !== 'string' || !url) throw new Error('database-url-unavailable');
    client = new Client({ connectionString: url, connectionTimeoutMillis: 3_000, statement_timeout: 3_000,
      application_name: 'orbit-psr-read-only' });
    await client.connect();
    await client.query('BEGIN READ ONLY');
    const settings = (await client.query('SELECT plugin_id,enabled FROM plugin_settings ORDER BY plugin_id')).rows;
    const installations = (await client.query('SELECT plugin_id,installed FROM plugin_installations ORDER BY plugin_id')).rows;
    return summarizePluginOverrides(runtime.id, knownIds, settings, installations, observedAt);
  } catch (error) {
    return { status: 'unavailable', observedAt, authority: 'database-overrides-only',
      error: knownErrorCode(error?.code),
      limitations: ['effective-plugin-registry-not-inspected', 'database-overrides-not-observed'] };
  } finally {
    if (client) { await client.query('ROLLBACK').catch(() => undefined); await client.end().catch(() => undefined); }
  }
}

/** The authenticated route exposes the registry loaded by this API process. */
export function summarizeLivePluginCatalog(runtime, knownPlugins, catalog, observedAt) {
  if (!Array.isArray(catalog?.plugins) || catalog.plugins.length > 1_000) throw new Error('invalid-plugin-catalog');
  const known = new Map(knownPlugins.map(plugin => [plugin.id, plugin.version]));
  const seen = new Set();
  const plugins = catalog.plugins.map(plugin => {
    if (!plugin || typeof plugin.id !== 'string' || !/^[a-z][a-z0-9._-]{0,159}$/.test(plugin.id) || seen.has(plugin.id) ||
      typeof plugin.version !== 'string' || !/^\d+\.\d+\.\d+(?:[-+][\w.-]+)?$/.test(plugin.version) ||
      !['active', 'blocked', 'disabled'].includes(plugin.status) || typeof plugin.enabled !== 'boolean' ||
      typeof plugin.configuredEnabled !== 'boolean') throw new Error('invalid-plugin-catalog');
    seen.add(plugin.id);
    return { id: plugin.id, version: plugin.version, status: plugin.status,
      enabled: plugin.enabled, configuredEnabled: plugin.configuredEnabled, dependencies: ids(plugin.dependencies),
      capabilities: ids(Array.isArray(plugin.capabilities) ? plugin.capabilities.map(item => item?.id) : []),
      actions: ids(Array.isArray(plugin.actions) ? plugin.actions.map(item => item?.id) : []) };
  }).sort((a, b) => a.id.localeCompare(b.id));
  return {
    status: 'available', runtime, observedAt, authority: 'authenticated-api-catalog',
    identity: runtimeIdentity(runtime, catalog.runtime), visiblePluginCount: plugins.length, activePluginCount: plugins.filter(plugin => plugin.status === 'active').length,
    plugins, notInStaticCatalogIds: plugins.filter(plugin => !known.has(plugin.id)).map(plugin => plugin.id),
    versionDifferences: plugins.filter(plugin => known.has(plugin.id) && known.get(plugin.id) !== plugin.version)
      .map(plugin => ({ id: plugin.id, sourceVersion: known.get(plugin.id), liveVersion: plugin.version })),
    limitations: ['static-catalog-excludes-runtime-builtins', 'catalog-hides-configured-hidden-plugins', 'catalog-does-not-prove-provider-health'],
  };
}

export function comparePluginConfiguration(persisted, live, knownPlugins) {
  if (persisted?.status !== 'available' || live?.status !== 'available')
    return { status: 'not-compared', reason: 'source-unavailable' };
  const visible = new Map(live.plugins.map(plugin => [plugin.id, plugin]));
  const sourceKnown = new Set(knownPlugins.map(plugin => plugin.id));
  const visibleOverrides = persisted.settings.filter(row => visible.has(row.id));
  return {
    status: 'compared-visible-overrides',
    observedOverrideCount: visibleOverrides.length,
    matchingOverrideCount: visibleOverrides.filter(row => visible.get(row.id).configuredEnabled === row.value).length,
    differingOverrideIds: visibleOverrides.filter(row => visible.get(row.id).configuredEnabled !== row.value).map(row => row.id),
    sourceKnownNotVisibleIds: persisted.settings.filter(row => !visible.has(row.id) && sourceKnown.has(row.id)).map(row => row.id),
    absentFromSourceAndVisibleIds: persisted.settings.filter(row => !visible.has(row.id) && !sourceKnown.has(row.id)).map(row => row.id),
    limitations: ['separate-observation-times', 'hidden-plugins-not-compared', 'installation-state-not-exposed-by-catalog'],
  };
}

/** The lifecycle route includes eligible optional plugins that are not installed.
 * Keep it separate from the visible catalog and from persisted overrides. */
export function summarizePluginLifecycle(runtime, knownPlugins, catalog, observedAt) {
  if (!Array.isArray(catalog?.plugins) || catalog.plugins.length > 1_000) throw new Error('invalid-plugin-lifecycle');
  const seen = new Set(), known = new Map(knownPlugins.map(plugin => [plugin.id, plugin.version]));
  const plugins = catalog.plugins.map(plugin => {
    if (!plugin || !validId(plugin.id) || seen.has(plugin.id) ||
      !/^\d+\.\d+\.\d+(?:[-+][\w.-]+)?$/.test(plugin.version ?? '') ||
      ['installed', 'enabled', 'configuredEnabled'].some(field => typeof plugin[field] !== 'boolean') ||
      plugin.enabled && (!plugin.installed || !plugin.configuredEnabled)) throw new Error('invalid-plugin-lifecycle');
    seen.add(plugin.id);
    return { id: plugin.id, version: plugin.version, installed: plugin.installed, enabled: plugin.enabled,
      configuredEnabled: plugin.configuredEnabled, dependencies: ids(plugin.dependencies) };
  }).sort((a, b) => a.id.localeCompare(b.id));
  return { status: 'available', runtime, observedAt, authority: 'authenticated-api-lifecycle',
    eligibleCount: plugins.length, installedCount: plugins.filter(plugin => plugin.installed).length, plugins,
    sourceKnownNotEligibleIds: [...known.keys()].filter(id => !seen.has(id)).sort(),
    versionDifferences: plugins.filter(plugin => known.has(plugin.id) && known.get(plugin.id) !== plugin.version)
      .map(plugin => ({ id: plugin.id, sourceVersion: known.get(plugin.id), liveVersion: plugin.version })),
    limitations: ['policy-excluded-plugins-not-enumerated', 'lifecycle-does-not-prove-provider-health'] };
}

export function comparePluginLifecycle(persisted, live, lifecycle) {
  if (live?.status !== 'available' || lifecycle?.status !== 'available')
    return { status: 'not-compared', reason: 'source-unavailable' };
  const visible = new Map(live.plugins.map(plugin => [plugin.id, plugin]));
  const eligible = new Map(lifecycle.plugins.map(plugin => [plugin.id, plugin]));
  const catalogDifferences = lifecycle.plugins.filter(plugin => {
    const current = visible.get(plugin.id);
    return plugin.installed !== Boolean(current) || current && ['version', 'enabled', 'configuredEnabled'].some(field => current[field] !== plugin[field]);
  }).map(plugin => plugin.id);
  const missingCandidates = live.plugins.filter(plugin => !eligible.has(plugin.id)).map(plugin => plugin.id);
  const catalogStatus = catalogDifferences.length || missingCandidates.length ? 'divergent' : 'aligned';
  if (persisted?.status !== 'available' || !Array.isArray(persisted.installations)) return { status: catalogStatus === 'divergent' ? 'divergent' : 'not-compared', catalogStatus,
    catalogDifferences, missingCandidates, reason: 'persisted-installation-not-observed' };
  const installedOverrides = persisted.installations.filter(row => eligible.has(row.id));
  const installationDifferences = installedOverrides.filter(row => eligible.get(row.id).installed !== row.value).map(row => row.id);
  const excludedOverrides = persisted.installations.filter(row => !eligible.has(row.id));
  const excludedInstallRequests = excludedOverrides.filter(row => row.value).map(row => row.id);
  const status = catalogDifferences.length || missingCandidates.length || installationDifferences.length || excludedInstallRequests.length ? 'divergent' : 'aligned';
  return { status, catalogStatus, comparedInstallationOverrides: installedOverrides.length,
    catalogDifferences, missingCandidates, installationDifferences, excludedInstallRequests,
    excludedUninstalledOverrides: excludedOverrides.filter(row => !row.value).map(row => row.id),
    limitations: ['separate-observation-times', 'provider-health-not-verified'] };
}

export async function readLivePluginCatalog(root, runtime, knownPlugins) {
  const observedAt = new Date().toISOString();
  let response;
  try {
    const env = runtimeEnvironment(root, runtime);
    if (typeof env.ORBIT_BOOTSTRAP_ROOT_EMAIL !== 'string' || typeof env.ORBIT_BOOTSTRAP_ROOT_PASSWORD !== 'string' ||
      !Number.isInteger(runtime.apiPort) || runtime.apiPort < 1 || runtime.apiPort > 65535) throw new Error('runtime-auth-unavailable');
    const origin = `http://127.0.0.1:${runtime.apiPort}`;
    response = await fetch(`${origin}/auth/login`, { method: 'POST', redirect: 'error', signal: AbortSignal.timeout(8_000),
      headers: { 'content-type': 'application/json', 'cache-control': 'no-store' },
      body: JSON.stringify({ email: env.ORBIT_BOOTSTRAP_ROOT_EMAIL, password: env.ORBIT_BOOTSTRAP_ROOT_PASSWORD }) });
    if (!response.ok) return { status: 'unavailable', observedAt, authority: 'authenticated-api-catalog', error: `login-http-${response.status}` };
    const login = await response.json();
    if (login?.mfa_required === true) return { status: 'unavailable', observedAt, authority: 'authenticated-api-catalog', error: 'mfa-required' };
    if (typeof login?.token !== 'string' || !login.token) throw new Error('runtime-auth-unavailable');
    response = await fetch(`${origin}/plugins`, { redirect: 'error', signal: AbortSignal.timeout(8_000),
      headers: { authorization: `Bearer ${login.token}`, 'cache-control': 'no-store' } });
    if (!response.ok) return { status: 'unavailable', observedAt, authority: 'authenticated-api-catalog', error: `catalog-http-${response.status}` };
    const live = summarizeLivePluginCatalog(runtime.id, knownPlugins, await response.json(), observedAt);
    const lifecycleAt = new Date().toISOString();
    let lifecycle;
    try {
      response = await fetch(`${origin}/plugins/lifecycle`, { redirect: 'error', signal: AbortSignal.timeout(8_000),
        headers: { authorization: `Bearer ${login.token}`, 'cache-control': 'no-store' } });
      lifecycle = response.ok ? summarizePluginLifecycle(runtime.id, knownPlugins, await response.json(), lifecycleAt)
        : { status: 'unavailable', observedAt: lifecycleAt, authority: 'authenticated-api-lifecycle', error: `lifecycle-http-${response.status}` };
    } catch {
      lifecycle = { status: 'unavailable', observedAt: lifecycleAt, authority: 'authenticated-api-lifecycle', error: 'read-failed' };
    }
    return { ...live, lifecycle };
  } catch {
    return { status: 'unavailable', observedAt, authority: 'authenticated-api-catalog', error: 'read-failed' };
  } finally {
    await response?.body?.cancel().catch(() => undefined);
  }
}

export async function withLivePluginCatalog(state, root, config) {
  const declared = new Map(config.runtimes.map(runtime => [runtime.id, runtime]));
  const runtimes = await Promise.all(state.runtimes.map(async item => {
    const runtime = declared.get(item.id);
    const observed = runtime
      ? await readLivePluginCatalog(root, runtime, item.known?.plugins || [])
      : { status: 'unavailable', observedAt: new Date().toISOString(), authority: 'authenticated-api-catalog', error: 'runtime-unavailable' };
    const livePluginState = { ...observed,
      ...(item.observed.persistedPluginConfiguration ? { configurationComparison: comparePluginConfiguration(item.observed.persistedPluginConfiguration, observed, item.known?.plugins || []) } : {}),
      lifecycleComparison: comparePluginLifecycle(item.observed.persistedPluginConfiguration, observed, observed.lifecycle) };
    return { ...item, observed: { ...item.observed, livePluginState } };
  }));
  return { ...state, runtimes,
    limitations: [...state.limitations.filter(item => item !== 'effective-plugin-registry-not-inspected-by-db-overrides'),
      'live-plugin-catalog-visible-only', 'lifecycle-observes-eligible-plugins-only', 'provider-health-not-verified'] };
}

export async function withPersistedPluginOverrides(state, root, config) {
  const declared = new Map(config.runtimes.map(runtime => [runtime.id, runtime]));
  const runtimes = [];
  for (const item of state.runtimes) {
    const runtime = declared.get(item.id);
    const knownIds = item.known?.plugins?.map(plugin => plugin.id) || [];
    const persistedPluginConfiguration = runtime
      ? await readPluginOverrides(root, runtime, knownIds)
      : { status: 'unavailable', observedAt: new Date().toISOString(), authority: 'database-overrides-only', error: 'runtime-unavailable' };
    runtimes.push({ ...item, observed: { ...item.observed, persistedPluginConfiguration } });
  }
  return { ...state, runtimes,
    limitations: [...state.limitations, 'effective-plugin-registry-not-inspected-by-db-overrides'] };
}
