import {productDirectory} from './stable-sources.mjs';
import { createHash, randomUUID } from 'node:crypto';
import { chmodSync, existsSync, lstatSync, readFileSync, readdirSync, renameSync, statSync, unlinkSync, writeFileSync } from 'node:fs';
import { relative, resolve, sep } from 'node:path';
import { isReusableFile } from './generate.mjs';

const ignoredDirectories = new Set(['node_modules', '.next', '.next-dev', '.next-native-dev', '.next-native-build', 'dist', 'coverage', '.git', 'data', 'backup', 'backups', 'sessions', 'validations', 'secrets', 'credentials', 'cache']);
const hash = value => createHash('sha256').update(value).digest('hex');

export function classifyReconciliationFile({ baselineHash = null, targetHash = null, sourceHash = null, transformed = false, productManaged = false, migration = false }) {
  if (transformed) return 'generated-transformation';
  if (migration) return targetHash && sourceHash && targetHash === sourceHash ? 'aligned' : 'migration-review';
  if (productManaged) return 'product-managed';
  if (targetHash && sourceHash && targetHash === sourceHash) return 'aligned';
  if (!sourceHash) return targetHash ? 'target-only' : 'removed-upstream';
  if (!targetHash) return baselineHash ? 'target-deleted' : 'source-only';
  if (baselineHash && targetHash === baselineHash) return 'upstream-change';
  if (baselineHash && sourceHash === baselineHash) return 'target-change';
  return 'conflict';
}

function isProductManagedPath(path) {
  return path === '.env.example' || path === '.orbit/runtime.json' || path === '.orbit/orbit.yaml' || path === 'orbit.shared-lock.json'
    // Each runtime checks its own active-run tables before replacing its API process.
    || path === 'apps/api/dev-watch.mjs'
    || path === 'package.json' || path === 'package-lock.json' || /(?:^|\/)package(?:-lock)?\.json$/.test(path)
    || /(?:^|\/)next-env\.d\.ts$/.test(path);
}

function isMigrationPath(path) {
  return /^apps\/api\/sql\/migrations\/.+\.sql$/.test(path) || path === 'apps/api/sql/schema.sql';
}

function safePath(root, relativePath) {
  if (typeof relativePath !== 'string' || !relativePath || relativePath.includes('\\') || relativePath.split('/').some(part => !part || part === '.' || part === '..')) {
    throw new Error(`Invalid reconciliation path: ${relativePath}`);
  }
  const base = resolve(root), full = resolve(base, relativePath);
  if (full === base || !full.startsWith(base + sep)) throw new Error(`Path escapes root: ${relativePath}`);
  let part = base;
  for (const segment of relative(base, full).split(sep)) {
    part = resolve(part, segment);
    if (existsSync(part) && lstatSync(part).isSymbolicLink()) throw new Error(`Symlink in reconciliation path: ${relativePath}`);
  }
  return full;
}

function scanFiles(root, directory, prefix = '') {
  const files = new Set();
  if (!existsSync(directory)) return files;
  for (const entry of readdirSync(directory, { withFileTypes: true })) {
    if (entry.isSymbolicLink()) continue;
    const rel = prefix ? `${prefix}/${entry.name}` : entry.name;
    if (entry.isDirectory()) {
      if (!ignoredDirectories.has(entry.name)) for (const file of scanFiles(root, resolve(directory, entry.name), rel)) files.add(file);
    } else if (entry.isFile() && isReusableFile(rel)
      && (!/^\.env(?:\..*)?$/.test(entry.name) || entry.name === '.env.example')
      && !/^\.orbit-(?:deploy|dev|restart|manager)/.test(entry.name)) files.add(rel);
  }
  return files;
}

function fileHash(root, path) {
  const absolute = safePath(root, path);
  return existsSync(absolute) && lstatSync(absolute).isFile() ? hash(readFileSync(absolute)) : null;
}

