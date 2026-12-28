import {stable} from './host-sources.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import { cpSync, mkdtempSync, mkdirSync, readFileSync, readdirSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { inventoryScaffold, validateScaffoldManifest, refreshScaffoldManifest, coreApprovalSnapshot, writeCoreApproval, clearCoreApproval, requireCoreApproval } from './core-scaffold.mjs';

test('manifest binds the complete physical scaffold and Core/UI versions', t => {
  const root = mkdtempSync(join(tmpdir(), 'orbit-scaffold-'));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  mkdirSync(join(root, 'api'));
  writeFileSync(join(root, 'api', 'main.ts'), 'host');
  const versions = { coreVersion: '1.0.0', uiVersion: '2.0.0' };
  const manifest = { format: 1, status: 'candidate', source: '@orbit/core-source', ...versions, files: inventoryScaffold(root) };
  assert.match(validateScaffoldManifest(root, manifest, versions).fingerprint, /^[a-f0-9]{64}$/);
  for (const status of ['initial-host-not-integrated', 'ready', 'passed', 'invalid']) assert.throws(() => validateScaffoldManifest(root, { ...manifest, status }, versions), /inválido/);
  assert.throws(() => validateScaffoldManifest(root, manifest, { ...versions, coreVersion: '1.0.1' }), /desatualizadas/);
  writeFileSync(join(root, 'api', 'main.ts'), 'changed');
  assert.throws(() => validateScaffoldManifest(root, manifest, versions), /desatualizados/);
  const nextVersions = { ...versions, coreVersion: '1.0.1' };
  const refreshed = refreshScaffoldManifest(root, manifest, nextVersions);
  assert.equal(refreshed.status, 'candidate');
  assert.equal(refreshed.coreVersion, '1.0.1');
  assert.notEqual(refreshed.files['api/main.ts'], manifest.files['api/main.ts']);
  assert.deepEqual(refreshScaffoldManifest(root, refreshed, nextVersions), refreshed);
  assert.match(validateScaffoldManifest(root, refreshed, nextVersions).fingerprint, /^[a-f0-9]{64}$/);
  writeFileSync(join(root, 'api', 'main.ts'), 'host');
  writeFileSync(join(root, 'extra'), 'unexpected');
  assert.throws(() => validateScaffoldManifest(root, manifest, versions), /desatualizados/);
  assert.throws(() => refreshScaffoldManifest(root, manifest, versions), /composição/);
  rmSync(join(root, 'extra'));
  symlinkSync('api', join(root, 'link'));
  assert.throws(() => inventoryScaffold(root), /Link simbólico/);
});

test('approval is atomically replaced and rejects symlinked evidence paths', t => {
  const root = mkdtempSync(join(tmpdir(), 'orbit-approval-'));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  const snapshot = { fingerprint: 'a'.repeat(64), versions: { core: '1' }, commitBase: 'abc' };
  writeCoreApproval(root, snapshot);
  const directory = join(root, '.orbit', 'validations');
  assert.equal(JSON.parse(readFileSync(join(directory, 'core-latest.json'), 'utf8')).status, 'passed');
  writeCoreApproval(root, { ...snapshot, fingerprint: 'b'.repeat(64) });
  assert.equal(JSON.parse(readFileSync(join(directory, 'core-latest.json'), 'utf8')).fingerprint, 'b'.repeat(64));
  assert.deepEqual(readdirSync(directory), ['core-latest.json']);
  clearCoreApproval(root);
  assert.throws(() => requireCoreApproval(root, {}), /ausente ou inválida/);
  rmSync(directory, { recursive: true });
  symlinkSync(root, directory);
  assert.throws(() => writeCoreApproval(root, snapshot), /link simbólico/);
});

