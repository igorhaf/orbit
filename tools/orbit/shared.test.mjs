import { loadWorkspaceConfig } from './workspace-config.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { tmpdir } from 'node:os';
import { resolve } from 'node:path';
import { auditShared, execute, persistSharedPlan, reconcileShared, safePath } from './shared.mjs';

function fixture(t, prefix = 'orbit-shared-') {
  const root = mkdtempSync(resolve(tmpdir(), prefix));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  mkdirSync(resolve(root, 'packages/core/src'), { recursive: true });
  mkdirSync(resolve(root, 'forge/app/src'), { recursive: true });
  writeFileSync(resolve(root, 'packages/core/src/example.ts'), 'export const value = 1;\n');
  writeFileSync(resolve(root, 'forge/app/src/example.ts'), 'export const value = 1;\n');
  const pkg = { id: '@orbit/test', path: 'packages/core', version: '1.0.0', files: [{ source: 'src/example.ts', target: 'src/example.ts' }] };
  const metadata = () => writeFileSync(resolve(root, 'packages/core/package.json'), JSON.stringify({ name: pkg.id, version: pkg.version, orbit: { files: pkg.files } }));
  metadata();
  return { root, config: { runtimes: [{ id: 'dev', app: 'forge/app' }], sharedPackages: [pkg] }, metadata, pkg };
}

test('shared audit includes identical untracked sources and excludes ignored files', t => {
  const root = mkdtempSync(resolve(tmpdir(), 'orbit-shared-audit-'));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  execFileSync('git', ['init', '-q'], { cwd: root });
  const runtimes = ['dev', 'prod', 'safdoulas', 'suinda', 'example-b', 'fixture'].map((id, index) => ({ id, app: `${['forge', 'workspace', 'safdoulas', 'suinda', 'example-b', 'fixture'][index]}/app` }));
  for (const runtime of runtimes) {
    const sourceRoot = resolve(root, runtime.app, 'apps/api/src');
    mkdirSync(sourceRoot, { recursive: true });
    writeFileSync(resolve(sourceRoot, 'tracked.ts'), 'export const tracked = true;\n');
    writeFileSync(resolve(sourceRoot, 'untracked.ts'), 'export const untracked = true;\n');
  }
  writeFileSync(resolve(root, '.gitignore'), '**/apps/api/src/ignored.ts\n');
  for (const runtime of runtimes) writeFileSync(resolve(root, runtime.app, 'apps/api/src/ignored.ts'), 'export const ignored = true;\n');
  execFileSync('git', ['add', 'forge/app/apps/api/src/tracked.ts', '.gitignore'], { cwd: root });
  const result = auditShared({ root, config: { runtimes, sharedPackages: [] } });
  assert.ok(result.unpromotedIdenticalFiles.includes('apps/api/src/tracked.ts'));
  assert.ok(result.unpromotedIdenticalFiles.includes('apps/api/src/untracked.ts'));
  assert.equal(result.unpromotedIdenticalFiles.includes('apps/api/src/ignored.ts'), false);
});

test('shared source lock is reproducible and changes require a version bump', async t => {
  const context = fixture(t);
  assert.equal((await execute('shared', ['check'], context)).ok, false);
  await execute('shared', ['sync', '--write'], context);
  assert.equal((await execute('shared', ['check'], context)).ok, true);
  writeFileSync(resolve(context.root, 'packages/core/src/example.ts'), 'export const value = 2;\n');
  await assert.rejects(execute('shared', ['sync', '--write'], context), /Bump/);
  context.pkg.version = '1.0.1'; context.metadata();
  await execute('shared', ['sync', '--write'], context);
  assert.match(readFileSync(resolve(context.root, 'forge/app/src/example.ts'), 'utf8'), /value = 2/);
});

test('shared sync preflights all files and rejects an independently edited projection', async t => {
  const context = fixture(t);
  await execute('shared', ['sync', '--write'], context);
  writeFileSync(resolve(context.root, 'forge/app/src/example.ts'), 'local edit');
  await assert.rejects(execute('shared', ['sync', '--write'], context), /independent changes/);
  assert.equal(readFileSync(resolve(context.root, 'forge/app/src/example.ts'), 'utf8'), 'local edit');
  assert.throws(() => safePath(context.root, '../escape'), /Unsafe/);
  assert.throws(() => safePath(context.root, '.git/config'), /Unsafe/);
});

