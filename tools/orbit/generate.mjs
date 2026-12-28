import { createHash } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { existsSync, lstatSync, mkdirSync, readFileSync, readdirSync, realpathSync, renameSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, extname, isAbsolute, relative, resolve, sep } from 'node:path';
import { createRequire } from 'node:module';
import { packageSnapshot } from './shared.mjs';
import { requireCoreApproval, validateScaffoldManifest } from './core-scaffold.mjs';
import { reviewedSharedKnowledge } from './knowledge-reconciliation.mjs';
import {readDomainModel,modeledPluginFiles} from './domain-model.mjs';

const identifier = /^[a-z][a-z0-9]*(?:[._-][a-z0-9]+)*$/;
const slugPattern = /^[a-z][a-z0-9]*(?:-[a-z0-9]+)*$/;
const codeDevelopmentPluginIds = new Set(['software-development', 'codex-ide', 'local-tools']);
const sha = value => createHash('sha256').update(value).digest('hex');
const json = value => JSON.stringify(value, null, 2) + '\n';
const defaultProductName = id => id.split('-').map(part => part[0].toLocaleUpperCase('pt-BR') + part.slice(1)).join(' ');
const scaffoldKnowledgeReference = 'shared/scaffold-inventory';
const pluginKnowledgeReference = 'shared/plugin-generation-template';

function options(args) {
  const positionals = [], flags = {};
  for (let i = 0; i < args.length; i++) {
    const arg = args[i];
    if (!arg.startsWith('--')) { positionals.push(arg); continue; }
    const [key, ...inline] = arg.slice(2).split('=');
    if (['write', 'dry-run'].includes(key)) flags[key] = true;
    else {
      const value = inline.length ? inline.join('=') : args[++i];
      if (!value || value.startsWith('--')) throw new Error(`Valor obrigatório para --${key}.`);
      flags[key] = value;
    }
  }
  if (flags.write && flags['dry-run']) throw new Error('Escolha --write ou --dry-run.');
  return { positionals, flags };
}

function assertFlags(flags, allowed) {
  for (const key of Object.keys(flags)) if (!['write', 'dry-run', ...allowed].includes(key)) throw new Error(`Opção desconhecida: --${key}.`);
}

export function safePath(root, path) {
  if (typeof path !== 'string' || !path || isAbsolute(path) || path.includes('\\') || path.split('/').some(part => part === '..' || part === '.git')) throw new Error(`Caminho relativo inválido: ${path}`);
  const base = realpathSync(root), target = resolve(base, path);
  if (target === base || !target.startsWith(base + sep)) throw new Error('O destino precisa estar dentro do repositório.');
  let part = base;
  for (const segment of relative(base, target).split(sep)) {
    part = resolve(part, segment);
    if (existsSync(part) && lstatSync(part).isSymbolicLink()) throw new Error(`Links simbólicos não são destinos/fontes autorizados: ${path}`);
  }
  return target;
}

export function scaffoldKnowledge(root, manifestPath, requestedReference) {
  const knowledge = reviewedSharedKnowledge(root, [manifestPath], requestedReference, scaffoldKnowledgeReference);
  return knowledge.status === 'current' ? { ...knowledge, catalog: knowledge.sources[0] } : knowledge;
}

export function pluginTemplateKnowledge(root, runtimeCoreVersion, requestedReference) {
  const paths = ['tools/orbit/generate.mjs', 'packages/orbit-core/core-version.json', 'packages/orbit-core/src/plugins/contract.ts'];
  const knowledge = reviewedSharedKnowledge(root, paths, requestedReference, pluginKnowledgeReference);
  if (knowledge.status !== 'current') return knowledge;
  const canonical = JSON.parse(readFileSync(safePath(root, paths[1]), 'utf8'));
  if (canonical.version !== runtimeCoreVersion.version || canonical.pluginApiVersion !== runtimeCoreVersion.pluginApiVersion) throw new Error('Versão do contrato Core do plugin diverge da fonte canônica revisada pelo OKE.');
  return { ...knowledge, coreApiVersion: { version: canonical.version, pluginApiVersion: canonical.pluginApiVersion } };
}

async function runtimeCatalog(context, runtime) {
  const { catalogRuntime } = await import('./catalog.mjs');
  const entry = await catalogRuntime(context.root, runtime, undefined, { cache: false });
  if (!Array.isArray(entry.plugins) || !entry.plugins.length) throw new Error(`Catálogo de plugins vazio em ${runtime.id}.`);
  const fatal = (entry.diagnostics || []).filter(item => item.severity === 'error');
  if (fatal.length) throw new Error(`Catálogo inválido em ${runtime.id}: ${fatal.map(item => item.message || item.code).join('; ')}`);
  return entry;
}

export function dependencyClosure(selected, plugins) {
  const byId = new Map(plugins.map(plugin => [plugin.id, plugin]));
  const active = new Set(), done = new Set();
  function visit(id) {
    if (done.has(id)) return;
    if (active.has(id)) throw new Error(`Ciclo de dependências envolvendo ${id}.`);
    const plugin = byId.get(id);
    if (!plugin) throw new Error(`Plugin/dependência inexistente: ${id}.`);
    active.add(id);
    for (const dependency of plugin.dependencies || []) visit(typeof dependency === 'string' ? dependency : dependency.id);
    active.delete(id); done.add(id);
  }
  selected.forEach(visit);
  return [...done];
}

