import test from 'node:test';
import assert from 'node:assert/strict';
import { cpSync, mkdtempSync, mkdirSync, readFileSync, rmSync, symlinkSync, writeFileSync, existsSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { resolve, dirname } from 'node:path';
import { execFileSync } from 'node:child_process';
import { createRequire } from 'node:module';
import { createHash } from 'node:crypto';
import { dependencyClosure, execute, isReusableFile, rewriteImportSpecifiers, safePath } from './generate.mjs';
import { coreApprovalSnapshot, writeCoreApproval } from './core-scaffold.mjs';

const repository = resolve(import.meta.dirname, '../..');
const require = createRequire(resolve(repository, 'forge/app/package.json'));
const ts = require('typescript');

test('product generation fails closed without an approved Core scaffold', async () => {
  const context = fixture();
  try {
    for (const args of [['product', 'academy'], ['product', 'academy', '--write']]) {
      await assert.rejects(() => execute('generate', args, context), /Evidência de aprovação Core ausente ou inválida/);
    }
    assert.equal(existsSync(resolve(context.root, 'products/academy')), false);
  } finally { context.cleanup(); }
});

function fixture() {
  const root = mkdtempSync(resolve(tmpdir(), 'orbit-generator-'));
  const write = (path, contents) => { mkdirSync(dirname(resolve(root, path)), { recursive: true }); writeFileSync(resolve(root, path), contents); };
  write('package.json', JSON.stringify({ name: 'orbit-fixture', private: true }));
  write('forge/app/package.json', JSON.stringify({ name: 'orbit', private: true, scripts: { 'orbit:rebuild-dev': 'node scripts/orbit-rebuild-dev.mjs' }, workspaces: ['apps/*'] }));
  write('forge/app/package-lock.json', JSON.stringify({ name: 'orbit', lockfileVersion: 3, packages: { '': { name: 'orbit', workspaces: ['apps/*'] } } }));
  write('forge/app/orbit.shared-lock.json', JSON.stringify({ schemaVersion: 1, runtime: 'dev', packages: [] }));
  write('forge/app/apps/api/core-version.json', JSON.stringify({ version: '1.0.0', pluginApiVersion: 1 }));
  write('forge/app/apps/api/sql/migrations/065_rbac_core.sql', "ALTER TABLE users ADD COLUMN is_root boolean NOT NULL DEFAULT false;\nUPDATE users SET is_root=true WHERE email='example@example.test';\nCREATE TABLE access_roles(id text PRIMARY KEY);\n");
  write('forge/app/apps/api/src/plugins/example.ts', `import type { PluginDefinition } from './contract';
export const boardView: PluginDefinition = {id:'board-view', name:'Board', version:'1.0.0'};
export const workspaces: PluginDefinition = {id:'workspaces', name:'Workspaces', version:'1.0.0', dependencies:['board-view']};
export const external: PluginDefinition = {id:'external', name:'External', version:'1.0.0'};
export const codexIde: PluginDefinition = {id:'codex-ide', name:'Codex IDE', version:'1.0.0'};
export const softwareDevelopment: PluginDefinition = {id:'software-development', name:'Software development', version:'1.0.0'};
export const codeToolBundle: PluginDefinition = {id:'code-tool-bundle', name:'Code tool bundle', version:'1.0.0', dependencies:['codex-ide']};
`);
  write('forge/app/apps/api/src/plugins/contract.ts', 'export type PluginDefinition = Record<string, unknown>;');
  write('forge/app/apps/api/src/orbit-architecture.ts', "export const orbitContextRuntime='dev';\nexport const policy='fixture';\n");
  write('forge/app/.orbit/orbit.yaml', 'product:\n  name: Orbit\n');
  write('forge/app/apps/api/src/main.ts', "import { boardView, workspaces, external, codexIde, softwareDevelopment, codeToolBundle } from './plugins/example'; const registry = { register(plugin:unknown) {} }; registry.register(boardView); registry.register(workspaces); registry.register(external); registry.register(codexIde); registry.register(softwareDevelopment); registry.register(codeToolBundle);");
  write('forge/app/.env.example', 'DATABASE_URL=old\nAPI_PORT=4001\nJWT_SECRET=\n');
  write('forge/app/.env', 'SECRET=do-not-copy');
  write('forge/app/data/secret.json', 'do-not-copy');
  write('forge/app/docs/PLANO-SAFDOULAS.md', 'do-not-copy');
  write('forge/app/apps/web/components/shared.tsx', 'export const Original = true;');
  write('canonical/ui.tsx', 'export const Canonical = true;');
  cpSync(resolve(root, 'forge/app'), resolve(root, 'workspace/app'), { recursive: true, filter: source => !source.includes('/node_modules') });
  write('workspace/app/orbit.shared-lock.json', JSON.stringify({ schemaVersion: 1, runtime: 'prod', packages: [] }));
  write('workspace/app/apps/api/src/orbit-architecture.ts', "export const orbitContextRuntime='prod';\nexport const policy='workspace fixture';\n");
  execFileSync('git', ['init', '-q'], { cwd: root });
  execFileSync('git', ['add', '.'], { cwd: root });
  execFileSync('git', ['-c', 'user.name=Test', '-c', 'user.email=test@example.test', 'commit', '-qm', 'fixture'], { cwd: root });
  mkdirSync(resolve(root, 'forge/app/node_modules'), { recursive: true });
  symlinkSync(dirname(require.resolve('typescript/package.json')), resolve(root, 'forge/app/node_modules/typescript'), 'dir');
  const config = { runtimes: [{ id: 'dev', app: 'forge/app', webPort: 3001, apiPort: 4001 }, { id: 'prod', app: 'workspace/app', webPort: 3000, apiPort: 4000 }], sharedPackages: [{ id: 'ui', path: 'canonical', version: '1.0.0', files: [{ source: 'ui.tsx', target: 'apps/web/components/shared.tsx' }] }] };
  write('canonical/package.json', JSON.stringify({ name: 'ui', version: '1.0.0', orbit: { files: config.sharedPackages[0].files } }));
  cpSync(resolve(repository, 'packages/orbit-core'), resolve(root, 'packages/orbit-core'), { recursive: true, filter: source => !source.includes('/node_modules') });
  write('packages/orbit-ui/package.json', '{}');
  write('tools/orbit/catalog.mjs', '// fixture');
  write('scripts/verify-plugin-compatibility.mjs', '// fixture');
  const manifest = JSON.parse(readFileSync(resolve(root, 'packages/orbit-core/scaffold/product-manifest.json'), 'utf8'));
  config.sharedPackages = [
    { id: '@orbit/core-source', path: 'packages/orbit-core', version: manifest.coreVersion },
    { id: '@orbit/ui-source', path: 'packages/orbit-ui', version: manifest.uiVersion },
  ];
  write('orbit.workspace.json', JSON.stringify(config));
  write('packages/orbit-core/core-version.json', JSON.stringify(manifest.coreApiVersion));
  return { root, config, write, cleanup() { rmSync(root, { recursive: true, force: true }); } };
}

test('dependency closure orders parents, rejects unknown references and cycles', () => {
  assert.deepEqual(dependencyClosure(['child'], [{ id: 'base' }, { id: 'child', dependencies: ['base'] }]), ['base', 'child']);
  assert.throws(() => dependencyClosure(['missing'], []), /inexistente/);
  assert.throws(() => dependencyClosure(['a'], [{ id: 'a', dependencies: ['b'] }, { id: 'b', dependencies: ['a'] }]), /Ciclo/);
});

test('reusable source excludes runtime data, secrets and client-specific artifacts', () => {
  for (const path of ['.env', '.env.local', 'apps/api/.env.production', 'data/a.json', 'node_modules/a.js', 'tools/dev-runtime/runtime/orbit.yml', 'apps/web/.next/a.js', 'docs/PLANO-SAFDOULAS.md', '.orbit/sessions/session.json']) assert.equal(isReusableFile(path), false, path);
  assert.equal(isReusableFile('.env.example'), true);
  assert.equal(isReusableFile('apps/web/components/ui.tsx'), true);
});

test('safe paths reject traversal, absolute destinations and symlink ancestors', () => {
  const root = mkdtempSync(resolve(tmpdir(), 'orbit-paths-'));
  try {
    symlinkSync(tmpdir(), resolve(root, 'link'), 'dir');
    for (const path of ['../escape', '/tmp/escape', '.git/config', 'link/escape']) assert.throws(() => safePath(root, path));
    assert.equal(safePath(root, 'products/demo'), resolve(root, 'products/demo'));
  } finally { rmSync(root, { recursive: true, force: true }); }
});

test('approved Core scaffold produces a plan and a physical product without runtime copies', async () => {
  const context = fixture();
  try {
    writeCoreApproval(context.root, coreApprovalSnapshot(context.root, context.config));
    const plan = await execute('generate', ['product', 'academy', '--dry-run'], context);
    assert.equal(plan.mode, 'plan');
    assert.equal(plan.profile.basedOn, 'core');
    assert.deepEqual(plan.profile.plugins.enabled, []);
    await assert.rejects(() => execute('generate', ['product', 'other', '--plugins', 'board-view'], context), /adapter de metadados ausente/);
    assert.equal(existsSync(resolve(context.root, plan.destination)), false);
    const result = await execute('generate', ['product', 'academy', '--write'], context);
    const base = resolve(context.root, result.destination);
    for (const path of ['app/apps/api/src/access.ts', 'app/apps/web/app/page.tsx', 'app/src/access/privileges.ts', 'app/src/access/environment-inventory-auth.ts', 'app/plugins/manifest.json', 'generation.manifest.json']) assert.ok(existsSync(resolve(base, path)), path);
    assert.equal(existsSync(resolve(base, 'app/apps/api/src/orbit-architecture.ts')), false);
    assert.equal(existsSync(resolve(base, 'app/.env')), false);
    assert.match(readFileSync(resolve(base, 'app/apps/api/src/access.ts'), 'utf8'), /\.\.\/\.\.\/\.\.\/src\/access\/privileges/);
    assert.match(readFileSync(resolve(base, '.env.example'), 'utf8'), /orbit_academy/);
    assert.match(readFileSync(resolve(base, '.env.example'), 'utf8'), /^ORBIT_RUNTIME_INVENTORY_SECRET=$/m);
    assert.equal(JSON.parse(readFileSync(resolve(base, 'app/apps/api/core-host-version.json'), 'utf8')).runtimeId,'academy');
    const app = resolve(base, 'app');
    const pkg = JSON.parse(readFileSync(resolve(app, 'package.json'), 'utf8'));
    assert.deepEqual(pkg.workspaces, ['apps/api', 'apps/web']);
    for (const workspace of pkg.workspaces) assert.ok(existsSync(resolve(app, workspace, 'package.json')));
    const api = JSON.parse(readFileSync(resolve(app, 'apps/api/package.json'), 'utf8'));
    const web = JSON.parse(readFileSync(resolve(app, 'apps/web/package.json'), 'utf8'));
    const tsconfig = JSON.parse(readFileSync(resolve(app, 'apps/api/tsconfig.json'), 'utf8'));
    const source = resolve(app, 'apps/api/src/main.ts');
    const output = resolve(app, 'apps/api', tsconfig.compilerOptions.outDir, source.slice(resolve(app, 'apps/api', tsconfig.compilerOptions.rootDir).length + 1).replace(/\.ts$/, '.js'));
    assert.equal(resolve(app, 'apps/api', api.scripts.start.replace(/^node /, '')), output);
    assert.match(api.scripts.build, /^tsc /);
    assert.equal(web.scripts.build, 'next build'); assert.equal(web.scripts.start, 'next start');
    assert.match(pkg.scripts['start:api'], /@orbit\/scaffold-api/);
    assert.match(pkg.scripts['start:web'], /@orbit\/scaffold-web/);
    const readme = readFileSync(resolve(app, 'README.md'), 'utf8');
    const migration = 'apps/api/sql/migrations/001_core_host.sql';
    assert.ok(existsSync(resolve(app, migration))); assert.ok(readme.includes(migration));
    assert.match(readme, /ON_ERROR_STOP=1/);
    const sql = readFileSync(resolve(app, migration), 'utf8');
    for (const table of ['host_users', 'host_roles', 'host_user_roles', 'host_role_permissions', 'host_sessions']) assert.match(sql, new RegExp(`CREATE TABLE ${table}\\s*\\(`));
    assert.equal(JSON.parse(readFileSync(resolve(base, 'generation.manifest.json'), 'utf8')).source.package, '@orbit/core-source');
    await assert.rejects(() => execute('generate', ['product', 'academy', '--write'], context), /já existe/);
  } finally { context.cleanup(); }
});

test('generation rejects stale approval, legacy bases, unsafe targets and development plugins', async () => {
  const context = fixture();
  try {
    writeCoreApproval(context.root, coreApprovalSnapshot(context.root, context.config));
    for (const base of ['dev', 'prod']) await assert.rejects(() => execute('generate', ['product', 'academy', '--base', base], context), /base de produto autorizada/);
    await assert.rejects(() => execute('generate', ['product', 'academy', '--target', '../escape'], context), /Caminho/);
    await assert.rejects(() => execute('generate', ['product', 'academy', '--web-port', '3001'], context), /Porta/);
    for (const plugin of ['codex-ide', 'software-development', 'code-tool-bundle']) await assert.rejects(() => execute('generate', ['product', 'academy', '--plugins', plugin], context), /sem desenvolvimento de código/);
    context.write('forge/app/apps/api/src/changed.ts', '// stale');
    await assert.rejects(() => execute('generate', ['product', 'academy', '--write'], context), /desatualizada/);
    assert.equal(existsSync(resolve(context.root, 'products/academy')), false);
  } finally { context.cleanup(); }
});

test('child plugin declares parent dependency and stub rejects production', async () => {
  const context = fixture();
  try {
    const result = await execute('generate', ['plugin', 'academy-extension', '--extends', 'workspaces', '--write'], context);
    assert.deepEqual(result.dependencies, ['workspaces']);
    const definition = readFileSync(resolve(context.root, result.destination, 'definition.ts'), 'utf8');
    assert.match(definition, /parentPlugin: "workspaces"/);
    const source = readFileSync(resolve(context.root, result.destination, 'adapter.ts'), 'utf8');
    // Check the generated plugin against the actual Orbit SDK without writing into an app.
    const virtualDirectory = resolve(repository, 'forge/app/apps/api/src/plugins/__generator_contract__');
    const virtualFiles = new Map([[resolve(virtualDirectory, 'definition.ts'), definition], [resolve(virtualDirectory, 'adapter.ts'), source]]);
    const configPath = resolve(repository, 'forge/app/apps/api/tsconfig.json');
    const config = ts.parseJsonConfigFileContent(ts.readConfigFile(configPath, ts.sys.readFile).config, ts.sys, dirname(configPath));
    const compilerOptions = { ...config.options, incremental: false, noEmit: true };
    const host = ts.createCompilerHost(compilerOptions);
    const originalRead = host.readFile.bind(host), originalExists = host.fileExists.bind(host), originalSource = host.getSourceFile.bind(host), originalDirectoryExists = host.directoryExists.bind(host);
    host.fileExists = path => virtualFiles.has(path) || originalExists(path);
    host.readFile = path => virtualFiles.get(path) ?? originalRead(path);
    host.directoryExists = path => path === virtualDirectory || originalDirectoryExists(path);
    host.getSourceFile = (path, languageVersion, onError, shouldCreateNewSourceFile) => virtualFiles.has(path) ? ts.createSourceFile(path, virtualFiles.get(path), languageVersion, true) : originalSource(path, languageVersion, onError, shouldCreateNewSourceFile);
    const program = ts.createProgram([resolve(virtualDirectory, 'definition.ts')], compilerOptions, host);
    const diagnostics = ts.getPreEmitDiagnostics(program).filter(diagnostic => diagnostic.file && virtualFiles.has(diagnostic.file.fileName));
    assert.deepEqual(diagnostics.map(diagnostic => ts.flattenDiagnosticMessageText(diagnostic.messageText, '\n')), []);
    const js = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.CommonJS } }).outputText;
    const exports = {};
    new Function('exports', 'process', js)(exports, { env: {} });
    assert.deepEqual(exports.exampleAdapter({ mode: 'example', text: 'hello' }), { example: true, text: 'hello' });
    assert.throws(() => exports.exampleAdapter({ text: 'hello' }), /mode=example/);
    const production = {};
    new Function('exports', 'process', js)(production, { env: { NODE_ENV: 'production' } });
    assert.throws(() => production.exampleAdapter({ mode: 'example', text: 'hello' }), /produção/);
    assert.equal(result.registered, false);
  } finally { context.cleanup(); }
});

