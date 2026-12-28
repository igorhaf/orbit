import { access, lstat, mkdir, open, readFile, realpath } from 'node:fs/promises';
import { execFileSync, spawn } from 'node:child_process';
import { parseEnv } from 'node:util';
import { dirname, join, relative, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { originalRoots, stableRoots } from './stable-sources.mjs';
import { loadComposition } from './composition-manifest.mjs';

const projectRoot = resolve(dirname(fileURLToPath(import.meta.url)), '../..');
const root = resolve(process.env.ORBIT_ROOT_DIR || projectRoot);
const configRoot = resolve(process.env.ORBIT_NATIVE_CONFIG_DIR || join(process.env.HOME || '/home/meada', '.config/orbit'));
const runtimes = {
  orbit: { manifestId: 'prod', configId: 'orbit', component: 'workspace' },
  'orbit-dev': { manifestId: 'dev', configId: 'orbit-dev', component: 'forge' },
  rumo: { manifestId: 'rumo', component: 'rumo', database: 'orbit_rumo' },
  'gastro-oceanica': { manifestId: 'gastro-oceanica', component: 'gastro-oceanica', database: 'orbit_gastro_oceanica' },
  safdoulas: { manifestId: 'safdoulas', configId: 'safdoulas' },
  suinda: { manifestId: 'suinda', configId: 'suinda' },
};

async function regularFile(path) {
  const stat = await lstat(path);
  if (!stat.isFile() || stat.isSymbolicLink()) throw new Error('Arquivo não é regular.');
  return readFile(path, 'utf8');
}

async function ensureBuildLock(path) {
  if (!path) return;
  const lockPath = resolve(path);
  await mkdir(dirname(lockPath), { recursive: true, mode: 0o700 });
  const handle = await open(lockPath, 'a', 0o600);
  await handle.close();
}

function inside(parent, child) {
  const path = relative(parent, child);
  return path !== '' && !path.startsWith(`..${sep}`) && path !== '..' && !resolve(child).startsWith(`${resolve(parent)}${sep}..`);
}

// systemd starts at the supervisor. Only the validated manifest selects the
// child's cwd. The historical runtime "dev" is the stable Forge host.
async function verifyHost(workspace, alias, appRoot) {
  if (!alias.component) return;
  const roots = stableRoots(workspace);
  const checkout = join(root, roots[alias.component]);
  if ((alias.database ? join(checkout, 'app') : checkout) !== appRoot) throw new Error('Runtime divergente.');
  if (roots === originalRoots && !alias.database) return;
  const composition = loadComposition(root);
  const component = composition.components.find(c => c.id === alias.component);
  if (component.runtime !== alias.manifestId || component.checkout !== roots[alias.component])
    throw new Error('Componente divergente.');
  const storage = resolve(root, '../orbit-repositories', component.id + '.git');
  const [top, common, branch] = execFileSync('/usr/bin/git', [
    '-c', 'core.fsmonitor=false', 'rev-parse', '--path-format=absolute',
    '--show-toplevel', '--git-common-dir', '--symbolic-full-name', 'HEAD',
  ], { cwd: appRoot, encoding: 'utf8', timeout: 4000, stdio: 'pipe',
    env: { PATH: '/usr/bin:/bin', GIT_CONFIG_GLOBAL: '/dev/null', GIT_CONFIG_NOSYSTEM: '1', GIT_OPTIONAL_LOCKS: '0' },
  }).trimEnd().split('\n');
  if (roots === originalRoots) {
    if (top !== root || branch !== 'refs/heads/main') throw new Error('Origem estável divergente.');
    return;
  }
  if (top !== checkout || common !== storage || await realpath(storage) !== storage ||
      branch !== 'refs/heads/' + component.branches.prod) throw new Error('Checkout estável divergente.');
}

// Repository dispatch is a private API setting. A parent shell may be running
// an isolated rehearsal with entirely different paths and project bindings.
async function repositoryEnvironment(component, kind, settings, env, mutablePath) {
  const mode = 'ORBIT_PRODUCT_REPOSITORY_DISPATCH';
  const context = 'ORBIT_REPOSITORY_CONTEXT_ROOT';
  const source = 'ORBIT_REPOSITORY_ROOT';
  const map = 'ORBIT_FORGE_CODEX_PROJECT_MAP';
  for (const key of [mode, context, source, map]) delete env[key];
  if (kind !== 'api') {
    delete env.ORBIT_API_ENV_FILE;
    return;
  }
  if (!component) return;
  if (settings.ORBIT_API_ENV_FILE !== undefined && settings.ORBIT_API_ENV_FILE !== mutablePath)
    throw new Error('Configuração da API de outro ambiente.');
  env.ORBIT_API_ENV_FILE = mutablePath;
  const enabled = settings[mode] === 'enabled';
  if (settings[mode] !== undefined && settings[mode] !== 'disabled' && !enabled)
    throw new Error('Modo de despacho inválido.');
  if (enabled) {
    const { layout } = await import('../../control/inventory.mjs');
    layout(root); // Require the main supervisor and its canonical repository storage.
  }
  env[mode] = enabled ? 'enabled' : 'disabled';
  const workspace = component === 'workspace';
  const key = workspace ? context : source;
  if (settings[workspace ? source : context] !== undefined || (workspace && settings[map] !== undefined))
    throw new Error('Configuração de despacho de outro produto.');
  if (!workspace && settings[map] !== undefined) env[map] = settings[map];
  if (!enabled && settings[key] === undefined) return;
  const expected = workspace ? join(root, 'workspace/data/repository-context') : root;
  if ((settings[key] !== undefined && settings[key] !== expected) || await realpath(expected) !== expected)
    throw new Error('Raiz de despacho divergente.');
  const info = await lstat(expected);
  if (!info.isDirectory() || (workspace && (info.uid !== process.getuid() || (info.mode & 0o077))))
    throw new Error('Diretório de despacho inválido.');
  env[key] = expected;
}

// Rumo and Gastro keep their private .env beside app/. Their web servers
// must not inherit API credentials, including those set by the parent shell.
async function productEnvironment(alias, runtime, kind, appRoot) {
  const dir = dirname(appRoot);
  const file = join(dir, '.env');
  const info = await lstat(file);
  if (!info.isFile() || info.uid !== process.getuid() || info.nlink !== 1 || (info.mode & 0o077))
    throw new Error('Arquivo privado inválido.');
  execFileSync('/usr/bin/git', ['-c', 'core.fsmonitor=false', 'check-ignore', '--quiet', '--', '.env'], {
    cwd: dir, stdio: 'pipe', timeout: 4000,
    env: { PATH: '/usr/bin:/bin', GIT_CONFIG_GLOBAL: '/dev/null', GIT_CONFIG_NOSYSTEM: '1', GIT_OPTIONAL_LOCKS: '0' },
  });
  const config = parseEnv(await regularFile(file));
  const db = new URL(config.DATABASE_URL);
  const expected = {
    ORBIT_PRODUCT: alias.component, ORBIT_STAGE: 'prod', ORBIT_NATIVE_ROOT: appRoot,
    ORBIT_DEVELOPMENT_ROOT: appRoot, ORBIT_API_ENV_FILE: file,
    API_PORT: String(runtime.apiPort), ORBIT_API_PROXY_URL: 'http://127.0.0.1:' + runtime.apiPort,
    WEB_ORIGIN: 'http://localhost:' + runtime.webPort, ORBIT_PRODUCT_REPOSITORY_DISPATCH: 'disabled',
  };
  if (!['postgres:', 'postgresql:'].includes(db.protocol) || !['127.0.0.1', 'localhost', '[::1]'].includes(db.hostname) ||
      db.pathname !== '/' + alias.database || db.search || db.hash ||
      Object.entries(expected).some(([key, value]) => config[key] !== undefined && config[key] !== value) ||
      ['ORBIT_REPOSITORY_ROOT', 'ORBIT_REPOSITORY_CONTEXT_ROOT', 'ORBIT_FORGE_CODEX_PROJECT_MAP'].some(key => key in config))
    throw new Error('Configuração de produto divergente.');
  const theme = config.THEME || 'light';
  if (!['light', 'dark', 'terroso'].includes(theme) || !['', '/api'].includes(config.NEXT_PUBLIC_API_URL ?? ''))
    throw new Error('Configuração da web inválida.');
  const shared = { ORBIT_PRODUCT: alias.component, ORBIT_STAGE: 'prod', ORBIT_ENV: 'development',
    WEB_ORIGIN: expected.WEB_ORIGIN, THEME: theme, NEXT_PUBLIC_ORBIT_THEME: theme };
  if (kind === 'web') {
    // Next loads these files after spawn, independently of the child env.
    for (const name of ['.env', '.env.local', '.env.development', '.env.development.local']) {
      try { await lstat(join(appRoot, 'apps/web', name)); }
      catch (error) { if (error.code === 'ENOENT') continue; throw error; }
      throw new Error('Configuração paralela da web.');
    }
    return { ...shared, WEB_HOSTNAME: '127.0.0.1', PORT: String(runtime.webPort),
      NEXT_PUBLIC_API_URL: config.NEXT_PUBLIC_API_URL ?? '', NEXT_TELEMETRY_DISABLED: '1' };
  }
  return { ...config, ...expected, ...shared };
}

async function hostEnvironment(alias, kind) {
  const envDir = resolve(configRoot, 'environments', alias.configId);
  const settingsPath = resolve(envDir, `${kind}.json`);
  if (!inside(envDir, settingsPath)) throw new Error('Arquivo de configuração fora do runtime.');
  const settings = JSON.parse(await regularFile(settingsPath));
  if (typeof settings.mutableEnvFile !== 'string') throw new Error('Configuração mutável não definida.');
  const mutablePath = resolve(settings.mutableEnvFile);
  if (!inside(envDir, mutablePath) || await realpath(envDir) !== envDir ||
      await realpath(mutablePath) !== mutablePath || mutablePath !== join(envDir, kind + '.env'))
    throw new Error('Arquivo de ambiente fora do runtime.');
  const mutable = parseEnv(await regularFile(mutablePath));
  const configured = { ...settings.environment, ...mutable, ...settings.overrides };
  const env = { ...process.env, ...configured };
  for (const value of Object.values(env)) if (typeof value !== 'string') throw new Error('Configuração inválida.');
  await repositoryEnvironment(alias.component, kind, configured, env, mutablePath);
  return env;
}

async function prepare(id, kind) {
  const alias = Object.hasOwn(runtimes, id) && runtimes[id];
  if (!alias || !['api', 'web'].includes(kind)) throw new Error('Informe um runtime e componente autorizados.');
  const workspace = JSON.parse(await regularFile(join(root, 'orbit.workspace.json')));
  const runtime = workspace.runtimes?.find(item => item.id === alias.manifestId);
  if (!runtime || typeof runtime.app !== 'string' || !Number.isInteger(runtime.apiPort) || !Number.isInteger(runtime.webPort)) throw new Error('Manifesto Orbita não contém o runtime autorizado.');
  const appRoot = resolve(root, runtime.app);
  if (!inside(root, appRoot) || await realpath(appRoot) !== appRoot || !(await lstat(appRoot)).isDirectory())
    throw new Error('Diretório de aplicação inválido.');
  await verifyHost(workspace, alias, appRoot);

  const env = alias.database ? await productEnvironment(alias, runtime, kind, appRoot) :
    await hostEnvironment(alias, kind);

  env.NODE_ENV = 'development';
  env.PATH = `${dirname(process.execPath)}:/home/meada/.local/bin:/usr/local/bin:/usr/bin:/bin`;
  env.HOME = process.env.HOME || '/home/meada';
  env.NODE_OPTIONS = `--max-old-space-size=${kind === 'web' ? '1536' : '1024'}`;
  env.CIRCLE_NODE_TOTAL = '2';
  env.API_PORT = String(runtime.apiPort);
  env.API_HOST = '127.0.0.1';
  env.ORBIT_API_PROXY_URL = `http://127.0.0.1:${runtime.apiPort}`;
  env.API_URL = `http://127.0.0.1:${runtime.apiPort}`;
  const cwd = join(appRoot, 'apps', kind);
  if (await realpath(cwd) !== cwd || !(await lstat(cwd)).isDirectory()) throw new Error('Diretório de execução inválido.');
  let args;
  if (kind === 'web') args = [join(appRoot, 'node_modules/next/dist/bin/next'), 'dev', '--turbopack', '--hostname', '127.0.0.1', '--port', String(runtime.webPort)];
  else {
    try { await access(join(cwd, 'dev-watch.mjs')); args = ['dev-watch.mjs']; }
    catch { await access(join(cwd, 'dist/main.js')); args = ['--watch', 'dist/main.js']; }
  }
  const executable = resolve(cwd, args[0] === '--watch' ? args[1] : args[0]);
  const physical = await realpath(executable);
  if (!inside(appRoot, physical) || !(await lstat(physical)).isFile()) throw new Error('Executável fora do produto.');
  return { cwd, env, args };
}

async function main() {
  const [id, kind, mode] = process.argv.slice(2);
  const preview = mode === '--preview-unit';
  if (process.argv.length !== (mode === undefined ? 4 : 5) || (mode !== undefined && mode !== '--check' && !preview))
    throw new Error('Uso: run-native.mjs <runtime> <api|web> [--check|--preview-unit]');
  const prepared = await prepare(id, kind);
  if (mode === '--check') { console.log('Runtime Orbita e configuração privada válidos.'); return; }
  if (preview) {
    // Print a drop-in for review only. Clear the old unit's shared .env
    // before spawning the launcher. Never write to a systemd directory.
    if (!runtimes[id].database || root !== projectRoot ||
        ![root, process.execPath].every(path => /^\/[a-zA-Z0-9_./-]+$/.test(path))) throw new Error('Unidade inválida.');
    console.log(['[Service]', 'WorkingDirectory=' + root, 'EnvironmentFile=', 'Environment=',
      'UnsetEnvironment=ORBIT_ROOT_DIR ORBIT_NATIVE_CONFIG_DIR NODE_OPTIONS NODE_PATH',
      'ExecStart=', 'ExecStart=' + process.execPath + ' ' + join(root, 'tools/orbit/run-native.mjs') + ' ' + id + ' ' + kind].join('\n'));
    return;
  }
  await ensureBuildLock(prepared.env.ORBIT_DEV_BUILD_LOCK);
  const child = spawn(process.execPath, prepared.args, { cwd: prepared.cwd, env: prepared.env, stdio: 'inherit' });
  let closing = false;
  for (const signal of ['SIGINT', 'SIGTERM']) process.on(signal, () => { closing = true; child.kill(signal); });
  child.once('error', () => { console.error('Não foi possível iniciar o processo nativo.'); process.exitCode = 1; });
  child.once('exit', (code, signal) => { process.exitCode = closing ? 0 : (code ?? (signal ? 1 : 0)); });
}

main().catch(() => { console.error('Inicialização interrompida: confira o manifesto Orbita, arquivos privados e executáveis nativos. Conteúdo das configurações omitido.'); process.exitCode = 1; });