export function isReusableFile(path) {
  const parts = path.split('/');
  if (parts.some(part => ['node_modules', 'data', '.git', '.next', 'dist', 'backup', 'backups', '__pycache__'].includes(part))) return false;
  if (parts.some(part => /(?:safdoulas|suinda)/i.test(part))) return false;
  if (path.startsWith('.orbit/sessions/') || path.startsWith('.orbit/validations/') || path.startsWith('tools/dev-runtime/')) return false;
  if (path === 'orbit.shared-lock.json') return false;
  if (/^scripts\/(?:orbit-dev-manager|orbit-rebuild-dev|migrate-dev-host)\.mjs$/.test(path)) return false;
  if (/\.(?:tsbuildinfo|log|pid|backup|enc)$/.test(path) || /\.orbit-(?:dev-)?(?:restart|manager)/.test(path)) return false;
  return parts.every(part => !/^\.env(?:\.|$)/.test(part) || part === '.env.example');
}

function trackedSource(root, app) {
  safePath(root, app);
  const prefix = app.replace(/\/$/, '') + '/';
  const entries = execFileSync('git', ['ls-files', '-s', '-z', '--', prefix], { cwd: root, encoding: 'utf8' })
    .split('\0').filter(Boolean);
  const files = new Map();
  for (const entry of entries) {
    const [metadata, indexedPath] = entry.split('\t');
    if (!indexedPath?.startsWith(prefix)) continue;
    const path = indexedPath.slice(prefix.length);
    if (!isReusableFile(path)) continue;
    if (metadata.split(' ')[0] === '120000') throw new Error(`Fonte rastreada contém link simbólico: ${indexedPath}`);
    const absolute = safePath(root, `${app}/${path}`);
    if (!lstatSync(absolute).isFile()) throw new Error(`Fonte não é arquivo regular: ${app}/${path}`);
    if (!files.has(path)) files.set(path, readFileSync(absolute));
  }
  if (!files.has('package.json')) throw new Error(`A base ${app} precisa ter package.json rastreado no Git.`);
  return files;
}

function adaptBootstrapMigration(files, sourceApp) {
  const path = 'apps/api/sql/migrations/065_rbac_core.sql';
  if (!files.has(path)) return [];
  const original = files.get(path).toString();
  // Only this proven legacy statement is adapted, in a new product's copy.
  const legacyPromotion = /^UPDATE users SET is_root=true WHERE email='[^'\r\n]+@[^'\r\n]+';[ \t]*(?=\r?$)/gm;
  const matches = [...original.matchAll(legacyPromotion)];
  if (matches.length > 1) throw new Error('Migration de bootstrap contém múltiplas promoções literais; revise a base antes de gerar o produto.');
  if (!matches.length) return [];
  const replacement = original.replace(legacyPromotion, '-- ROOT is initialized explicitly by ensureBootstrapRoot; no account is promoted by this migration.');
  files.set(path, replacement);
  return [{ id: 'explicit-bootstrap-root', path: `app/${path}`, source: { path: `${sourceApp}/${path}`, sha256: sha(original) }, result: { sha256: sha(replacement) }, reason: 'New products initialize ROOT from explicit credentials through ensureBootstrapRoot.' }];
}