function reconciledBaseline(manifest, root) {
  const baseline = new Map(manifest.files.filter(item => item.path.startsWith('app/')).map(item => [item.path.slice(4), item.sha256]));
  for (const reconciliation of manifest.reconciliations || []) {
    if (reconciliation.schemaVersion !== 1 || !Array.isArray(reconciliation.files))
      throw new Error('Unsupported product reconciliation history.');
    for (const item of reconciliation.files) {
      if (typeof item.path !== 'string' || !/^[a-f0-9]{64}$/.test(item.sourceSha256 || ''))
        throw new Error('Invalid product reconciliation entry.');
      safePath(root, item.path);
      baseline.set(item.path, item.sourceSha256);
    }
  }
  return baseline;
}

function atomicWrite(path, contents, mode = 0o600) {
  const temporary = `${path}.orbit-reconcile-${process.pid}-${randomUUID()}`;
  try {
    writeFileSync(temporary, contents, { flag: 'wx', mode: 0o600 });
    chmodSync(temporary, mode);
    renameSync(temporary, path);
  } finally {
    if (existsSync(temporary)) unlinkSync(temporary);
  }
}

function pushSample(samples, status, path) {
  if (!samples[status]) samples[status] = [];
  if (samples[status].length < 30) samples[status].push(path);
}