test('version bump updates package and workspace together only on explicit write', async t => {
  const context = fixture(t);
  writeFileSync(resolve(context.root, 'orbit.workspace.json'), JSON.stringify(context.config));
  const planned = await execute('shared', ['bump', '@orbit/test', 'minor'], context);
  assert.equal(planned.next, '1.1.0');
  assert.equal(JSON.parse(readFileSync(resolve(context.root, 'packages/core/package.json'))).version, '1.0.0');
  await execute('shared', ['bump', '@orbit/test', 'minor', '--write'], context);
  assert.equal(JSON.parse(readFileSync(resolve(context.root, 'packages/core/package.json'))).version, '1.1.0');
  assert.equal(JSON.parse(readFileSync(resolve(context.root, 'orbit.workspace.json'))).sharedPackages[0].version, '1.1.0');
});

const sourcePath = 'packages/core/src/example.ts';
const read = (context, path) => readFileSync(resolve(context.root, path), 'utf8');
const write = (context, path, contents) => writeFileSync(resolve(context.root, path), contents);
const hash = contents => createHash('sha256').update(contents).digest('hex');

async function initialized(t) {
  const context = fixture(t);
  context.config.runtimes.push({ id: 'prod', app: 'workspace/app' });
  mkdirSync(resolve(context.root, 'workspace/app/src'), { recursive: true });
  write(context, 'workspace/app/src/example.ts', read(context, sourcePath));
  write(context, 'orbit.workspace.json', JSON.stringify(context.config));
  await execute('shared', ['sync', '--write'], context);
  return context;
}

test('runtime-scoped projections are written and locked only for their declared hosts', async t => {
  const context = await initialized(t);
  const mapping = { source: 'src/workspace-only.ts', target: 'src/workspace-only.ts', runtimes: ['prod'] };
  write(context, `packages/core/${mapping.source}`, 'export const workspaceOnly = true;\n');
  context.pkg.files.push(mapping);
  context.pkg.version = '1.0.1';
  context.metadata();
  await execute('shared', ['sync', '--write'], context);

  assert.equal(read(context, 'workspace/app/src/workspace-only.ts'), 'export const workspaceOnly = true;\n');
  assert.throws(() => read(context, 'forge/app/src/workspace-only.ts'), { code: 'ENOENT' });
  const devLock = JSON.parse(read(context, 'forge/app/orbit.shared-lock.json'));
  const prodLock = JSON.parse(read(context, 'workspace/app/orbit.shared-lock.json'));
  assert.equal(devLock.packages[0].files['src/workspace-only.ts'], undefined);
  assert.ok(prodLock.packages[0].files['src/workspace-only.ts']);
  assert.equal((await execute('shared', ['check'], context)).ok, true);
});

test('automatic reconciliation bumps once and publishes every runtime projection and lock', async t => {
  const context = await initialized(t);
  write(context, sourcePath, 'export const value = 2;\n');
  const result = await reconcileShared(context, { changedFiles: [sourcePath], allowWrite: true });
  assert.equal(result.ok, true); assert.equal(result.written, true);
  assert.deepEqual(result.releases, [{ id: '@orbit/test', previous: '1.0.0', next: '1.0.1', increment: 'patch', automatic: true }]);
  assert.equal(JSON.parse(read(context, 'packages/core/package.json')).version, '1.0.1');
  assert.equal(JSON.parse(read(context, 'orbit.workspace.json')).sharedPackages[0].version, '1.0.1');
  for (const runtime of context.config.runtimes) {
    assert.equal(read(context, `${runtime.app}/src/example.ts`), 'export const value = 2;\n');
    assert.equal(JSON.parse(read(context, `${runtime.app}/orbit.shared-lock.json`)).packages[0].version, '1.0.1');
  }
  const repeated = await reconcileShared(context, { changedFiles: [sourcePath], allowWrite: true });
  assert.equal(repeated.ok, true); assert.equal(repeated.written, false);
  assert.deepEqual(repeated.releases, []); assert.deepEqual(repeated.changedPaths, []);
});

