import { normalizeSourceReadObservation } from './observability.mjs';
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { createRequire } from 'node:module';
import { existsSync, lstatSync, readdirSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { inspectShared, safePath } from './shared.mjs';
import { buildCatalog, runtimeImports } from './catalog.mjs';
import { psrObservation, observeArchitecture } from './architecture-observation.mjs';
import { classifyRuntimeOwnership } from './architecture/runtime-ownership.mjs';

const ranks = { PASS: 0, WARN: 1, NOT_VERIFIED: 2, BLOCK: 3 };
export const aggregate = findings => findings.reduce((status, item) => ranks[item.status] > ranks[status] ? item.status : status, 'PASS');

function inspectUnmappedSourceDifferences(root, runtimes, sharedPackages) {
  const sharedTargets = new Set(sharedPackages.flatMap(pkg => (pkg.files || []).map(file => file.target)));
  const filesByRuntime = new Map();
  const sourceRoots = ['apps/api/src', 'apps/api/sql/migrations', 'apps/web'];
  const sourceFile = /\.(?:ts|tsx|js|mjs|cjs|sql|css)$/i;
  for (const runtime of runtimes) {
    const files = new Map();
    const visit = (absolute, relativePath) => {
      for (const entry of readdirSync(absolute, { withFileTypes: true })) {
        if (entry.isSymbolicLink() || ['node_modules', '.next', 'dist', 'coverage', '.turbo'].includes(entry.name) || entry.name.startsWith('.next-')) continue;
        const childPath = `${relativePath}/${entry.name}`;
        const child = `${absolute}/${entry.name}`;
        const stat = lstatSync(child);
        if (stat.isDirectory()) visit(child, childPath);
        else if (stat.isFile() && entry.name !== 'next-env.d.ts' && sourceFile.test(entry.name) && !sharedTargets.has(childPath)) {
          const hash = createHash('sha256').update(readFileSync(child)).digest('hex');
          files.set(childPath, hash);
        }
      }
    };
    for (const sourceRoot of sourceRoots) {
      const relativeRoot = `${runtime.app}/${sourceRoot}`;
      const absoluteRoot = safePath(root, relativeRoot);
      if (existsSync(absoluteRoot) && lstatSync(absoluteRoot).isDirectory()) visit(absoluteRoot, sourceRoot);
    }
    filesByRuntime.set(runtime.id, files);
  }
  const copiesByPath = new Map();
  for (const [runtime, files] of filesByRuntime) for (const [path, sha256] of files) {
    const copies = copiesByPath.get(path) || [];
    copies.push({ runtime, sha256 });
    copiesByPath.set(path, copies);
  }
  return [...copiesByPath]
    .filter(([, copies]) => copies.length > 1 && new Set(copies.map(copy => copy.sha256)).size > 1)
    .map(([path, copies]) => ({ path, copies }))
    .sort((left, right) => left.path.localeCompare(right.path));
}

/** No cache, application import, external process except read-only Git, or mutation. */
export function preflight({ root, config }, runtimeId) {
  const findings = [], projections = [], imports = [], runtimes = [];
  const add = (status, code, detail = {}) => findings.push({ status, code, ...detail });
  const selected = config.runtimes.filter(item => !runtimeId || item.id === runtimeId);
  if (!selected.length) throw new Error(`Unknown runtime: ${runtimeId}`);
  // Validate paths before any scanner reads them. Do not accept runtime symlinks.
  for (const runtime of selected) safePath(root, `${runtime.app}/apps/api/src`);
  let git;
  try {
    const readGit = args => execFileSync('git', args, { cwd: root, encoding: 'utf8', maxBuffer: 16 * 1024 * 1024, env: { ...Object.fromEntries(Object.entries(process.env).filter(([key]) => !key.startsWith('GIT_'))), GIT_OPTIONAL_LOCKS: '0', GIT_CONFIG_NOSYSTEM: '1', GIT_CONFIG_GLOBAL: '/dev/null' } });
    const changes = readGit(['status', '--porcelain=v1', '-z', '--untracked-files=all']).split('\0').filter(Boolean);
    git = { head: readGit(['rev-parse', 'HEAD']).trim(), branch: readGit(['branch', '--show-current']).trim(), changes };
    add(changes.length ? 'WARN' : 'PASS', 'working-tree', { changes, message: 'Local changes are preserved; no update is authorized by preflight.' });
  } catch { add('NOT_VERIFIED', 'git-unavailable'); }
  for (const runtime of selected) {
    try {
      const state = inspectShared({ root, config }, runtime.id);
      for (const item of state.diagnostics) add('BLOCK', item.code, item);
      for (const file of state.projectionStates) {
        const status = file.actual === file.canonical ? 'PASS' : 'BLOCK';
        const classification = status === 'PASS' ? 'synchronized' : file.actual === file.locked && file.locked !== null ? 'stale-projection' : 'independent-change-unclassified';
        projections.push({ ...file, status, classification, automaticUpdate: false });
        if (status !== 'PASS') add(status, file.actual === null ? 'missing-projection' : classification, { runtime: runtime.id, path: file.path, message: 'Declared canonical ownership conflicts with runtime. BLOCK prevents overwriting, not a claim that product behavior is wrong.' });
      }
      for (const lock of state.locks) add('BLOCK', 'stale-lock', { runtime: runtime.id, path: lock.path });
      if (!state.diagnostics.length && !state.projections.length && !state.locks.length) add('PASS', 'shared-integrity', { runtime: runtime.id });
    } catch (error) { add('BLOCK', 'shared-inspection-failed', { runtime: runtime.id, message: error.message }); }
  }
  let catalog;
  try {
    catalog = buildCatalog(root, { ...config, runtimes: selected }, undefined, { cache: false });
    for (const item of catalog.diagnostics) {
      // Different product contracts require review, not automatic normalization.
      const status = item.code === 'divergent-plugin-contract' ? 'WARN' : /unresolved|unavailable/.test(item.code) ? 'NOT_VERIFIED' : item.severity === 'error' ? 'BLOCK' : 'WARN';
      add(status, item.code, item);
    }
    for (const runtime of catalog.runtimes) {
      runtimes.push({ id: runtime.id, coreVersion: runtime.coreVersion, plugins: runtime.plugins, externalContracts: runtime.externalContracts });
      if (!runtime.diagnostics.length) add('PASS', 'declared-plugin-contracts', { runtime: runtime.id });
      let ajv;
      try {
        const require = createRequire(resolve(root, selected.find(item => item.id === runtime.id).app, 'package.json'));
        const Ajv = require('ajv');
        ajv = new Ajv({ allErrors: true });
        // Keep schema preflight aligned with the canonical Core record validator.
        ajv.addFormat('textarea', { type: 'string', validate: () => true });
      }
      catch { add('NOT_VERIFIED', 'schema-validator-unavailable', { runtime: runtime.id }); }
      for (const plugin of runtime.plugins) if (plugin.unresolvedContracts.length) add('NOT_VERIFIED', 'unresolved-contract-fields', { runtime: runtime.id, plugin: plugin.id, fields: plugin.unresolvedContracts });
      if (ajv) for (const plugin of runtime.plugins) {
        if (plugin.unresolvedContracts.length) continue;
        const known = new Set(plugin.capabilities.map(item => item.id));
        for (const action of plugin.actions) {
          for (const capability of action.requiredCapabilities || []) if (!known.has(capability)) add('BLOCK', 'missing-action-capability', { runtime: runtime.id, plugin: plugin.id, action: action.id, capability });
          for (const field of ['inputSchema', 'outputSchema']) {
            if (action[field] === undefined && field === 'outputSchema') continue;
            if (action[field] === undefined) { add('NOT_VERIFIED', 'unresolved-action-schema', { runtime: runtime.id, plugin: plugin.id, action: action.id, field }); continue; }
            try { ajv.compile(action[field]); } catch (error) { add('BLOCK', 'invalid-action-schema', { runtime: runtime.id, plugin: plugin.id, action: action.id, field, message: error.message }); }
          }
        }
      }
      if (ajv) for (const plugin of runtime.plugins.filter(item => !item.unresolvedContracts.length)) for (const [kind, definition] of Object.entries(plugin.contributions.recordKinds || {})) {
        if (definition.schema === undefined) { add('NOT_VERIFIED', 'unresolved-record-schema', { runtime: runtime.id, plugin: plugin.id, kind }); continue; }
        try { ajv.compile(definition.schema); } catch (error) { add('BLOCK', 'invalid-record-schema', { runtime: runtime.id, plugin: plugin.id, kind, message: error.message }); }
      }
      const entry = selected.find(item => item.id === runtime.id);
      const edges = runtimeImports(root, entry);
      // Imports are compile dependencies; do not equate them to declared runtime dependencies.
      const aiPrefix = `${entry.app}/apps/api/src/plugins/ai/`;
      const direct = edges.filter(edge => edge.to.startsWith(aiPrefix) && !edge.from.startsWith(aiPrefix));
      imports.push(...direct.map(edge => ({ runtime: runtime.id, kind: 'direct-ai-import', ...edge })));
      if (direct.length) add('WARN', 'direct-ai-imports', { runtime: runtime.id, count: direct.length, message: 'Compilation edges, not proof of missing declarative dependency or authorization failure.' });
      add('NOT_VERIFIED', 'live-plugin-state', { runtime: runtime.id, message: 'Database enablement, installation, Nest bootstrap and provider availability are not inspected.' });
    }
  } catch (error) { add('NOT_VERIFIED', 'catalog-inspection-failed', { message: error.message }); }
  let unmappedSourceDifferences = [];
  try {
    // Ownership is cross-runtime metadata even when other checks target one runtime.
    unmappedSourceDifferences = inspectUnmappedSourceDifferences(root, config.runtimes, config.sharedPackages);
    unmappedSourceDifferences = classifyRuntimeOwnership(root, config, unmappedSourceDifferences);
    const pending = unmappedSourceDifferences.filter(entry => entry.ownership.status !== 'reviewed');
    const reviewed = unmappedSourceDifferences.filter(entry => entry.ownership.status === 'reviewed');
    add(pending.length ? 'NOT_VERIFIED' : 'PASS', 'runtime-owned-product-differences', {
      count: pending.length,
      paths: pending,
      message: `${pending.length} runtime-owned paths have unresolved ownership. Review these differences before integrating affected changes.`,
    });
    if (reviewed.length) add('PASS', 'runtime-owned-reviewed', { count: reviewed.length, paths: reviewed,
      message: `${reviewed.length} divergent paths match recorded ownership reviews for their current hashes. Normal compatibility and integration checks still apply.` });
  } catch (error) {
    add('NOT_VERIFIED', 'runtime-owned-product-differences', { message: `Could not inventory unmapped source ownership: ${error.message}` });
  }
  const requiredChecks = [
    { command: 'node --test tools/orbit/preflight.test.mjs tools/orbit/catalog.test.mjs tools/orbit/shared.test.mjs', safety: 'isolated filesystem fixtures' },
    { command: 'node scripts/verify-plugin-compatibility.mjs', safety: 'static read-only checker; existing failures are preserved' },
    { command: 'node --test tools/orbit/registry-foundation.test.mjs', safety: 'synthetic PluginRegistry; no application bootstrap or database' },
  ];
  const status = aggregate(findings);
  return { schemaVersion: 1, operation: 'preflight', readOnly: true, written: false, ok: status !== 'BLOCK' && status !== 'NOT_VERIFIED', status, target: runtimeId || 'all', git, summary: Object.fromEntries(Object.keys(ranks).map(status => [status, findings.filter(item => item.status === status).length])), findings, projections, runtimes, imports, unmappedSourceDifferences, requiredChecks, promotionReady: false };
}

export function formatText(result) {
  const findings = result.findings.flatMap(item => {
    const lines = [`${item.status} ${item.code}${item.runtime ? ` [${item.runtime}]` : ''}${item.path ? ` ${item.path}` : ''}${item.message ? `: ${item.message}` : ''}`];
    if (item.code === 'runtime-owned-product-differences' && item.paths?.length) {
      lines.push(...item.paths.slice(0, 20).map(entry => `  ${entry.path} [${entry.copies.map(copy => copy.runtime).join(', ')}]`));
      if (item.paths.length > 20) lines.push(`  … ${item.paths.length - 20} more paths in JSON output`);
    }
    return lines;
  });
  return [`Orbit preflight: ${result.status} (target=${result.target}, readOnly=true)`, ...findings, 'Checks recommended (not executed):', ...result.requiredChecks.map(item => `  ${item.command}`)].join('\n');
}
/** Compact known-state receipt for automation; no desired or live state is inferred. */
export function summarizePreflight(result, config) {
  const issues = new Map();
  for (const finding of result.findings) if (finding.status !== 'PASS') {
    const key = `${finding.status}:${finding.code}`;
    issues.set(key, (issues.get(key) || 0) + 1);
  }
  return {
    schemaVersion: 1, operation: 'preflight-summary', readOnly: true, written: false,
    status: result.status, ok: result.ok, promotionReady: false, target: result.target,
    git: result.git ? { head: result.git.head, branch: result.git.branch, changeCount: result.git.changes.length } : null,
    sharedPackages: config.sharedPackages.map(({ id, version }) => ({ id, version })),
    runtimes: result.runtimes.map(({ id, coreVersion, plugins }) => ({ id, coreVersion, declaredPluginCount: plugins.length })),
    findingTotals: result.summary,
    issueCodes: [...issues].map(([key, count]) => { const [status, code] = key.split(':'); return { status, code, count }; }).sort((a, b) => a.status.localeCompare(b.status) || a.code.localeCompare(b.code)),
    unmappedSourceDifferenceCount: result.unmappedSourceDifferences.length,
    runtimeOwnership: { reviewed: result.unmappedSourceDifferences.filter(entry => entry.ownership?.status === 'reviewed').length,
      pending: result.unmappedSourceDifferences.filter(entry => entry.ownership?.status !== 'reviewed').length },
    limitations: ['static-source-state-only', 'live-plugin-state-not-verified', 'desired-state-not-compared'],
  };
}
/** Source-backed PSR receipt. Declared configuration is never called observed runtime health. */
export function projectState(result, config, root) {
  const declaredById = new Map(config.runtimes.map(runtime => [runtime.id, runtime]));
  const knownById = new Map(result.runtimes.map(runtime => [runtime.id, runtime]));
  const changedPaths = new Set((result.git?.changes || []).filter(entry => entry.length > 3 && entry[2] === ' ').map(entry => entry.slice(3)));
  return {
    schemaVersion: 1, operation: 'project-state', scope: 'source-known', readOnly: true, written: false,
    git: result.git ? { head: result.git.head, branch: result.git.branch, workingTreeChangeCount: result.git.changes.length } : null,
    status: result.status, ok: result.ok, promotionReady: false,
    declaredSharedPackages: config.sharedPackages.map(pkg => ({ id: pkg.id, version: pkg.version })),
    runtimes: [...declaredById.values()].filter(runtime => result.target === 'all' || result.target === runtime.id).map(runtime => {
      const known = knownById.get(runtime.id);
      const changedPlugins = new Set((known?.plugins || []).filter(plugin => changedPaths.has(plugin.path)).map(plugin => plugin.id));
      const reverseDependencies = new Map();
      for (const plugin of known?.plugins || []) for (const dependency of plugin.dependencies || []) {
        const dependents = reverseDependencies.get(dependency) || new Set();
        dependents.add(plugin.id);
        reverseDependencies.set(dependency, dependents);
      }
      const impactedPlugins = new Set(changedPlugins), pending = [...changedPlugins];
      while (pending.length) for (const dependent of reverseDependencies.get(pending.shift()) || []) if (!impactedPlugins.has(dependent)) { impactedPlugins.add(dependent); pending.push(dependent); }
      const projections = result.projections.filter(item => item.runtime === runtime.id).map(item => ({
        path: item.path, package: item.package ?? null, source: item.source ?? null, status: item.status, classification: item.classification,
        canonicalHash: item.canonical ?? null, actualHash: item.actual ?? null, lockedHash: item.locked ?? null,
      }));
      return {
        id: runtime.id, app: runtime.app,
        declared: { webPort: runtime.webPort ?? null, apiPort: runtime.apiPort ?? null, product: runtime.product ?? null, aiCodeDevelopment: runtime.aiCodeDevelopment ?? null },
        known: known ? {
          coreVersion: known.coreVersion,
          sharedPackageVersions: config.sharedPackages.filter(pkg=>pkg.files.some(file=>!file.runtimes||file.runtimes.includes(runtime.id))).map(pkg=>({id:pkg.id,version:pkg.version,authority:'declared-and-projection-checked'})),
          externalContractHashes: (known.externalContracts || []).map(contract=>createHash('sha256').update(JSON.stringify(contract)).digest('hex')),
          plugins: known.plugins.map(plugin => {
            let sourceSha256 = null;
            try { sourceSha256 = createHash('sha256').update(readFileSync(safePath(root, plugin.path))).digest('hex'); } catch { /* Missing source remains explicit in the receipt. */ }
            const contract = { coreCompatibility: plugin.coreCompatibility ?? null, dependencies: plugin.dependencies, capabilities: plugin.capabilities, actions: plugin.actions, events: plugin.events, contributions: plugin.contributions };
            const contractSha256 = createHash('sha256').update(JSON.stringify(contract)).digest('hex');
            return { id: plugin.id, version: plugin.version, registeredInSource: plugin.registered === true, dependencies: plugin.dependencies, parentPlugin: plugin.parentPlugin ?? null, capabilities: plugin.capabilities.map(capability => capability.id), actions: (plugin.actions || []).map(action=>action.id).filter(Boolean), contractSha256, unresolvedContracts: plugin.unresolvedContracts || [], source: plugin.path, sourceLine: plugin.line ?? null, sourceSha256, sourceChangedInWorkingTree: changedPaths.has(plugin.path) };
          }),
        } : null,
        pluginDependencyImpact: { changedPlugins: [...changedPlugins].sort(), affectedPlugins: [...impactedPlugins].filter(id => !changedPlugins.has(id)).sort(), authority: 'source-git-status-and-declared-plugin-dependencies' },
        projectionSummary: { total: projections.length, passed: projections.filter(item => item.status === 'PASS').length, divergent: projections.filter(item => item.status !== 'PASS').length, digest: createHash('sha256').update(JSON.stringify(projections)).digest('hex') },
        projections: projections.filter(item => item.status !== 'PASS'),
        findings: result.findings.filter(item => item.runtime === runtime.id && item.status !== 'PASS').map(item => ({ status: item.status, code: item.code, path: item.path ?? null, plugin: item.plugin ?? null })),
        observed: { serviceHealth: 'not-inspected', livePluginState: 'not-inspected', databaseState: 'not-inspected' },
      };
    }),
    globalFindings: result.findings.filter(item => !item.runtime && item.status !== 'PASS').map(item => ({ status: item.status, code: item.code, count: item.count ?? null })),
    runtimeOwnership: { reviewed: result.unmappedSourceDifferences.filter(entry => entry.ownership?.status === 'reviewed').map(entry => ({path:entry.path,basis:entry.ownership.basis})),
      pending: result.unmappedSourceDifferences.filter(entry => entry.ownership?.status !== 'reviewed').map(entry => entry.path) },
    limitations: ['source-state-only', 'working-tree-can-change-after-inspection', 'desired-state-not-compared', 'operational-state-not-inspected'],
  };
}

const telemetrySources = { dev: 'forge', prod: 'workspaceNative', rumo: 'rumoNative', 'gastro-oceanica': 'gastroNative' };
/** Adds a time-bounded OAM observation without upgrading static or unobserved PSR claims. */
export function withObservabilityReceipt(state, receipt) {
  if (receipt?.operation !== 'observability-verify') throw new Error('A sanitized OAM verification receipt is required.');
  const safeStatus = value => ['available', 'unavailable'].includes(value) ? value : 'missing';
  const observedAt = typeof receipt.verifiedAt === 'string' && !Number.isNaN(Date.parse(receipt.verifiedAt)) ? receipt.verifiedAt : null;
  return {
    ...state,
    runtimes: state.runtimes.map(runtime => {
      const source = telemetrySources[runtime.id] || null;
      const product=runtime.id==='dev'?'forge':runtime.id==='prod'?'workspace':runtime.id;
      const sourceRead=normalizeSourceReadObservation(receipt.sourceReadObservations?.[product]);
      return { ...runtime, observed: {
        ...runtime.observed,
        telemetry: { source, status: source ? safeStatus(receipt.sourceStatus?.[source]) : 'missing',
          metricStatus: source ? safeStatus(receipt.metricSourceStatus?.[source]) : 'missing', observedAt,
          ...(sourceRead?{sourceRead}:{}) },
      } };
    }),
    observabilityProbe: { ok: receipt.ok === true, status: ['available', 'partial', 'unavailable'].includes(receipt.status) ? receipt.status : 'unavailable',
      observedAt, hours: [1, 24, 168, 720].includes(receipt.hours) ? receipt.hours : null,
      error: typeof receipt.error === 'string' && /^gateway-(?:unreachable|http-\d{3})$|^invalid-json$/.test(receipt.error) ? receipt.error : null },
    limitations: [...state.limitations.filter(item => item !== 'operational-state-not-inspected'), 'operational-state-partially-observed-by-oam', 'service-plugin-and-database-health-not-verified'],
  };
}

/** A local operational verification can discharge the static placeholder that
 * requested it. Preserve the original source verdict and leave external
 * provider certification and release authorization to their own checks. */
export function withOperationalVerdict(state) {
  if (!state.runtimeHealth) return state;
  const verified = state.runtimeHealth.status === 'aligned';
  const runtimes = state.runtimes.map(runtime => ({ ...runtime,
    findings: verified ? runtime.findings.filter(finding => finding.code !== 'live-plugin-state') : runtime.findings }));
  const globalFindings = [...state.globalFindings];
  if (!verified) globalFindings.push({ status: state.runtimeHealth.status === 'divergent' ? 'BLOCK' : 'NOT_VERIFIED', code: 'local-runtime-health', count: null });
  if (state.planningMap && state.planningMap.status !== 'aligned') globalFindings.push({status:state.planningMap.status==='divergent'?'BLOCK':state.planningMap.status==='stale'?'WARN':'NOT_VERIFIED',code:'planning-project-map',count:state.planningMap.activeChanges??null});
  if (state.observabilityProbe && state.observabilityProbe.ok !== true)
    globalFindings.push({ status: 'NOT_VERIFIED', code: 'requested-observability-unavailable', count: null });
  const status = aggregate([...globalFindings, ...runtimes.flatMap(runtime => runtime.findings)]);
  return { ...state, sourceStatus: state.status, sourceOk: state.ok, status, ok: ['PASS','WARN'].includes(status),
    scope: 'source-and-local-observations', runtimes, globalFindings,
    limitations: state.limitations.filter(item => !['source-state-only','operational-state-not-inspected'].includes(item)) };
}
export async function execute(command, args, context) {
  const started=Date.now();
  let runtime, summary = false, state = false, observe = false, record = false, pluginConfig = false, livePlugins = false, liveHealth = false, actorBootstrap = false, actorEmail;
  for (let i = 0; i < args.length; i++) {
    const key = args[i];
    if (key === '--summary') { summary = true; continue; }
    if (key === '--state') { state = true; continue; }
    if (key === '--observe') { observe = true; continue; }
    if (key === '--record') { record = true; continue; }
    if (key === '--plugin-config') { pluginConfig = true; continue; }
    if (key === '--live-plugins') { livePlugins = true; continue; }
    if (key === '--live-health') { liveHealth = true; continue; }
    if (key === '--actor-bootstrap') { actorBootstrap = true; continue; }
    const value = args[++i];
    if (!value || value.startsWith('--')) throw new Error(`${key} requires a value`);
    if (key === '--runtime') runtime = value;
    else if (key === '--actor-email') actorEmail = value;
    else if (key === '--format' && ['json', 'text'].includes(value)) { /* CLI renders without changing the result schema. */ }
    else throw new Error(`Unknown preflight argument: ${key} ${value}`);
  }
  if (record&&!observe) throw new Error('Use --state --observe --record com um ator autorizado.');
  if (summary && state) throw new Error('Choose either --summary or --state.');
  if (pluginConfig && !state) throw new Error('Use --plugin-config with --state.');
  if (livePlugins && !state) throw new Error('Use --live-plugins with --state.');
  if (liveHealth && !state) throw new Error('Use --live-health with --state.');
  if (observe && (!state || actorBootstrap === Boolean(actorEmail)) || !observe && (actorBootstrap || actorEmail))
    throw new Error('Use --state --observe with exactly one of --actor-bootstrap or --actor-email.');
  const result = preflight(context, runtime);
  if (state) {
    let receipt = projectState(result, context.config, context.root);
    if (observe) {
      const { execute: verifyObservability } = await import('./observability.mjs');
      receipt = withObservabilityReceipt(receipt, await verifyObservability('observability', ['verify', actorBootstrap ? '--actor-bootstrap' : '--actor-email', ...(actorBootstrap ? [] : [actorEmail])], context));
    }
    if (pluginConfig || liveHealth) {
      const { withPersistedPluginOverrides } = await import('./plugin-state.mjs');
      receipt = await withPersistedPluginOverrides(receipt, context.root, context.config);
    }
    if (livePlugins || liveHealth) {
      const { withLivePluginCatalog } = await import('./plugin-state.mjs');
      receipt = await withLivePluginCatalog(receipt, context.root, context.config);
    }
    if (liveHealth) {
      const { withRuntimeHealth } = await import('./runtime-health.mjs');
      receipt = await withRuntimeHealth(receipt, context.root, context.config);
      if(receipt.runtimes.some(item=>['dev','prod'].includes(item.id))&&['dev','prod'].every(id=>context.config.runtimes.some(item=>item.id===id))){
        try{const {execute:inspectPlanningMap,summarizePlanningMap}=await import('./planning-map.mjs');receipt.planningMap=summarizePlanningMap(await inspectPlanningMap('planning-map',[],context));}
        catch{receipt.planningMap={status:'unavailable',authority:'local-database-and-explicit-config'};}
      }
      receipt = withOperationalVerdict(receipt);
    }
    if(record)receipt.telemetry=await observeArchitecture(context,psrObservation(receipt),{actorBootstrap,actorEmail},Date.now()-started);
    return receipt;
  }
  return summary ? summarizePreflight(result, context.config) : result;
}