test('approval binds source bytes, versions, commit and passed status', t => {
  const root = mkdtempSync(join(tmpdir(), 'orbit-approval-snapshot-'));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  const put = (path, value) => { mkdirSync(join(root, path, '..'), { recursive: true }); writeFileSync(join(root, path), value); };
  for (const [path, contents] of Object.entries({ 'core/core-version.json': '{"version":"1"}', 'core/scaffold/product-manifest.json': '{}', 'ui/src/a.ts': 'ui', 'forge/apps/api/src/plugins/example.ts': 'plugin', 'forge/apps/api/core-version.json': '{}', 'forge/apps/web/plugins/example/index.ts': 'web', 'workspace/apps/api/src/a.ts': 'workspace', 'fixture/apps/api/src/a.ts': 'fixture', 'exampleB/apps/api/src/a.ts': 'exampleB', 'fixture/plugins/example/source.ts': 'physical', 'orbit.workspace.json': '{}', 'package.json': '{}', 'tools/orbit/catalog.mjs': 'catalog', 'scripts/verify-plugin-compatibility.mjs': 'gate' })) put(path, contents);
  execFileSync('git', ['init', '-q', root]);
  execFileSync('git', ['-C', root, '-c', 'user.name=Test', '-c', 'user.email=test@example.invalid', 'commit', '--allow-empty', '-qm', 'fixture']);
  const config = { sharedPackages: [{ id: '@orbit/core-source', path: 'core', version: '1' }, { id: '@orbit/ui-source', path: 'ui', version: '2' }], runtimes: [{ id: 'dev', app: 'forge' }, { id: 'prod', app: 'workspace' }, { id: 'fixture', app: 'fixture' }, { id: 'exampleB', app: 'exampleB' }] };
  const snapshot = coreApprovalSnapshot(root, config);
  put('forge/apps/web/.next-dev/dev/trace', 'runtime trace');
  assert.equal(coreApprovalSnapshot(root, config).fingerprint, snapshot.fingerprint);
  mkdirSync(join(root, 'forge/apps/api/.orbit'), { recursive: true });
  symlinkSync('/nonexistent-session-target', join(root, 'forge/apps/api/.orbit/sessions'));
  assert.equal(coreApprovalSnapshot(root, config).fingerprint, snapshot.fingerprint);
  symlinkSync('example.ts', join(root, 'forge/apps/api/src/plugins/link.ts'));
  assert.throws(() => coreApprovalSnapshot(root, config), /Link simbólico/);
  rmSync(join(root, 'forge/apps/api/src/plugins/link.ts'));
  writeCoreApproval(root, snapshot);
  assert.equal(requireCoreApproval(root, config).fingerprint, snapshot.fingerprint);
  assert.throws(() => requireCoreApproval(root, { ...config, sharedPackages: [config.sharedPackages[0], { ...config.sharedPackages[1], version: '3' }] }), /desatualizada/);
  put('forge/apps/api/src/plugins/example.ts', 'changed');
  assert.throws(() => requireCoreApproval(root, config), /desatualizada/);
  put('forge/apps/api/src/plugins/example.ts', 'plugin');
  put('forge/apps/web/plugins/example/index.ts', 'changed');
  assert.throws(() => requireCoreApproval(root, config), /desatualizada/);
  put('forge/apps/web/plugins/example/index.ts', 'web');
  for (const [source, original] of [['workspace/apps/api/src/a.ts', 'workspace'], ['fixture/apps/api/src/a.ts', 'fixture'], ['exampleB/apps/api/src/a.ts', 'exampleB'], ['fixture/plugins/example/source.ts', 'physical']]) {
    put(source, 'changed');
    assert.throws(() => requireCoreApproval(root, config), /desatualizada/);
    put(source, original);
  }
  put('tools/orbit/generate.mjs', 'changed');
  assert.throws(() => requireCoreApproval(root, config), /desatualizada/);
  rmSync(join(root, 'tools/orbit/generate.mjs'));
  const path = join(root, '.orbit/validations/core-latest.json');
  const evidence = JSON.parse(readFileSync(path, 'utf8'));
  writeFileSync(path, JSON.stringify({ ...evidence, status: 'planned' }));
  assert.throws(() => requireCoreApproval(root, config), /desatualizada/);
});

test('the canonical scaffold inventories its imported Core modules', () => {
  const root = new URL(`../../${stable.core}/`, import.meta.url);
  const directory = new URL('scaffold/', root);
  const manifest = JSON.parse(readFileSync(new URL('product-manifest.json', directory), 'utf8'));
  const api = JSON.parse(readFileSync(new URL('core-version.json', root), 'utf8'));
  const result = validateScaffoldManifest(directory.pathname, manifest, {
    coreVersion: manifest.coreVersion, uiVersion: manifest.uiVersion, coreApiVersion: api,
  });
  assert.equal(Object.keys(result.sourceFiles).length, 5);
  assert.throws(() => validateScaffoldManifest(directory.pathname, { ...manifest, sourceFiles: { ...manifest.sourceFiles, 'src/access/privileges.ts': '0'.repeat(64) } }, {
    coreVersion: manifest.coreVersion, uiVersion: manifest.uiVersion, coreApiVersion: api,
  }), /Hash de módulo Core/);
});