test('read-only reconciliation plans a release without writing metadata, locks or projections', async t => {
  const context = await initialized(t);
  const oldMetadata = read(context, 'packages/core/package.json'), oldLock = read(context, 'forge/app/orbit.shared-lock.json');
  write(context, sourcePath, 'export const value = 2;\n');
  const result = await reconcileShared(context, { changedFiles: [sourcePath], allowWrite: false });
  assert.equal(result.ok, true); assert.equal(result.written, false); assert.equal(result.requiresWrite, true);
  assert.equal(result.releases[0].next, '1.0.1');
  assert.equal(read(context, 'packages/core/package.json'), oldMetadata);
  assert.equal(read(context, 'forge/app/orbit.shared-lock.json'), oldLock);
  assert.equal(read(context, 'forge/app/src/example.ts'), 'export const value = 1;\n');
});

test('scope and project boundaries are checked for the entire release before any write', async t => {
  const context = await initialized(t);
  write(context, sourcePath, 'export const value = 2;\n');
  const metadata = read(context, 'packages/core/package.json'), workspace = read(context, 'orbit.workspace.json');
  const denied = await reconcileShared(context, { changedFiles: [sourcePath], writeScope: [sourcePath], allowWrite: true });
  assert.equal(denied.ok, false); assert.equal(denied.blocked, 'write-scope');
  assert.ok(denied.requiredScope.includes('orbit.workspace.json'));
  assert.ok(denied.requiredScope.includes('workspace/app/src/example.ts'));
  const narrowProject = await reconcileShared(context, { changedFiles: [sourcePath], projectRoot: resolve(context.root, 'forge/app'), allowWrite: true });
  assert.equal(narrowProject.ok, false); assert.ok(narrowProject.requiredScope.includes('packages/core/package.json'));
  assert.equal(read(context, 'packages/core/package.json'), metadata);
  assert.equal(read(context, 'orbit.workspace.json'), workspace);
  assert.equal(read(context, 'workspace/app/src/example.ts'), 'export const value = 1;\n');
  const plan = await reconcileShared(context, { changedFiles: [sourcePath], allowWrite: false });
  const allowed = await reconcileShared(context, { changedFiles: [sourcePath], writeScope: plan.changedPaths, projectRoot: context.root, allowWrite: true });
  assert.equal(allowed.ok, true); assert.equal(allowed.written, true);
});

test('a preexisting canonical change not attributed to this execution is preserved without a release', async t => {
  const context = await initialized(t);
  write(context, sourcePath, 'export const preexisting = true;\n');
  const metadata = read(context, 'packages/core/package.json');
  const result = await reconcileShared(context, { changedFiles: ['forge/app/src/unrelated.ts'], allowWrite: true });
  assert.equal(result.ok, false); assert.ok(result.diagnostics.some(item => item.code === 'unattributed-source-change'));
  assert.equal(read(context, sourcePath), 'export const preexisting = true;\n');
  assert.equal(read(context, 'packages/core/package.json'), metadata);
  assert.equal(read(context, 'forge/app/src/example.ts'), 'export const value = 1;\n');
});

test('a preexisting partial release is not propagated to other runtimes without attribution', async t => {
  const context = await initialized(t);
  write(context, sourcePath, 'export const value = 2;\n');
  context.pkg.version = '1.0.1'; context.metadata();
  write(context, 'orbit.workspace.json', JSON.stringify(context.config));
  await execute('shared', ['sync', '--runtime', 'dev', '--write'], context);
  const result = await reconcileShared(context, { changedFiles: [], allowWrite: true });
  assert.equal(result.ok, false); assert.ok(result.diagnostics.some(item => item.code === 'unattributed-pending-release'));
  assert.equal(read(context, 'workspace/app/src/example.ts'), 'export const value = 1;\n');
});

test('independent edits and deletions in a projection block the whole release', async t => {
  const context = await initialized(t);
  write(context, sourcePath, 'export const value = 2;\n');
  write(context, 'workspace/app/src/example.ts', 'independent local edit\n');
  const result = await reconcileShared(context, { changedFiles: [sourcePath], allowWrite: true });
  assert.equal(result.ok, false); assert.ok(result.diagnostics.some(item => item.code === 'local-drift'));
  assert.equal(read(context, 'workspace/app/src/example.ts'), 'independent local edit\n');
  assert.equal(JSON.parse(read(context, 'packages/core/package.json')).version, '1.0.0');
  rmSync(resolve(context.root, 'workspace/app/src/example.ts'));
  const deletion = await reconcileShared(context, { changedFiles: [sourcePath], allowWrite: true });
  assert.ok(deletion.diagnostics.some(item => item.code === 'local-drift'));
});