export function auditProductReconciliation({ root, runtime, baseRuntime, integrationRuntime }) {
  if (!runtime || !baseRuntime || runtime.id === baseRuntime.id) throw new Error('A target runtime and a distinct base runtime are required.');
  const productRoot = safePath(root, productDirectory(runtime));
  const profilePath = resolve(productRoot, 'product.profile.json');
  const manifestPath = resolve(productRoot, 'generation.manifest.json');
  if (!existsSync(profilePath) || !existsSync(manifestPath)) throw new Error(`Generated product profile and lineage manifest are required for ${runtime.id}.`);
  const profile = JSON.parse(readFileSync(profilePath, 'utf8'));
  const manifest = JSON.parse(readFileSync(manifestPath, 'utf8'));
  if (profile.id !== runtime.id || profile.app !== runtime.app) throw new Error(`Product profile does not match configured runtime ${runtime.id}.`);
  if (manifest.generator !== 'orbit.generate.product' || !Array.isArray(manifest.files)) throw new Error(`Unsupported lineage manifest for ${runtime.id}.`);

  const baseline = reconciledBaseline(manifest, root);
  const transformed = new Set((manifest.transformations || []).map(item => item.path.startsWith('app/') ? item.path.slice(4) : item.path));
  const targetRoot = safePath(root, runtime.app);
  const baseRoot = safePath(root, baseRuntime.app);
  const integrationRoot = integrationRuntime && integrationRuntime.id !== baseRuntime.id
    ? safePath(root, integrationRuntime.app) : null;
  const sourceFiles = scanFiles(root, baseRoot);
  const targetFiles = scanFiles(root, targetRoot);
  const knownPaths = new Set([...baseline.keys(), ...sourceFiles, ...targetFiles]);
  const intentionalHistory = manifest.intentionalDivergences || [];
  if (!Array.isArray(intentionalHistory)) throw new Error('Invalid intentional divergence history in product manifest.');
  const intentionalByPath = new Map();
  for (const event of intentionalHistory) {
    if (event.schemaVersion !== 1 || !Array.isArray(event.files)) throw new Error('Unsupported intentional divergence history.');
    for (const item of event.files) {
      if (typeof item.path !== 'string' || !/^[a-f0-9]{64}$/.test(item.sourceSha256 || '') || !/^[a-f0-9]{64}$/.test(item.targetSha256 || ''))
        throw new Error('Invalid intentional divergence entry.');
      safePath(root, item.path);
      const pathHistory = intentionalByPath.get(item.path) || [];
      pathHistory.push(item);
      intentionalByPath.set(item.path, pathHistory);
    }
  }
  const counts = {};
  const samples = {};
  const safeUpdates = [];
  const targetMigrationsByHash = new Map();
  const sourceMigrationsByHash = new Map();
  let generatedBaselineCurrent = 0;
  let generatedBaselineChanged = 0;

  for (const path of [...knownPaths].sort()) {
    const baselineHash = baseline.get(path) || null;
    const targetHash = targetFiles.has(path) ? fileHash(root, `${runtime.app}/${path}`) : null;
    const sourceHash = sourceFiles.has(path) ? fileHash(root, `${baseRuntime.app}/${path}`) : null;
    if (isMigrationPath(path)) {
      if (targetHash) targetMigrationsByHash.set(targetHash, [...(targetMigrationsByHash.get(targetHash) || []), path]);
      if (sourceHash) sourceMigrationsByHash.set(sourceHash, [...(sourceMigrationsByHash.get(sourceHash) || []), path]);
    }
    if (baselineHash) {
      if (targetHash === baselineHash) generatedBaselineCurrent++;
      else generatedBaselineChanged++;
    }
    let status = classifyReconciliationFile({ baselineHash, targetHash, sourceHash, transformed: transformed.has(path), productManaged: isProductManagedPath(path), migration: isMigrationPath(path) });
    const integrationHash = integrationRoot && targetFiles.has(path)
      ? fileHash(root, `${integrationRuntime.app}/${path}`) : null;
    if (status === 'upstream-change' && integrationRoot && integrationHash !== sourceHash) status = 'integration-review';
    const intentionalHistoryForPath = intentionalByPath.get(path);
    if (intentionalHistoryForPath?.length && sourceHash && sourceHash !== targetHash) {
      status = intentionalHistoryForPath.some(item => sourceHash === item.sourceSha256 && targetHash === item.targetSha256)
        ? 'intentional-divergence'
        : 'intentional-divergence-drift';
    }
    counts[status] = (counts[status] || 0) + 1;
    pushSample(samples, status, path);
    if (status === 'upstream-change') safeUpdates.push({ path, targetSha256: targetHash, sourceSha256: sourceHash });
  }

  // Report byte-identical migrations that use different filenames. This is
  // evidence for review only: SQL filenames are ledger identities, so aliases
  // remain migration-review and are never added to safeUpdates automatically.
  const byteIdenticalMigrationAliases = [];
  for (const [sha256, sourcePaths] of sourceMigrationsByHash) {
    for (const sourcePath of sourcePaths) {
      for (const targetPath of targetMigrationsByHash.get(sha256) || []) {
        if (sourcePath !== targetPath) byteIdenticalMigrationAliases.push({ sourcePath, targetPath, sha256 });
      }
    }
  }

  return {
    ok: true,
    mode: 'read-only-audit',
    target: runtime.id,
    base: baseRuntime.id,
    lineage: { basedOn: profile.basedOn, sourceApp: manifest.source?.app, sourceCommit: manifest.source?.commit, sourceMode: manifest.source?.mode, sourceDirty: manifest.source?.dirty,
      reconciliations: (manifest.reconciliations || []).map(({ baseRuntime, sourceApp, sourceSnapshotSha256, appliedAt, fileCount }) => ({ baseRuntime, sourceApp, sourceSnapshotSha256, appliedAt, fileCount })) },
    baseline: { files: manifest.files.filter(item => item.path.startsWith('app/')).length, current: generatedBaselineCurrent, changed: generatedBaselineChanged,
      reconciledFiles: (manifest.reconciliations || []).reduce((count, item) => count + item.files.length, 0) },
    counts,
    samples,
    byteIdenticalMigrationAliases,
    intentionalDivergences: {
      reviews: intentionalHistory.length,
      files: intentionalHistory.reduce((count, event) => count + event.files.length, 0),
      active: counts['intentional-divergence'] || 0,
      drifted: counts['intentional-divergence-drift'] || 0,
    },
    safeUpdates,
    writes: [],
    integrationRuntime: integrationRuntime?.id ?? null,
    note: 'The default audit is read-only. Byte-identical migration aliases are evidence for manual review, not proof of ledger equivalence; migrations never enter safeUpdates. Other safe updates require an unchanged generated file and agreement between the base source and the integration runtime; divergence with the integration runtime, conflicts, product-managed paths, transformations, additions and removals require separate review.'
  };
}