test('product registry verifies physical metadata, dependencies and compatibility', async t => {
  const { PluginRegistry } = await import(`../../${stable.core}/scaffold/api/src/plugin-registry.ts`);
  const root = mkdtempSync(join(tmpdir(), 'orbit-host-'));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  mkdirSync(join(root, 'plugins', 'example'), { recursive: true });
  const { createHash } = await import('node:crypto');
  const content = 'metadata';
  writeFileSync(join(root, 'plugins/example/source.json'), content);
  const api = { version: '1.0.1', pluginApiVersion: 1, releaseFormat: 1 };
  const plugin = { id: 'example', version: '1.0.0', kind: 'metadata', dependencies: [], coreCompatibility: { minVersion: '1.0.0', maxExclusive: '2.0.0', pluginApiVersion: 1 }, capabilities: [], permissions: [], actions: [], contributions: {}, files: { 'plugins/example/source.json': createHash('sha256').update(content).digest('hex') } };
  const write = plugins => writeFileSync(join(root, 'plugins/manifest.json'), JSON.stringify({ format: 1, coreVersion: '1.0.0', coreApiVersion: api, plugins }));
  write([]); assert.equal(new PluginRegistry(root, api, '1.0.0').list().length, 0);
  write([plugin]); const registry = new PluginRegistry(root, api, '1.0.0'); assert.equal(registry.list()[0].id, 'example');
  assert.deepEqual(registry.catalog(), [{id:'example',name:'example',parentPlugin:null,version:'1.0.0',kind:'metadata',dependencies:[],capabilities:[],actions:[],enabled:true,configuredEnabled:true,status:'active'}]);
  write([{ ...plugin, dependencies: ['missing'] }]); assert.throws(() => new PluginRegistry(root, api, '1.0.0'), /dependency/);
  write([{ ...plugin, services: [{ id: 'worker' }] }]); assert.throws(() => new PluginRegistry(root, api, '1.0.0'), /Unsupported/);
  write([{ ...plugin, actions: [{ id: 'execute' }] }]); assert.throws(() => new PluginRegistry(root, api, '1.0.0'), /Unsupported/);
  write([{ ...plugin, coreCompatibility: { ...plugin.coreCompatibility, pluginApiVersion: 99 } }]); assert.throws(() => new PluginRegistry(root, api, '1.0.0'), /Incompatible/);
  write([plugin]); writeFileSync(join(root, 'plugins/example/source.json'), 'tampered'); assert.throws(() => new PluginRegistry(root, api, '1.0.0'), /changed/);
});

// Compile the copied layout, not the source-tree layout: access.ts imports Core
// modules relative to app/apps/api exactly as in a generated product.
test('copied product host compiles with its inventoried Core modules', t => {
  const checkout = resolve(import.meta.dirname, '../..');
  const source = join(checkout, stable.core);
  const root = mkdtempSync(join(tmpdir(), 'orbit-host-layout-'));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  const app = join(root, 'app');
  mkdirSync(join(app, 'apps'), { recursive: true });
  cpSync(join(source, 'scaffold/api'), join(app, 'apps/api'), { recursive: true });
  const manifest = JSON.parse(readFileSync(join(source, 'scaffold/product-manifest.json'), 'utf8'));
  for (const path of Object.keys(manifest.sourceFiles)) {
    mkdirSync(join(app, path, '..'), { recursive: true });
    cpSync(join(source, path), join(app, path));
  }
  const modules = join(checkout, stable.forge, 'node_modules');
  execFileSync(process.execPath, [join(modules, 'typescript/bin/tsc'), '-p', join(app, 'apps/api/tsconfig.json'), '--baseUrl', modules, '--typeRoots', join(modules, '@types')], { stdio: 'pipe' });
  const compiled = join(app, 'apps/api/dist/apps/api/src/access.js');
  assert.match(readFileSync(compiled, 'utf8'), /privileges\.js/);
  execFileSync(process.execPath, ['-e', 'const host = require(process.argv[1]); if (typeof host.authenticate !== "function") process.exit(1)', compiled], { stdio: 'pipe' });
});