test('an explicitly versioned source is not bumped again and explicit minor releases are supported', async t => {
  const context = await initialized(t);
  write(context, sourcePath, 'export const value = 2;\n');
  context.pkg.version = '1.2.0'; context.metadata();
  write(context, 'orbit.workspace.json', JSON.stringify(context.config));
  const result = await reconcileShared(context, { changedFiles: [sourcePath], allowWrite: true, release: 'major' });
  assert.equal(result.ok, true); assert.equal(result.releases[0].next, '1.2.0'); assert.equal(result.releases[0].automatic, false);
  assert.equal(JSON.parse(read(context, 'packages/core/package.json')).version, '1.2.0');
  write(context, sourcePath, 'export const value = 3;\n');
  const minor = await reconcileShared(context, { changedFiles: [sourcePath], allowWrite: true, release: 'minor' });
  assert.equal(minor.ok, true); assert.equal(minor.releases[0].next, '1.3.0');
});

test('version regression and removed ownership are diagnosed without deleting projected code', async t => {
  const context = await initialized(t);
  context.pkg.version = '0.9.0'; context.metadata();
  write(context, 'orbit.workspace.json', JSON.stringify(context.config));
  const regression = await reconcileShared(context, { changedFiles: [sourcePath], allowWrite: true });
  assert.ok(regression.diagnostics.some(item => item.code === 'version-regression'));
  context.pkg.version = '1.0.0'; context.pkg.files = []; context.metadata();
  write(context, 'orbit.workspace.json', JSON.stringify(context.config));
  const removal = await reconcileShared(context, { changedFiles: ['orbit.workspace.json'], allowWrite: true });
  assert.ok(removal.diagnostics.some(item => item.code === 'removed-projection'));
  assert.equal(read(context, 'forge/app/src/example.ts'), 'export const value = 1;\n');
});

test('discovered products receive the release without being persisted as raw runtimes', async t => {
  const context = await initialized(t);
  mkdirSync(resolve(context.root, 'products/academy/app/src'), { recursive: true });
  write(context, 'products/academy/app/src/example.ts', read(context, sourcePath));
  const lock = JSON.parse(read(context, 'forge/app/orbit.shared-lock.json')); lock.runtime = 'academy';
  write(context, 'products/academy/app/orbit.shared-lock.json', JSON.stringify(lock));
  context.config.runtimes.push({ id: 'academy', app: 'products/academy/app' });
  write(context, sourcePath, 'export const value = 2;\n');
  const result = await reconcileShared(context, { changedFiles: [sourcePath], allowWrite: true });
  assert.equal(result.ok, true);
  assert.equal(read(context, 'products/academy/app/src/example.ts'), 'export const value = 2;\n');
  assert.deepEqual(JSON.parse(read(context, 'orbit.workspace.json')).runtimes.map(item => item.id), ['dev', 'prod']);
});

test('transaction persistence restores both metadata files even after a late write failure', t => {
  const context = fixture(t);
  write(context, 'orbit.workspace.json', JSON.stringify(context.config));
  const paths = ['packages/core/package.json', 'orbit.workspace.json'];
  const originals = new Map(paths.map(path => [path, read(context, path)]));
  const entries = paths.map(path => ({ path, before: hash(originals.get(path)), contents: 'changed\n' }));
  let writes = 0;
  assert.throws(() => persistSharedPlan(context.root, entries, { atomicWrite(path, contents) { writeFileSync(path, contents); if (++writes === 2) throw new Error('simulated write failure'); } }), /original destinations restored/);
  for (const path of paths) assert.equal(read(context, path), originals.get(path));
});

async function twoPackages(t) {
  const context = await initialized(t);
  const ui = { id: '@orbit/ui-test', path: 'packages/ui', version: '1.0.0', files: [{ source: 'src/view.ts', target: 'src/view.ts' }] };
  mkdirSync(resolve(context.root, 'packages/ui/src'), { recursive: true });
  write(context, 'packages/ui/src/view.ts', 'export const view = 1;\n');
  write(context, 'packages/ui/package.json', JSON.stringify({ name: ui.id, version: ui.version, orbit: { files: ui.files } }));
  context.config.sharedPackages.push(ui);
  write(context, 'orbit.workspace.json', JSON.stringify(context.config));
  await execute('shared', ['sync', '--write'], context);
  for (const runtime of context.config.runtimes) {
    const path = `${runtime.app}/orbit.shared-lock.json`, lock = JSON.parse(read(context, path));
    lock.packages.find(pkg => pkg.id === ui.id).productNote = { preserve: ['exact', 'values'] };
    lock.productAnnotation = 'preserve scoped lock extras';
    write(context, path, JSON.stringify(lock));
  }
  return { ...context, ui };
}