export function recordIntentionalProductDivergences({ root, runtime, baseRuntime, integrationRuntime, paths, reason }) {
  if (!Array.isArray(paths) || !paths.length || paths.some(path => typeof path !== 'string' || !path))
    throw new Error('Recording intentional divergence requires an explicit --paths allowlist.');
  if (new Set(paths).size !== paths.length) throw new Error('Duplicate path in intentional divergence allowlist.');
  if (typeof reason !== 'string' || !reason.trim() || reason.trim().length > 1000)
    throw new Error('An intentional divergence reason of 1–1000 characters is required.');

  const productRoot = safePath(root, productDirectory(runtime));
  const profilePath = safePath(root, `${relative(root, productRoot).split(sep).join('/')}/product.profile.json`);
  const manifestPath = safePath(root, `${relative(root, productRoot).split(sep).join('/')}/generation.manifest.json`);
  const profile = JSON.parse(readFileSync(profilePath, 'utf8'));
  const originalManifestText = readFileSync(manifestPath, 'utf8');
  const manifest = JSON.parse(originalManifestText);
  if (profile.id !== runtime.id || profile.app !== runtime.app) throw new Error(`Product profile does not match configured runtime ${runtime.id}.`);
  if (manifest.generator !== 'orbit.generate.product' || !Array.isArray(manifest.files)) throw new Error(`Unsupported lineage manifest for ${runtime.id}.`);
  const baseline = reconciledBaseline(manifest, root);
  const transformed = new Set((manifest.transformations || []).map(item => item.path.startsWith('app/') ? item.path.slice(4) : item.path));
  const targetRoot = safePath(root, runtime.app);
  const baseRoot = safePath(root, baseRuntime.app);
  const integrationRoot = integrationRuntime && integrationRuntime.id !== baseRuntime.id ? safePath(root, integrationRuntime.app) : null;
  const sourceFiles = scanFiles(root, baseRoot);
  const targetFiles = scanFiles(root, targetRoot);
  const existing = manifest.intentionalDivergences || [];
  if (!Array.isArray(existing)) throw new Error('Invalid intentional divergence history in product manifest.');
  const changes = [...paths].sort().map(path => {
    safePath(root, `${runtime.app}/${path}`);
    if (!sourceFiles.has(path) || !targetFiles.has(path)) throw new Error(`Intentional divergence requires source and target files: ${path}`);
    if (isMigrationPath(path) || isProductManagedPath(path) || transformed.has(path))
      throw new Error(`Path is excluded from intentional divergence records: ${path}`);
    const sourceSha256 = fileHash(root, `${baseRuntime.app}/${path}`);
    const targetSha256 = fileHash(root, `${runtime.app}/${path}`);
    const baselineHash = baseline.get(path) || null;
    if (!sourceSha256 || !targetSha256 || sourceSha256 === targetSha256)
      throw new Error(`Path is not a divergent source/target pair eligible for review: ${path}`);
    let status = classifyReconciliationFile({ baselineHash, targetHash: targetSha256, sourceHash: sourceSha256 });
    const integrationHash = integrationRoot ? fileHash(root, `${integrationRuntime.app}/${path}`) : null;
    if (status === 'upstream-change' && integrationRoot && integrationHash !== sourceSha256) status = 'integration-review';
    if (!['conflict', 'integration-review', 'target-change'].includes(status))
      throw new Error(`Path status ${status} cannot be recorded as an intentional product divergence: ${path}`);
    const duplicate = existing.flatMap(event => event.files || []).some(item => item.path === path
      && item.sourceSha256 === sourceSha256 && item.targetSha256 === targetSha256);
    if (duplicate) throw new Error(`The current intentional divergence is already recorded: ${path}`);
    return {
      path,
      baselineSha256: baselineHash,
      baselineStatus: baselineHash ? 'captured' : 'not-captured-at-generation',
      sourceSha256,
      targetSha256,
    };
  });
  const event = {
    schemaVersion: 1,
    baseRuntime: baseRuntime.id,
    sourceApp: baseRuntime.app,
    sourceSnapshotSha256: hash(JSON.stringify(changes.map(({ path, sourceSha256 }) => ({ path, sha256: sourceSha256 })))),
    reason: reason.trim(),
    recordedAt: new Date().toISOString(),
    files: changes,
  };
  if (readFileSync(manifestPath, 'utf8') !== originalManifestText) throw new Error('Product generation manifest changed during divergence review.');
  for (const item of changes) {
    if (fileHash(root, `${baseRuntime.app}/${item.path}`) !== item.sourceSha256
      || fileHash(root, `${runtime.app}/${item.path}`) !== item.targetSha256)
      throw new Error(`Product divergence changed during review: ${item.path}`);
  }
  atomicWrite(manifestPath, `${JSON.stringify({ ...manifest, intentionalDivergences: [...existing, event] }, null, 2)}\n`, statSync(manifestPath).mode & 0o777);
  const result = auditProductReconciliation({ root, runtime, baseRuntime, integrationRuntime });
  return { ...result, mode: 'intentional-divergences-recorded', recorded: { count: changes.length, paths: changes.map(item => item.path), reason: event.reason } };
}