test('host bootstrap provisions one ROOT transactionally and does not promote an existing account', async () => {
  const { bootstrapRoot } = await import(`../../${stable.core}/scaffold/api/src/access.ts`);
  const calls = []; let root = false;
  const client = { async query(sql, args) { calls.push([sql, args]); if (sql.startsWith('SELECT 1')) return { rowCount: root ? 1 : 0 }; if (sql.startsWith('INSERT')) root = true; return { rowCount: 1 }; }, release() {} };
  const db = { async connect() { return client; } };
  const env = { ORBIT_ROOT_NAME: 'Root', ORBIT_ROOT_EMAIL: 'ROOT@example.test', ORBIT_ROOT_PASSWORD: 'fixture-password' };
  await bootstrapRoot(db, env); await bootstrapRoot(db, env);
  const inserts = calls.filter(([sql]) => sql.startsWith('INSERT'));
  assert.equal(inserts.length, 1); assert.equal(inserts[0][1][2], 'root@example.test');
  assert.notEqual(inserts[0][1][4], env.ORBIT_ROOT_PASSWORD);
  assert.ok(calls.some(([sql]) => sql === 'COMMIT'));
  await assert.rejects(bootstrapRoot(db, { ORBIT_ROOT_NAME: 'Root' }), /Incomplete/);
  const conflictCalls = [];
  const conflictDb = { async connect() { return { async query(sql) { conflictCalls.push(sql); if (sql.startsWith('SELECT 1')) return { rowCount: 0 }; if (sql.startsWith('INSERT')) throw new Error('email already exists'); return { rowCount: 0 }; }, release() {} }; } };
  await assert.rejects(bootstrapRoot(conflictDb, env), /email already exists/);
  assert.ok(conflictCalls.includes('ROLLBACK'));
  assert.ok(!conflictCalls.some(sql => /^UPDATE host_users/.test(sql))); 
});

test('host login, session simulation and logout preserve ROOT actor and restrict writes', async () => {
  const { login, authenticate, allowed, logout } = await import(`../../${stable.core}/scaffold/api/src/access.ts`);
  const { scryptSync, createHash } = await import('node:crypto');
  const salt = '0123456789abcdef0123456789abcdef', hash = scryptSync('fixture-password', salt, 64).toString('hex');
  let digest = '', revoked = false;
  const db = { async query(sql, args) {
    if (sql.includes('FROM host_users WHERE email')) return { rows: args[0] === 'root@example.test' ? [{ id: 'root', password_salt: salt, password_hash: hash }] : [] };
    if (sql.startsWith('INSERT INTO host_sessions')) { digest = args[0]; return { rows: [] }; }
    if (sql.startsWith('UPDATE host_sessions')) { revoked = args[0] === digest; return { rows: [] }; }
    if (sql.includes('FROM host_sessions')) return { rows: !revoked && args[0] === digest ? [{ actor_id: 'root', is_root: true, permissions: [] }] : [] };
    if (sql.includes('FROM host_roles')) return { rows: args[0] === 'new-role' ? [{ id: 'new-role', name: 'Novo papel', permissions: ['boards.read', 'boards.write'] }] : [] };
    throw new Error('unexpected query');
  } };
  assert.equal(await login(db, 'missing@example.test', 'wrong'), null);
  assert.equal(await login(db, 'root@example.test', 'wrong'), null);
  const token = await login(db, 'ROOT@example.test', 'fixture-password');
  assert.ok(token); assert.equal(digest, createHash('sha256').update(token).digest('hex'));
  const simulated = await authenticate(db, `Bearer ${token}`, 'new-role');
  assert.equal(simulated.actorId, 'root'); assert.equal(simulated.simulation.mode, 'read_only_demo');
  assert.equal(allowed(simulated, 'boards.read', 'GET'), true); assert.equal(allowed(simulated, 'boards.write', 'POST'), false);
  assert.equal(await authenticate(db, `Bearer ${token}`, 'unknown'), null);
  assert.equal(await authenticate(db, undefined, undefined), null);
  assert.equal(await authenticate(db, `Bearer ${token}`, ''), null);
  assert.equal(allowed(simulated, 'boards.read', 'DELETE'), false);
  assert.equal(allowed(simulated, 'access.manage', 'GET'), false);
  await logout(db, `Bearer ${token}`); assert.equal(await authenticate(db, `Bearer ${token}`, undefined), null);
});

test('home keeps the session in memory and displays collapsed demo context', () => {
  const page = readFileSync(new URL(`../../${stable.core}/scaffold/web/app/page.tsx`, import.meta.url), 'utf8');
  assert.match(page, /useState\(''\)/); assert.doesNotMatch(page, /localStorage|sessionStorage/);
  assert.match(page, /<details><summary>Contexto de demonstração/); assert.match(page, /\/auth\/logout/);
  assert.match(page, /roles\.map/); assert.doesNotMatch(page, /<footer|<dialog/);
});