function preservedUi(context) {
  const paths = ['packages/ui/src/view.ts', 'packages/ui/package.json', ...context.config.runtimes.map(runtime => `${runtime.app}/src/view.ts`)];
  return {
    files: paths.map(path => [path, read(context, path)]),
    entries: context.config.runtimes.map(runtime => {
      const lock = JSON.parse(read(context, `${runtime.app}/orbit.shared-lock.json`));
      return [runtime.id, lock.packages.find(pkg => pkg.id === context.ui.id), lock.productAnnotation];
    }),
    workspace: JSON.parse(read(context, 'orbit.workspace.json')).sharedPackages.find(pkg => pkg.id === context.ui.id),
  };
}

test('scoped release preserves independent unselected sources, metadata, projections and lock entries', async t => {
  const context = await twoPackages(t);
  write(context, sourcePath, 'export const value = 2;\n');
  write(context, 'packages/ui/src/view.ts', 'unreleased UI source\n');
  write(context, 'packages/ui/package.json', '{invalid unselected package metadata');
  write(context, 'workspace/app/src/view.ts', 'independent product UI\n');
  const before = preservedUi(context), coreBefore = read(context, 'forge/app/src/example.ts');
  const plan = await reconcileShared(context, { changedFiles: [sourcePath], packageIds: [context.pkg.id] });
  assert.equal(plan.ok, true); assert.equal(plan.written, false);
  assert.equal(read(context, 'forge/app/src/example.ts'), coreBefore);
  assert.ok(!plan.changedPaths.some(path => /packages\/ui|src\/view/.test(path)));
  assert.deepEqual(preservedUi(context), before);
  const applied = await reconcileShared(context, { changedFiles: [sourcePath], packageIds: [context.pkg.id], allowWrite: true });
  assert.equal(applied.ok, true); assert.equal(applied.written, true);
  assert.deepEqual(preservedUi(context), before);
  for (const runtime of context.config.runtimes) {
    assert.equal(read(context, `${runtime.app}/src/example.ts`), 'export const value = 2;\n');
    assert.equal(JSON.parse(read(context, `${runtime.app}/orbit.shared-lock.json`)).packages[0].version, '1.0.1');
  }
  const repeated = await reconcileShared(context, { changedFiles: [sourcePath], packageIds: [context.pkg.id], allowWrite: true });
  assert.equal(repeated.ok, true); assert.equal(repeated.written, false); assert.deepEqual(repeated.changedPaths, []);
});

test('scoped release rejects missing, duplicate and malformed package selection without mutation', async t => {
  const context = await twoPackages(t);
  write(context, sourcePath, 'export const value = 2;\n');
  const before = read(context, 'orbit.workspace.json');
  for (const packageIds of [[], ['missing'], [context.pkg.id, context.pkg.id], [''], 'not-array']) {
    const result = await reconcileShared(context, { changedFiles: [sourcePath], packageIds, allowWrite: true });
    assert.equal(result.ok, false); assert.equal(result.blocked, 'diagnostics');
    assert.equal(read(context, 'orbit.workspace.json'), before);
  }
  assert.equal(read(context, 'forge/app/src/example.ts'), 'export const value = 1;\n');
});

test('scoped release respects exact write scope and selected projection protection', async t => {
  const context = await twoPackages(t);
  write(context, sourcePath, 'export const value = 2;\n');
  const metadata = read(context, 'packages/core/package.json'), uiBefore = preservedUi(context);
  const denied = await reconcileShared(context, { changedFiles: [sourcePath], packageIds: [context.pkg.id], writeScope: [sourcePath], allowWrite: true });
  assert.equal(denied.blocked, 'write-scope');
  assert.equal(read(context, 'packages/core/package.json'), metadata);
  write(context, 'forge/app/src/example.ts', 'selected independent edit\n');
  const blocked = await reconcileShared(context, { changedFiles: [sourcePath], packageIds: [context.pkg.id], allowWrite: true });
  assert.ok(blocked.diagnostics.some(item => item.code === 'local-drift'));
  assert.equal(read(context, 'workspace/app/src/example.ts'), 'export const value = 1;\n');
  assert.deepEqual(preservedUi(context), uiBefore);
});