export function applySafeProductReconciliation({ root, runtime, baseRuntime, integrationRuntime, paths }) {
  const plan = auditProductReconciliation({ root, runtime, baseRuntime, integrationRuntime });
  if (!plan.safeUpdates.length && (paths === undefined || (Array.isArray(paths) && !paths.length)))
    return { ...plan, mode: 'safe-updates-applied', applied: { count: 0, paths: [] } };
  if (!Array.isArray(paths) || !paths.length || paths.some(path => typeof path !== 'string' || !path))
    throw new Error('Safe reconciliation requires an explicit reviewed --paths allowlist.');
  if (new Set(paths).size !== paths.length) throw new Error('Duplicate path in safe reconciliation allowlist.');
  const eligible = new Map(plan.safeUpdates.map(item => [item.path, item]));
  const unknown = paths.filter(path => !eligible.has(path));
  if (unknown.length) throw new Error(`Paths are not unchanged upstream updates: ${unknown.join(', ')}`);
  const productRoot = safePath(root, productDirectory(runtime));
  const manifestPath = safePath(root, `${relative(root, productRoot).split(sep).join('/')}/generation.manifest.json`);
  const originalManifestText = readFileSync(manifestPath, 'utf8');
  const manifest = JSON.parse(originalManifestText);
  const changes = [...paths].sort().map(path => eligible.get(path)).map(item => {
    const sourcePath = safePath(root, `${baseRuntime.app}/${item.path}`);
    const targetPath = safePath(root, `${runtime.app}/${item.path}`);
    if (!existsSync(sourcePath) || !lstatSync(sourcePath).isFile() || !existsSync(targetPath) || !lstatSync(targetPath).isFile())
      throw new Error(`Safe update is no longer a regular source/target file: ${item.path}`);
    const source = readFileSync(sourcePath);
    const target = readFileSync(targetPath);
    if (hash(source) !== item.sourceSha256 || hash(target) !== item.targetSha256)
      throw new Error(`Safe update changed after planning: ${item.path}`);
    return { ...item, sourcePath, targetPath, source, target, mode: statSync(targetPath).mode & 0o777 };
  });
  const sourceSnapshotSha256 = hash(JSON.stringify(changes.map(({ path, sourceSha256 }) => ({ path, sha256: sourceSha256 }))));
  const reconciliation = {
    schemaVersion: 1,
    baseRuntime: baseRuntime.id,
    sourceApp: baseRuntime.app,
    sourceMode: 'working-tree-snapshot',
    sourceSnapshotSha256,
    appliedAt: new Date().toISOString(),
    fileCount: changes.length,
    files: changes.map(({ path, sourceSha256 }) => ({ path, sourceSha256 })),
  };
  const applied = [];
  try {
    for (const change of changes) {
      if (fileHash(root, `${baseRuntime.app}/${change.path}`) !== change.sourceSha256
        || fileHash(root, `${runtime.app}/${change.path}`) !== change.targetSha256)
        throw new Error(`Safe update changed immediately before write: ${change.path}`);
      atomicWrite(change.targetPath, change.source, change.mode);
      applied.push(change);
      if (fileHash(root, `${runtime.app}/${change.path}`) !== change.sourceSha256)
        throw new Error(`Applied file failed hash verification: ${change.path}`);
    }
    if (readFileSync(manifestPath, 'utf8') !== originalManifestText)
      throw new Error('Product generation manifest changed during reconciliation.');
    const nextManifest = { ...manifest, reconciliations: [...(manifest.reconciliations || []), reconciliation] };
    atomicWrite(manifestPath, `${JSON.stringify(nextManifest, null, 2)}\n`, statSync(manifestPath).mode & 0o777);
  } catch (error) {
    const rollbackErrors = [];
    for (const change of applied.reverse()) {
      try {
        if (fileHash(root, `${runtime.app}/${change.path}`) !== change.sourceSha256) {
          rollbackErrors.push(change.path);
          continue;
        }
        atomicWrite(change.targetPath, change.target, change.mode);
      }
      catch { rollbackErrors.push(change.path); }
    }
    if (rollbackErrors.length) throw new Error(`Safe reconciliation failed; local rollback also failed for: ${rollbackErrors.join(', ')}`);
    throw error;
  }
  const result = auditProductReconciliation({ root, runtime, baseRuntime });
  return { ...result, mode: 'safe-updates-applied', applied: { count: changes.length, paths: changes.map(({ path }) => path) } };
}