test('import codemod changes module positions while preserving text and supports safe rollback', async () => {
  const context = fixture();
  try {
    const path = 'forge/app/apps/api/src/consumer.ts';
    const original = `import { x } from 'old-module';\nexport { x } from 'old-module';\nconst text = 'old-module';\nconst lazy = import('old-module');\n// old-module\n`;
    context.write(path, original);
    const result = await execute('migrate', ['imports', '--from', 'old-module', '--to', 'new-module', '--files', path, '--write'], context);
    assert.equal(result.changes[0].replacements, 3);
    const modified = readFileSync(resolve(context.root, path), 'utf8');
    assert.match(modified, /const text = 'old-module'/);
    assert.match(modified, /from 'new-module'/);
    const id = result.backup.split('/').at(-1);
    await execute('migrate', ['rollback', '--id', id, '--write'], context);
    assert.equal(readFileSync(resolve(context.root, path), 'utf8'), original);
    await assert.rejects(() => execute('migrate', ['rollback', '--id', id, '--write'], context), /hash mudou/);
  } finally { context.cleanup(); }
});

test('import parser refuses syntax errors and does not rewrite ordinary literals', () => {
  assert.throws(() => rewriteImportSpecifiers(ts, 'import {', 'bad.ts', 'a', 'b'), /segurança/);
  const { contents, count } = rewriteImportSpecifiers(ts, "const x = 'a';", 'ok.ts', 'a', 'b');
  assert.equal(count, 0); assert.equal(contents, "const x = 'a';");
});