test('scoped release does not silently remove unselected ownership or accept ambiguous locks', async t => {
  const context = await twoPackages(t);
  write(context, sourcePath, 'export const value = 2;\n');
  const path = 'forge/app/orbit.shared-lock.json', original = read(context, path);
  const lock = JSON.parse(original);
  lock.packages.push({ ...lock.packages[1], id: '@orbit/removed' });
  write(context, path, JSON.stringify(lock));
  let result = await reconcileShared(context, { changedFiles: [sourcePath], packageIds: [context.pkg.id], allowWrite: true });
  assert.ok(result.diagnostics.some(item => item.code === 'removed-package'));
  assert.equal(read(context, path), JSON.stringify(lock));
  lock.packages[2].id = context.ui.id;
  write(context, path, JSON.stringify(lock));
  result = await reconcileShared(context, { changedFiles: [sourcePath], packageIds: [context.pkg.id], allowWrite: true });
  assert.ok(result.diagnostics.some(item => item.code === 'invalid-lock-package'));
  assert.equal(read(context, 'workspace/app/src/example.ts'), 'export const value = 1;\n');
});

test('scoped release validates ownership collisions without reading unselected package sources', async t => {
  const context = await twoPackages(t);
  write(context, sourcePath, 'export const value = 2;\n');
  context.ui.files[0].target = 'src/example.ts';
  write(context, 'orbit.workspace.json', JSON.stringify(context.config));
  const result = await reconcileShared(context, { changedFiles: [sourcePath], packageIds: [context.pkg.id], allowWrite: true });
  assert.ok(result.diagnostics.some(item => item.code === 'invalid-package' && /Multiple packages/.test(item.message)));
  assert.equal(read(context, 'forge/app/src/example.ts'), 'export const value = 1;\n');
});

test('scoped reconcile CLI accepts package IDs and keeps the global default strict', async t => {
  const context = await twoPackages(t);
  write(context, sourcePath, 'export const value = 2;\n');
  write(context, 'workspace/app/src/view.ts', 'independent UI\n');
  const global = await execute('shared', ['reconcile', '--files', sourcePath], context);
  assert.equal(global.ok, false); assert.ok(global.diagnostics.some(item => item.code === 'local-drift'));
  const scoped = await execute('shared', ['reconcile', '--files', sourcePath, '--packages', context.pkg.id, '--write'], context);
  assert.equal(scoped.ok, true); assert.equal(scoped.written, true);
  assert.equal(read(context, 'workspace/app/src/view.ts'), 'independent UI\n');
  const duplicate = await execute('shared', ['reconcile', '--packages', `${context.pkg.id},${context.pkg.id}`], context);
  assert.equal(duplicate.ok, false);
  await assert.rejects(execute('shared', ['reconcile', '--packages'], context), /requires a value/);
});

test('failed scoped persistence restores locks and metadata while preserving UI entries', async t => {
  const context = await twoPackages(t), uiBefore = preservedUi(context);
  const paths = ['packages/core/package.json', 'orbit.workspace.json', 'forge/app/orbit.shared-lock.json'];
  const originals = new Map(paths.map(path => [path, read(context, path)]));
  const entries = paths.map(path => ({ path, before: hash(originals.get(path)), contents: 'new release\n' }));
  let writes = 0;
  assert.throws(() => persistSharedPlan(context.root, entries, { atomicWrite(path, contents) { writeFileSync(path, contents); if (++writes === 3) throw new Error('late scoped failure'); } }), /original destinations restored/);
  for (const path of paths) assert.equal(read(context, path), originals.get(path));
  assert.deepEqual(preservedUi(context), uiBefore);
});

test('lock object key order does not create false stale-lock diagnostics', async t => {
  const context = fixture(t);
  await execute('shared', ['sync', '--write'], context);
  const path = resolve(context.root, 'forge/app/orbit.shared-lock.json');
  const lock = JSON.parse(readFileSync(path, 'utf8'));
  const reverse = value => Array.isArray(value) ? value.map(reverse) : value && typeof value === 'object' ? Object.fromEntries(Object.entries(value).reverse().map(([key,item]) => [key,reverse(item)])) : value;
  writeFileSync(path, JSON.stringify(reverse(lock)));
  assert.equal((await execute('shared', ['check'], context)).ok, true);
});