function adaptContextRuntime(files, sourceApp, id, productName, sharedPackages) {
  const path = files.has('apps/api/src/runtime-identity.ts') ? 'apps/api/src/runtime-identity.ts' : 'apps/api/src/orbit-architecture.ts';
  if (!files.has(path)) return [];
  if (sharedPackages.some(pkg => pkg.files.some(file => file.target === path))) throw new Error('A identidade de contexto é do runtime; separe-a da fonte compartilhada antes de gerar outro produto.');
  const original = files.get(path).toString();
  const runtimeDeclaration = /^export const orbitContextRuntime(?:\s*:\s*string)?\s*=\s*(['"])[^'"\r\n]+\1;[ \t]*(?=\r?$)/gm;
  const runtimeMatches = [...original.matchAll(runtimeDeclaration)];
  if (runtimeMatches.length > 1 || (!runtimeMatches.length && /\borbitContextRuntime\b/.test(original))) throw new Error('Identidade de contexto do runtime ambígua ou declaração não suportada.');
  const runtimeReplacement = `export const orbitContextRuntime: string=${JSON.stringify(id)};`;
  let transformed = runtimeMatches.length ? original.replace(runtimeDeclaration, runtimeReplacement) : runtimeReplacement + '\n' + original;
  const productDeclaration = /^export const orbitProductName\s*=\s*(['"])[^'"\r\n]+\1;[ \t]*(?=\r?$)/gm;
  const productMatches = [...transformed.matchAll(productDeclaration)];
  if (productMatches.length > 1 || (!productMatches.length && /\borbitProductName\b/.test(transformed))) throw new Error('Nome de exibição do produto ambíguo ou declaração não suportada.');
  const productReplacement = `export const orbitProductName=${JSON.stringify(productName)};`;
  if (productMatches.length) transformed = transformed.replace(productDeclaration, productReplacement);
  else transformed = transformed.replace(runtimeReplacement, match => `${match}\n${productReplacement}`);
  files.set(path, transformed);
  return [
    { id: 'context-runtime-identity', path: `app/${path}`, source: { path: `${sourceApp}/${path}`, sha256: sha(original) }, result: { sha256: sha(transformed) }, reason: 'Each product owns its context namespace; a generated product must not inherit DEV identity.' },
    { id: 'product-display-identity', path: `app/${path}`, source: { path: `${sourceApp}/${path}`, sha256: sha(original) }, result: { sha256: sha(transformed) }, reason: 'The generated product name identifies its ROOT simulation context and is host configuration.' },
  ];
}

function adaptAssistiveProjectConfig(files, sourceApp, productName) {
  const removed = [...files.keys()].filter(path => path.startsWith('.orbit/'));
  const sources = removed.map(path => ({ path: `${sourceApp}/${path}`, sha256: sha(files.get(path)) }));
  for (const path of removed) files.delete(path);
  const replacements = new Map([
    ['.orbit/orbit.yaml', `project:\n  name: ${JSON.stringify(productName)}\n  type: product\nplugins: [filesystem]\npermissions: [filesystem.read]\n`],
    ['.orbit/plugins/filesystem.yaml', `id: filesystem\nname: Project files\nactions: [read]\n`],
  ]);
  for (const [path, content] of replacements) files.set(path, Buffer.from(content));
  return [{ id: 'assistive-project-config', path: `app/.orbit`, source: sources, result: { files: [...replacements].map(([path, content]) => ({ path, sha256: sha(content) })) }, reason: 'Remove inherited software-development agents, skills, rules, knowledge and execution defaults; keep only a product-scoped filesystem.read profile.' }];
}

function reservePorts(root, config, flags) {
  const used = new Set();
  const existing = [];
  const products = resolve(root, 'products');
  if (existsSync(products) && !lstatSync(products).isSymbolicLink()) {
    for (const entry of readdirSync(products, { withFileTypes: true })) {
      if (!entry.isDirectory() || entry.isSymbolicLink()) continue;
      const profile = resolve(products, entry.name, 'product.profile.json');
      if (existsSync(profile)) {
        if (lstatSync(profile).isSymbolicLink()) throw new Error('Perfil de produto por link simbólico não é autorizado.');
        existing.push(JSON.parse(readFileSync(profile, 'utf8')));
      }
    }
  }
  for (const item of [...(config.runtimes || []), ...(config.products || []), ...existing]) {
    for (const value of [item.webPort, item.apiPort, item.ports?.web, item.ports?.api]) if (value) used.add(Number(value));
  }
  const reservations = config.portReservations ?? [];
  if (!Array.isArray(reservations)) throw new Error('portReservations precisa ser uma lista.');
  const reserved = new Set();
  for (const reservation of reservations) {
    const { port, owner } = reservation || {};
    if (!Number.isInteger(port) || port < 1024 || port > 65535 || typeof owner !== 'string' || !owner.trim())
      throw new Error('Reserva de porta inválida no workspace.');
    if (reserved.has(port) || used.has(port)) throw new Error(`Porta reservada duplicada ou em uso: ${port}.`);
    reserved.add(port);
    used.add(port);
  }
  const take = (flag, first) => {
    let value = flag === undefined ? first : Number(flag);
    if (flag === undefined) while (used.has(value)) value++;
    if (!Number.isInteger(value) || value < 1024 || value > 65535 || used.has(value)) throw new Error(`Porta inválida ou reservada: ${flag ?? value}.`);
    used.add(value); return value;
  };
  return { web: take(flags['web-port'], 3010), api: take(flags['api-port'], 4010) };
}

function productEnvironment(source, profile, destination) {
  const databaseUrl = new URL('postgresql://127.0.0.1:5432');
  databaseUrl.username = profile.database.name;
  databaseUrl.password = 'CHANGE_ME';
  databaseUrl.pathname = `/${profile.database.name}`;
  const values = {
    DATABASE_URL: databaseUrl.href,
    API_PORT: profile.ports.api, PORT: profile.ports.web,
    WEB_ORIGIN: `http://localhost:${profile.ports.web}`,
    ORBIT_API_PROXY_URL: `http://127.0.0.1:${profile.ports.api}`,
    ORBIT_NATIVE_ROOT: resolve(destination, 'app'), ORBIT_DEVELOPMENT_ROOT: resolve(destination, 'app'),
    NEXT_PUBLIC_API_URL: '', ORBIT_RUNTIME_INVENTORY_SECRET: '', THEME: profile.theme, NEXT_PUBLIC_ORBIT_THEME: profile.theme,
  };
  let content = source || '';
  for (const [key, value] of Object.entries(values)) {
    const line = `${key}=${value}`;
    const pattern = new RegExp(`^${key}=.*$`, 'm');
    content = pattern.test(content) ? content.replace(pattern, line) : content + '\n' + line;
  }
  return content.replace(/^# Instância de desenvolvimento:.*\n# A cópia principal.*\n/m, '') + '\n';
}

function nativeRunner() {
  return `import { spawn } from 'node:child_process';
import { readFileSync } from 'node:fs';
const profile = JSON.parse(readFileSync(new URL('./product.profile.json', import.meta.url), 'utf8'));
if (!process.env.DATABASE_URL || !process.env.JWT_SECRET || process.env.JWT_SECRET.length < 32) throw new Error('Configure DATABASE_URL e JWT_SECRET com pelo menos 32 caracteres em .env antes de iniciar.');
const database = new URL(process.env.DATABASE_URL);
if (decodeURIComponent(database.pathname.slice(1)) !== profile.database.name) throw new Error('DATABASE_URL aponta para outro produto.');
if (database.password === 'CHANGE_ME') throw new Error('Configure credenciais próprias do banco.');
const cwd = new URL('./app/', import.meta.url);
const children = [];
let stopping = false;
function stop(code = 0) { if (stopping) return; stopping = true; for (const child of children) { try { if (process.platform === 'win32') child.kill('SIGTERM'); else if (child.pid) process.kill(-child.pid, 'SIGTERM'); } catch { /* O processo pode ter encerrado. */ } } process.exitCode = code; }
for (const name of ['api', 'web']) {
  const env = { ...process.env, API_PORT: String(profile.ports.api), PORT: String(profile.ports.web), WEB_ORIGIN: 'http://localhost:' + profile.ports.web, ORBIT_API_PROXY_URL: 'http://127.0.0.1:' + profile.ports.api, THEME: profile.theme, NEXT_PUBLIC_ORBIT_THEME: profile.theme };
  const child = spawn(process.platform === 'win32' ? 'npm.cmd' : 'npm', ['run', 'dev', '-w', 'apps/' + name], { cwd, env, stdio: 'inherit', detached: process.platform !== 'win32' });
  children.push(child);
  child.on('error', error => { console.error(error.message); stop(1); });
  child.on('exit', code => { if (!stopping) stop(code || 1); });
}
process.on('SIGINT', () => stop()); process.on('SIGTERM', () => stop());
`;
}

function applyProfileScript() {
  return `import { createRequire } from 'node:module';
import { readFileSync } from 'node:fs';
const profile = JSON.parse(readFileSync(new URL('./product.profile.json', import.meta.url), 'utf8'));
const codeDevelopmentPlugins = ['codex-ide', 'software-development'];
if (profile.aiPolicy !== 'assistive-only' || profile.aiCodeDevelopment !== false) throw new Error('Perfil inválido: produtos gerados permitem somente IA assistiva.');
if (!Array.isArray(profile.plugins?.enabled) || !Array.isArray(profile.plugins?.disabled) || profile.plugins.enabled.some(id => codeDevelopmentPlugins.includes(id))) throw new Error('Perfil inválido: plugins de desenvolvimento de código não podem ser habilitados neste produto.');
const enabled = [...new Set(profile.plugins.enabled)];
const disabled = [...new Set([...profile.plugins.disabled, ...codeDevelopmentPlugins])].filter(id => !enabled.includes(id));
if (!process.argv.includes('--write')) { console.log(JSON.stringify({database:profile.database.name, enabled, disabled}, null, 2)); process.exit(0); }
if (!process.env.DATABASE_URL || decodeURIComponent(new URL(process.env.DATABASE_URL).pathname.slice(1)) !== profile.database.name) throw new Error('DATABASE_URL precisa apontar para o banco isolado declarado no perfil.');
const require = createRequire(new URL('./app/package.json', import.meta.url));
const { Client } = require('pg');
const client = new Client({connectionString:process.env.DATABASE_URL});
await client.connect();
try {
  await client.query('BEGIN');
  for (const [isEnabled, ids] of [[true, enabled], [false, disabled]]) for (const id of ids) await client.query('INSERT INTO plugin_settings(plugin_id,enabled) VALUES($1,$2) ON CONFLICT(plugin_id) DO UPDATE SET enabled=EXCLUDED.enabled,updated_at=now()', [id, isEnabled]);
  await client.query('COMMIT'); console.log('Perfil aplicado. Inicie a aplicação após configurar o banco.');
} catch (error) { await client.query('ROLLBACK'); throw error; } finally { await client.end(); }
`;
}

function databaseScript() {
  return `import { spawnSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
const profile = JSON.parse(readFileSync(new URL('./product.profile.json', import.meta.url), 'utf8'));
const operation = process.argv[2];
if (!['migrate', 'seed', 'prepare'].includes(operation)) throw new Error('Use database.mjs migrate, seed ou prepare.');
if (!process.env.DATABASE_URL || decodeURIComponent(new URL(process.env.DATABASE_URL).pathname.slice(1)) !== profile.database.name) throw new Error('DATABASE_URL precisa apontar para o banco isolado declarado no perfil.');
for (const step of operation === 'prepare' ? ['migrate', 'seed'] : [operation]) {
  const result = spawnSync(process.platform === 'win32' ? 'npm.cmd' : 'npm', ['run', 'db:' + step, '-w', 'apps/api'], { cwd: new URL('./app/', import.meta.url), env: process.env, stdio: 'inherit' });
  if (result.error) throw result.error;
  if (result.status !== 0) process.exit(result.status || 1);
}
`;
}

function writeNewTree(destination, files) {
  if (existsSync(destination)) throw new Error(`Destino já existe; nenhum arquivo sobrescrito: ${destination}`);
  const temporary = destination + `.generating-${process.pid}-${Date.now()}`;
  mkdirSync(dirname(destination), { recursive: true });
  mkdirSync(temporary);
  try {
    for (const [path, value] of files) {
      const target = safePath(temporary, path);
      mkdirSync(dirname(target), { recursive: true }); writeFileSync(target, value, { flag: 'wx' });
    }
    if (existsSync(destination)) throw new Error('Destino foi criado durante a geração.');
    renameSync(temporary, destination);
  } catch (error) { rmSync(temporary, { recursive: true, force: true }); throw error; }
}

async function product(args, context) {
  const { positionals, flags } = options(args);
  assertFlags(flags, ['target', 'name', 'plugins', 'web-port', 'api-port', 'theme', 'base', 'knowledge-record']);
  const [id] = positionals;
  if (positionals.length !== 1 || !slugPattern.test(id || '') || id.length > 48) throw new Error('Use generate product <slug> [--base core] [--plugins id,id] [--write].');
  if (flags.base && flags.base !== 'core') throw new Error('A base de produto autorizada é core.');
  const productName = flags.name === undefined ? defaultProductName(id) : flags.name.trim();
  if (!productName || Array.from(productName).length > 80 || /[\u0000-\u001f\u007f]/u.test(productName)) throw new Error('--name precisa conter de 1 a 80 caracteres sem controles.');
  const configured = [...(context.config.runtimes || []), ...(context.config.products || [])];
  if (configured.some(item => item.id === id)) throw new Error(`ID de produto já configurado no workspace: ${id}.`);
  const destinationPath = flags.target || `products/${id}`;
  const destination = safePath(context.root, destinationPath);
  const normalized = relative(realpathSync(context.root), destination).split(sep).join('/');
  for (const path of ['.orbit', 'control', 'tools', ...configured.map(item => item.app).filter(Boolean), ...(context.config.sharedPackages || []).map(item => item.path)]) {
    const reserved = relative(realpathSync(context.root), safePath(context.root, path)).split(sep).join('/');
    if (normalized === reserved || normalized.startsWith(reserved + '/') || reserved.startsWith(normalized + '/')) throw new Error(`Destino reservado para runtime, pacote ou ferramentas do workspace: ${destinationPath}.`);
  }
  if (existsSync(destination)) throw new Error(`Destino já existe: ${destinationPath}.`);
  const ports = reservePorts(context.root, context.config, flags);
  const theme = flags.theme || 'dark';
  if (!['dark', 'light'].includes(theme)) throw new Error('--theme precisa ser dark ou light.');
  const approval = requireCoreApproval(context.root, context.config);
  const core = context.config.sharedPackages.find(item => item.id === '@orbit/core-source');
  const ui = context.config.sharedPackages.find(item => item.id === '@orbit/ui-source');
  const forge = context.config.runtimes.find(item => item.id === 'dev');
  if (!core || !ui || !forge) throw new Error('Core, UI ou Forge não configurado.');
  const scaffold = safePath(context.root, `${core.path}/scaffold`);
  const definition = JSON.parse(readFileSync(safePath(context.root, `${core.path}/scaffold/product-manifest.json`), 'utf8'));
  const inventory = validateScaffoldManifest(scaffold, definition, { coreVersion: core.version, uiVersion: ui.version, coreApiVersion: approval.versions.coreApi });
  const knowledge = scaffoldKnowledge(context.root, `${core.path}/scaffold/product-manifest.json`, flags['knowledge-record']);
  if (!definition.sourceFiles || !Object.keys(inventory.sourceFiles).length) throw new Error('Inventário de módulos Core ausente.');
  const catalog = await runtimeCatalog(context, forge);
  const selected = flags.plugins === undefined || flags.plugins === 'none' ? [] : flags.plugins.split(',');
  if (selected.some(item => !identifier.test(item))) throw new Error('Lista de plugins inválida.');
  const enabled = dependencyClosure(selected, catalog.plugins);
  const restricted = enabled.filter(plugin => codeDevelopmentPluginIds.has(plugin));
  if (restricted.length) throw new Error(`Produtos gerados permitem IA assistiva, sem desenvolvimento de código. Plugins não permitidos: ${restricted.join(', ')}.`);
  const files = new Map();
  for (const path of Object.keys(inventory.files)) {
    const target = path.startsWith('api/') ? `app/apps/api/${path.slice(4)}` : path.startsWith('web/') ? `app/apps/web/${path.slice(4)}` : `app/${path}`;
    files.set(target, readFileSync(safePath(context.root, `${core.path}/scaffold/${path}`)));
  }
  for (const path of Object.keys(inventory.sourceFiles)) files.set(`app/${path}`, readFileSync(safePath(context.root, `${core.path}/${path}`)));
  // Copy only physical catalog sources, never a runtime tree or symlinks.
  function copyPlugin(path, target) {
    const absolute = safePath(context.root, path);
    const stat = lstatSync(absolute);
    if (stat.isSymbolicLink()) throw new Error(`Link simbólico em plugin: ${path}`);
    if (stat.isDirectory()) {
      for (const name of readdirSync(absolute).sort()) {
        if (['node_modules', '.git', 'dist', '.next'].includes(name) || name.startsWith('.env')) throw new Error(`Arquivo não autorizado em plugin: ${path}/${name}`);
        copyPlugin(`${path}/${name}`, `${target}/${name}`);
      }
    } else if (stat.isFile()) files.set(target, readFileSync(absolute));
    else throw new Error(`Fonte de plugin inválida: ${path}`);
  }
  const hostPlugins = [];
  for (const pluginId of enabled) {
    const plugin = catalog.plugins.find(item => item.id === pluginId);
    const adapterPath = `${forge.app}/apps/api/src/plugins/${pluginId}/core-host.json`;
    if (!existsSync(safePath(context.root, adapterPath))) throw new Error(`Plugin ${pluginId} incompatível com o host Core: adapter de metadados ausente.`);
    const adapter = JSON.parse(readFileSync(safePath(context.root, adapterPath), 'utf8'));
    if (adapter.format !== 1 || adapter.kind !== 'metadata' || adapter.id !== pluginId || adapter.version !== plugin.version || (plugin.actions || []).length || (plugin.services || []).length || (plugin.capabilities || []).length || (adapter.actions || []).length || (adapter.services || []).length || (adapter.capabilities || []).length) throw new Error(`Plugin ${pluginId} incompatível com o host Core: serviços, ações ou capacidades não são suportados.`);
    const compatibility = plugin.coreCompatibility;
    const version = approval.versions.coreApi.version;
    const cmp = (a, b) => { const x = a.split('.').map(Number), y = b.split('.').map(Number); return x[0]-y[0] || x[1]-y[1] || x[2]-y[2]; };
    if (!compatibility || !/^\d+\.\d+\.\d+$/.test(compatibility.minVersion || '') || !/^\d+\.\d+\.\d+$/.test(compatibility.maxExclusive || '') || compatibility.pluginApiVersion !== approval.versions.coreApi.pluginApiVersion || cmp(version, compatibility.minVersion) < 0 || cmp(version, compatibility.maxExclusive) >= 0) throw new Error(`Plugin ${pluginId} incompatível com a versão Core.`);
    const prefix = `${forge.app}/apps/api/src/`;
    if (!plugin.path?.startsWith(prefix)) throw new Error(`Fonte física do plugin inválida: ${pluginId}.`);
    const relativeSource = plugin.path.slice(prefix.length);
    const parts = relativeSource.split('/');
    const directory = parts[0] === 'plugins' && parts.length > 2 ? parts.slice(0, 2).join('/') : parts.length > 1 && parts[0] !== 'plugins' ? parts[0] : null;
    const source = directory ? `${prefix}${directory}` : plugin.path;
    copyPlugin(source, `app/plugins/${pluginId}/api/${directory || relativeSource}`);
    copyPlugin(adapterPath, `app/plugins/${pluginId}/core-host.json`);
    const web = `${forge.app}/apps/web/plugins/${pluginId}`;
    if (existsSync(safePath(context.root, web))) copyPlugin(web, `app/plugins/${pluginId}/web`);
    const physical = Object.fromEntries([...files].filter(([path]) => path.startsWith(`app/plugins/${pluginId}/`)).map(([path, bytes]) => [path.slice(4), sha(bytes)]));
    if (!Object.keys(physical).length) throw new Error(`Plugin ${pluginId} sem fonte física.`);
    hostPlugins.push({ id: plugin.id, name: plugin.name, parentPlugin: plugin.parentPlugin ?? null, version: plugin.version, dependencies: (plugin.dependencies || []).map(d => typeof d === 'string' ? d : d.id), coreCompatibility: compatibility, capabilities: plugin.capabilities || [], permissions: plugin.permissions || [], actions: plugin.actions || [], contributions: plugin.contributions || {}, kind: 'metadata', files: physical });
  }
  files.set('app/plugins/manifest.json', json({ format: 1, coreVersion: core.version, coreApiVersion: approval.versions.coreApi, plugins: hostPlugins }));
  files.set('app/apps/api/core-host-version.json', json({ runtimeId: id, coreVersion: core.version, coreApiVersion: approval.versions.coreApi }));
  const profile = { schemaVersion: 1, id, name: productName, app: `${destinationPath}/app`, basedOn: 'core', coreValidationEnvironment: 'core', theme, aiPolicy: 'assistive-only', aiCodeDevelopment: false, ports, database: { name: `orbit_${id.replaceAll('-', '_')}` }, plugins: { requested: selected, enabled, disabled: catalog.plugins.map(plugin => plugin.id).filter(plugin => !enabled.includes(plugin)).sort() } };
  files.set('product.profile.json', json(profile));
  const environment = productEnvironment('', profile, destination);
  files.set('.env.example', environment);
  files.set('app/.env.example', environment);
  const productReferences = {
    technology: ['apps/api/package.json', 'apps/web/package.json'],
    documentation: ['README.md', 'docs/README.md'],
    dependencies: ['apps/api/package.json', 'apps/web/package.json'],
    contracts: ['apps/api/src/plugins/contract.ts'],
    versions: ['package.json', 'apps/api/package.json', 'apps/web/package.json'],
  };
  const projectReferences = Object.fromEntries(Object.entries(productReferences).map(([kind, paths]) => [kind, paths.filter(path => files.has('app/' + path))]).filter(([, paths]) => paths.length));
  const referenceYaml = Object.keys(projectReferences).length ? `project_context:\n${Object.entries(projectReferences).map(([kind, paths]) => `  ${kind}: ${JSON.stringify(paths)}\n`).join('')}` : '';
  files.set('app/.orbit/orbit.yaml', `project:\n  name: ${JSON.stringify(productName)}\n  type: product\nplugins: [filesystem]\npermissions: [filesystem.read]\n${referenceYaml}`);
  files.set('app/.orbit/plugins/filesystem.yaml', 'id: filesystem\nname: Project files\nactions: [read]\n');
  files.set('README.md', `# ${productName}\n\nGerado do scaffold validado de @orbit/core-source. Configure banco, portas e credenciais próprios antes de iniciar o produto; o gerador não instala dependências, executa migrations ou inicia serviços.\n\nA simulação ROOT usa personas e dados sintéticos isolados para todos os papéis, inclusive papéis de plugins; rotas sem fixtures falham fechadas e a simulação permanece somente leitura. Revise a cobertura ao habilitar plugins.\n`);
  const manifest = { schemaVersion: 1, generator: 'orbit.generate.product', source: { package: core.id, version: core.version, commit: approval.commitBase, approvalFingerprint: approval.fingerprint, scaffoldFingerprint: inventory.fingerprint, knowledge }, plugins: enabled, profile: 'product.profile.json', files: [...files].map(([path, value]) => ({ path, sha256: sha(value) })) };
  files.set('generation.manifest.json', json(manifest));
  if (flags.write) writeNewTree(destination, files);
  return { command: 'generate product', mode: flags.write ? 'written' : 'plan', destination: destinationPath, profile, knowledge, writePaths: [...files.keys()].map(path => `${destinationPath}/${path}`), files: files.size, manifest: `${destinationPath}/generation.manifest.json` };
}

function pluginFiles(id, dependencies, parent, core, knowledge) {
  const variable = id.replace(/[^a-z0-9]/g, '_') + 'Plugin';
  const rule = { minVersion: core.version, maxExclusive: `${Number(core.version.split('.')[0]) + 1}.0.0`, pluginApiVersion: core.pluginApiVersion };
  const permission = `${id}.example`;
  const definition = `import { definePlugin } from '../sdk';
import { exampleAdapter } from './adapter';

export const ${variable} = definePlugin({
  id: ${JSON.stringify(id)}, name: ${JSON.stringify(id)}, version: '0.1.0', scope: 'workspace',
  coreCompatibility: ${JSON.stringify(rule)},
  ${parent ? `parentPlugin: ${JSON.stringify(parent)},
  ` : ''}dependencies: ${JSON.stringify(dependencies)},
  capabilities: [{ id: ${JSON.stringify(permission)}, name: 'Exemplo local explícito', permissions: [${JSON.stringify(permission)}] }],
  actions: [{ id: 'example', name: 'Executar exemplo local', permissions: [${JSON.stringify(permission)}], requiredCapabilities: [${JSON.stringify(permission)}],
    inputSchema: { type: 'object', additionalProperties: false, properties: { mode: { const: 'example' }, text: { type: 'string', maxLength: 200 } }, required: ['mode', 'text'] },
    outputSchema: { type: 'object', properties: { example: { const: true }, text: { type: 'string' } }, required: ['example', 'text'], additionalProperties: false },
    execute: async (input) => ({ type: 'json', label: 'Dados de exemplo', value: exampleAdapter(input) }),
  }],
});
`;
  const adapter = `/** Stub local: substitua por adaptador real e mantenha este contrato para testes. */
export function exampleAdapter(input: Record<string, unknown>): { example: true; text: string } {
  if (process.env.NODE_ENV === 'production') throw new Error('Stub de exemplo não pode executar em produção.');
  if (input.mode !== 'example' || typeof input.text !== 'string' || input.text.length > 200 || Object.keys(input).some(key => !['mode','text'].includes(key))) throw new Error('Stub exige mode=example e payload de contrato válido.');
  return { example: true, text: input.text };
}
`;
  return new Map([['definition.ts', definition], ['adapter.ts', adapter], ['contract.fixture.json', json({ input: { mode: 'example', text: 'Exemplo Orbit' }, output: { example: true, text: 'Exemplo Orbit' } })], ['plugin.manifest.json', json({ schemaVersion: 1, id, version: '0.1.0', parentPlugin: parent || null, dependencies, coreCompatibility: rule, permissions: [permission], registration: { export: variable, module: './definition', automatic: false }, adapter: { mode: 'example', production: false }, templateKnowledge: knowledge })], ['README.md', `# ${id}

Plugin ${parent ? `filho de ${parent}` : 'independente'} com contrato Orbit existente. O pai permanece desacoplado.

O gerador cria o esqueleto e não altera o registry. Importe ${variable} de ./definition no bootstrap do runtime e registre pelo PluginRegistry existente. Declare e conceda ${permission} pelo RBAC antes de expor a action. Acrescente migrations próprias quando houver persistência.

O adaptador só aceita mode=example e bloqueia NODE_ENV=production. A fixture é um contrato de desenvolvimento; implemente o adaptador real antes de ativar em produção. Registre e verifique dependências nos runtimes aplicáveis via catálogo/compatibilidade antes da entrega.
`]]);
}

async function plugin(args, context) {
  const { positionals, flags } = options(args);
  assertFlags(flags, ['runtime', 'extends', 'dependencies', 'knowledge-record', 'model', 'model-hash']);
  const [id] = positionals;
  if (positionals.length !== 1 || !identifier.test(id || '')) throw new Error('Use generate plugin <id> [--runtime dev] [--extends pai] [--write].');
  const runtimeId = flags.runtime || 'dev';
  let runtime = [...(context.config.runtimes || []), ...(context.config.products || [])].find(item => item.id === runtimeId);
  if (!runtime && slugPattern.test(runtimeId)) {
    const profilePath = safePath(context.root, `products/${runtimeId}/product.profile.json`);
    if (existsSync(profilePath)) {
      const profile = JSON.parse(readFileSync(profilePath, 'utf8'));
      if (profile.id !== runtimeId || typeof profile.app !== 'string') throw new Error('Perfil de produto inválido.');
      safePath(context.root, profile.app);
      runtime = { id: profile.id, app: profile.app };
    }
  }
  if (!runtime) throw new Error('Runtime desconhecido.');
  const catalog = await runtimeCatalog(context, runtime);
  if (catalog.plugins.some(item => item.id === id)) throw new Error(`Plugin já existe no runtime: ${id}.`);
  const parent = flags.extends;
  const dependencies = [...new Set([...(flags.dependencies || '').split(',').filter(Boolean), ...(parent ? [parent] : [])])];
  if (dependencies.includes(id)) throw new Error('Plugin não pode depender de si mesmo.');
  dependencyClosure(dependencies, catalog.plugins);
  const destinationPath = `${runtime.app}/apps/api/src/plugins/${id}`;
  const destination = safePath(context.root, destinationPath);
  if (existsSync(destination)) throw new Error(`Destino já existe: ${destinationPath}.`);
  const core = JSON.parse(readFileSync(safePath(context.root, `${runtime.app}/apps/api/core-version.json`), 'utf8'));
  if (!/^\d+\.\d+\.\d+$/.test(core.version) || !Number.isInteger(core.pluginApiVersion)) throw new Error('Contrato de core inválido.');
  const knowledge = pluginTemplateKnowledge(context.root, core, flags['knowledge-record']);
  const domain=flags.model?readDomainModel(context.root,flags.model,safePath(context.root,flags.model),id):null;
  if(flags['model-hash']&&(!domain||domain.source.sha256!==flags['model-hash']))throw new Error('O modelo de domínio mudou desde o planejamento.');
  const files = domain?modeledPluginFiles(id,dependencies,parent,core,knowledge,domain):pluginFiles(id, dependencies, parent, core, knowledge);
  if (flags.write) writeNewTree(destination, files);
  return { command: 'generate plugin', mode: flags.write ? 'written' : 'plan', runtime: runtime.id, destination: destinationPath, id, parentPlugin: parent || null, dependencies, knowledge, ...(domain?{model:domain.source}:{}), writePaths: [...files.keys()].map(path => `${destinationPath}/${path}`), files: [...files.keys()], registered: false };
}

function typescript(root) {
  const require = createRequire(resolve(root, 'forge/app/package.json'));
  try { return require('typescript'); } catch { throw new Error('O codemod exige TypeScript instalado na base forge/app.'); }
}

export function rewriteImportSpecifiers(ts, source, filename, from, to) {
  const tree = ts.createSourceFile(filename, source, ts.ScriptTarget.Latest, true, extname(filename) === '.tsx' ? ts.ScriptKind.TSX : ts.ScriptKind.TS);
  if (tree.parseDiagnostics?.length) throw new Error(`Fonte não pôde ser analisada com segurança: ${filename}`);
  const edits = [];
  const add = node => { if (node && ts.isStringLiteral(node) && node.text === from) edits.push({ start: node.getStart(tree) + 1, end: node.getEnd() - 1 }); };
  function visit(node) {
    if (ts.isImportDeclaration(node) || ts.isExportDeclaration(node)) add(node.moduleSpecifier);
    if (ts.isCallExpression(node) && (node.expression.kind === ts.SyntaxKind.ImportKeyword || ts.isIdentifier(node.expression) && node.expression.text === 'require') && node.arguments.length === 1) add(node.arguments[0]);
    ts.forEachChild(node, visit);
  }
  visit(tree);
  let output = source;
  for (const edit of edits.sort((a, b) => b.start - a.start)) output = output.slice(0, edit.start) + to + output.slice(edit.end);
  return { contents: output, count: edits.length };
}

async function migrate(args, context) {
  const [operation, ...rest] = args;
  if (operation === 'rollback') {
    const { positionals, flags } = options(rest);
    assertFlags(flags, ['id']);
    if (positionals.length || !/^[A-Za-z0-9-]+$/.test(flags.id || '')) throw new Error('Use migrate rollback --id <id-do-backup> [--write].');
    const directory = `.orbit/cache/migrations/${flags.id}`;
    const manifest = JSON.parse(readFileSync(safePath(context.root, `${directory}/migration.manifest.json`), 'utf8'));
    if (manifest.id !== flags.id || !Array.isArray(manifest.changes)) throw new Error('Manifesto de rollback inválido.');
    const changes = manifest.changes.map(change => {
      const target = safePath(context.root, change.path);
      const original = readFileSync(safePath(context.root, `${directory}/${change.path}`));
      const current = readFileSync(target);
      if (sha(original) !== change.before || sha(current) !== change.after) throw new Error(`Rollback recusado: hash mudou em ${change.path}.`);
      return { ...change, target, original, current };
    });
    if (flags.write) {
      const written = [];
      try {
        for (const change of changes) {
          if (sha(readFileSync(change.target)) !== change.after) throw new Error(`Fonte mudou antes do rollback: ${change.path}.`);
          writeFileSync(change.target, change.original); written.push(change);
        }
      } catch (error) {
        for (const change of written) if (sha(readFileSync(change.target)) === change.before) writeFileSync(change.target, change.current);
        throw error;
      }
    }
    return { command: 'migrate rollback', mode: flags.write ? 'written' : 'plan', id: flags.id, writePaths: changes.map(change => change.path), files: changes.map(change => change.path) };
  }
  if (operation !== 'imports') throw new Error('Use migrate imports --from módulo --to módulo --files caminho,caminho [--write].');
  const { positionals, flags } = options(rest);
  assertFlags(flags, ['from', 'to', 'files']);
  if (positionals.length || !flags.from || !flags.to || !flags.files) throw new Error('--from, --to e --files são obrigatórios.');
  if (flags.from === flags.to || /['"\r\n\\]/.test(flags.to)) throw new Error('Mapeamento de import inválido.');
  const paths = [...new Set(flags.files.split(',').filter(Boolean))];
  const ts = typescript(context.root), changes = [];
  for (const path of paths) {
    const fullPath = safePath(context.root, path);
    if (!/\.[cm]?[jt]sx?$/.test(path) || !lstatSync(fullPath).isFile()) throw new Error(`Fonte JS/TS inválida: ${path}.`);
    const original = readFileSync(fullPath, 'utf8');
    const { contents, count } = rewriteImportSpecifiers(ts, original, path, flags.from, flags.to);
    if (count) changes.push({ path, fullPath, original, contents, replacements: count, before: sha(original), after: sha(contents) });
  }
  const id = `imports-${new Date().toISOString().replace(/[:.]/g, '-')}-${process.pid}`;
  const backupPath = `.orbit/cache/migrations/${id}`;
  if (flags.write && changes.length) {
    // Revalidate every precondition before touching any source.
    for (const change of changes) if (sha(readFileSync(change.fullPath)) !== change.before) throw new Error(`Fonte mudou durante o plano: ${change.path}.`);
    const backup = safePath(context.root, backupPath);
    const backups = new Map(changes.map(change => [change.path, change.original]));
    backups.set('migration.manifest.json', json({ id, command: 'imports', from: flags.from, to: flags.to, changes: changes.map(({ path, before, after, replacements }) => ({ path, before, after, replacements })) }));
    writeNewTree(backup, backups);
    const written = [];
    try {
      for (const change of changes) { if (sha(readFileSync(change.fullPath)) !== change.before) throw new Error(`Fonte mudou antes da escrita: ${change.path}.`); writeFileSync(change.fullPath, change.contents); written.push(change); }
    } catch (error) { for (const change of written) if (sha(readFileSync(change.fullPath)) === change.after) writeFileSync(change.fullPath, change.original); throw error; }
  }
  return { command: 'migrate imports', mode: flags.write ? 'written' : 'plan', writePaths: changes.map(change => change.path), changes: changes.map(({ path, before, after, replacements }) => ({ path, before, after, replacements })), backup: flags.write && changes.length ? backupPath : null, next: 'Revise diff, execute verificação por impacto e preserve o backup para rollback.' };
}

export async function execute(command, args, context) {
  if (command === 'migrate') return migrate(args, context);
  if (command !== 'generate') throw new Error(`Comando não suportado: ${command}.`);
  const [kind, ...rest] = args;
  if (kind === 'product') return product(rest, context);
  if (kind === 'plugin') return plugin(rest, context);
  throw new Error('Use generate product <slug> ou generate plugin <id>.');
}