function parse(args) {
  const positionals = [], flags = {};
  for (let i = 0; i < args.length; i++) {
    const arg = args[i];
    if (!arg.startsWith('--')) { positionals.push(arg); continue; }
    if (arg === '--write-safe') {
      if (flags['write-safe']) throw new Error('Duplicate option: --write-safe.');
      flags['write-safe'] = true;
      continue;
    }
    if (arg === '--record-intentional') {
      if (flags['record-intentional']) throw new Error('Duplicate option: --record-intentional.');
      flags['record-intentional'] = true;
      continue;
    }
    const [key, ...inline] = arg.slice(2).split('=');
    if (!['runtime', 'base', 'paths', 'reason'].includes(key)) throw new Error(`Unknown reconciliation option: --${key}.`);
    const value = inline.length ? inline.join('=') : args[++i];
    if (!value || value.startsWith('--')) throw new Error(`Value required for --${key}.`);
    flags[key] = value;
  }
  if (flags['write-safe'] && flags['record-intentional']) throw new Error('Choose either --write-safe or --record-intentional.');
  return { positionals, flags, applySafe: flags['write-safe'] === true, recordIntentional: flags['record-intentional'] === true };
}

export async function execute(_command, args, context) {
  const { positionals, flags, applySafe, recordIntentional } = parse(args);
  if (positionals.length !== 1 || positionals[0] !== 'product' || !flags.runtime) {
    throw new Error('Use reconcile product --runtime <product-id> [--base <runtime-id>].');
  }
  const target = context.config.runtimes.find(item => item.id === flags.runtime);
  if (!target) throw new Error(`Unknown target runtime: ${flags.runtime}.`);
  const baseId = flags.base || JSON.parse(readFileSync(safePath(context.root, `${productDirectory(target)}/product.profile.json`), 'utf8')).basedOn;
  const base = context.config.runtimes.find(item => item.id === baseId);
  if (!base) throw new Error(`Unknown base runtime: ${baseId}.`);
  const integration = context.config.runtimes.find(item => item.id === 'dev');
  const options = { root: context.root, runtime: target, baseRuntime: base, integrationRuntime: integration };
  if (flags.paths) options.paths = flags.paths.split(',').filter(Boolean);
  if (recordIntentional) return recordIntentionalProductDivergences({ ...options, reason: flags.reason });
  if (flags.reason) throw new Error('--reason is valid only with --record-intentional.');
  return applySafe ? applySafeProductReconciliation(options) : auditProductReconciliation(options);
}