test('active manifest excludes archived runtimes from explicit projections', () => {
  const manifest = loadWorkspaceConfig(resolve(import.meta.dirname, '../..'));
  assert.deepEqual(manifest.runtimes.map(runtime => runtime.id).sort(), ['dev', 'prod']);
  assert.ok(manifest.portReservations.every(({ owner }) => !/adope|safdoulas|suinda/i.test(owner)));
  for (const pkg of manifest.sharedPackages) {
    const metadata = JSON.parse(readFileSync(new URL(`../../${pkg.path}/package.json`, import.meta.url), 'utf8'));
    assert.deepEqual(metadata.orbit.files, pkg.files, `${pkg.id}: projection maps differ`);
    for (const file of pkg.files) {
      if (file.runtimes) for (const id of file.runtimes) assert.ok(manifest.runtimes.some(runtime => runtime.id === id), `${pkg.id}: ${id}`);
    }
  }
  const verifier = readFileSync(new URL('../../scripts/verify-plugin-compatibility.mjs', import.meta.url), 'utf8');
  assert.match(verifier, /workspaceManifest\.runtimes\.map/);
  assert.doesNotMatch(verifier, /products\/(?:adope|safdoulas|suinda)\//);
});

test('identical projection drift requires explicit acceptance and complete scope', async t => {
  const context = await initialized(t);
  const paths = context.config.runtimes.map(runtime => `${runtime.app}/src/example.ts`);
  for (const path of paths) write(context, path, 'identical independent edit');
  write(context, sourcePath, 'canonical update');
  const args = ['reconcile', '--files', sourcePath, '--packages', context.pkg.id];
  const blocked = await execute('shared', args, context);
  assert.ok(blocked.diagnostics.some(item => item.code === 'local-drift'));
  const plan = await execute('shared', [...args, '--accept-identical-projections'], context);
  assert.equal(plan.ok, true);
  const noScope = await execute('shared', [...args, '--accept-identical-projections', '--write'], context);
  assert.equal(noScope.ok, false);
  const narrow = await execute('shared', [...args, '--accept-identical-projections', '--scope', plan.changedPaths.filter(path => path !== paths[1]).join(','), '--write'], context);
  assert.ok(narrow.requiredScope.includes(paths[1]));
  assert.equal(read(context, paths[0]), 'identical independent edit');
  const applied = await execute('shared', [...args, '--accept-identical-projections', '--scope', plan.changedPaths.join(','), '--write'], context);
  assert.equal(applied.written, true);
  assert.equal((await execute('shared', ['check'], context)).ok, true);
  for (const path of paths) assert.equal(read(context, path), 'canonical update');
});

test('identical projection acceptance rejects divergent or missing copies', async t => {
  const context = await initialized(t);
  write(context, sourcePath, 'canonical update');
  write(context, 'forge/app/src/example.ts', 'independent edit');
  let result = await reconcileShared(context, { changedFiles: [sourcePath], acceptIdenticalProjections: true });
  assert.ok(result.diagnostics.some(item => item.code === 'local-drift'));
  rmSync(resolve(context.root, 'workspace/app/src/example.ts'));
  result = await reconcileShared(context, { changedFiles: [sourcePath], acceptIdenticalProjections: true });
  assert.ok(result.diagnostics.some(item => item.code === 'local-drift'));
});

test('isolated native release checks the full extracted product against its historical packages and keeps sync current', async t => {
  const context = fixture(t, 'orbit-verification-');
  const { root, config, pkg, metadata } = context;
  const git = (...args) => execFileSync('git', ['-c', 'user.name=Fixture', '-c', 'user.email=test@example.invalid', ...args],
    { cwd: root, encoding: 'utf8', stdio: 'pipe' }).trim();
  git('init', '-q');
  config.runtimes.push({ id: 'fixture', app: 'products/fixture/app' });
  writeFileSync(resolve(root, 'orbit.workspace.json'), JSON.stringify(config));
  await execute('shared', ['sync', '--write'], context);
  git('add', '.');
  git('commit', '-qm', 'extracted');
  const baseline = git('rev-parse', 'HEAD');
  const sourceTree = git('rev-parse', 'HEAD:products/fixture');
  const source = resolve(root, '.git/extracted-packages');
  mkdirSync(source);
  git('--work-tree=' + source, 'restore', '--source=HEAD', '--worktree', '--', 'packages', 'orbit.workspace.json');
  execFileSync('git', ['read-tree', baseline], { cwd: root, env: { ...process.env, GIT_INDEX_FILE: resolve(root, '.git/extraction-index') } });
  writeFileSync(resolve(root, 'orbit.composition.lock.json'), JSON.stringify({ baseline, components: [{ id: 'fixture', sourceTree }] }));
  pkg.version = '1.0.1';
  metadata();
  writeFileSync(resolve(root, 'packages/core/src/example.ts'), 'changed');
  await execute('shared', ['sync', '--runtime', 'dev', '--write'], context);
  git('add', '.');
  git('commit', '-qm', 'new native version');
  assert.equal((await execute('shared', ['check'], context)).ok, false);
  const previous = process.env.ORBIT_VALIDATION_EXTRACTION;
  t.after(() => {
    if (previous === undefined) delete process.env.ORBIT_VALIDATION_EXTRACTION;
    else process.env.ORBIT_VALIDATION_EXTRACTION = previous;
  });
  process.env.ORBIT_VALIDATION_EXTRACTION = JSON.stringify({ baseline, products: ['fixture'] });
  assert.equal((await execute('shared', ['check'], context)).ok, true);
  assert.equal((await execute('shared', ['sync'], context)).ok, false);
  writeFileSync(resolve(root, 'products/fixture/app/src/example.ts'), 'edited');
  await assert.rejects(execute('shared', ['check'], context));
  git('restore', '--worktree', 'products/fixture');
  writeFileSync(resolve(source, 'packages/core/src/example.ts'), 'edited');
  await assert.rejects(execute('shared', ['check'], context));
});

test('native sources stay out of product files and locks during sync and release', async t => {
  const context = fixture(t);
  context.pkg.id = '@orbit/native-source';
  context.pkg.files[0].runtimes = ['dev'];
  context.metadata();
  context.config.runtimes.push({ id: 'example', app: 'products/example/app' });
  const app = resolve(context.root, 'products/example/app');
  mkdirSync(app, { recursive: true });
  writeFileSync(resolve(context.root, 'orbit.workspace.json'), JSON.stringify(context.config));
  await execute('shared', ['sync', '--write'], context);
  const check = () => {
    assert.deepEqual(JSON.parse(readFileSync(resolve(app, 'orbit.shared-lock.json'))).packages, []);
    assert.throws(() => readFileSync(resolve(app, 'src/example.ts')), { code: 'ENOENT' });
  };
  check();
  const result = await reconcileShared(context, { changedFiles: [] });
  assert.deepEqual(result.diagnostics, []);
  assert.deepEqual(result.changedPaths, []);
  writeFileSync(resolve(context.root, sourcePath), 'export const value = 2;\n');
  const release = await reconcileShared(context, { changedFiles: [sourcePath], allowWrite: true });
  assert.equal(release.written, true);
  check();
});

test('native host variants share a path only with disjoint, explicit scopes', async t => {
  const ctx = fixture(t);
  ctx.config.runtimes.push({id:'prod',app:'workspace/app'});
  mkdirSync(resolve(ctx.root,'workspace/app/src'),{recursive:true});
  ctx.pkg.id = '@orbit/native-source';
  ctx.pkg.files[0].runtimes = ['dev'];
  const variant = {source:'src/other.ts',target:'src/example.ts',runtimes:['prod']};
  ctx.pkg.files.push(variant);
  writeFileSync(resolve(ctx.root,'packages/core/src/other.ts'),'export const value = 2;\n');
  ctx.metadata();
  await execute('shared',['sync','--write'],ctx);
  assert.match(readFileSync(resolve(ctx.root,'workspace/app/src/example.ts'),'utf8'),/value = 2/);
  assert.match(readFileSync(resolve(ctx.root,'forge/app/src/example.ts'),'utf8'),/value = 1/);
  assert.equal((await execute('shared',['check'],ctx)).ok,true);
  variant.runtimes = ['dev','prod'];
  ctx.metadata();
  await assert.rejects(async()=>execute('shared',['check'],ctx),/Multiple packages own projection/);
});
