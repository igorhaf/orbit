import { access, lstat, mkdir, open, readFile } from 'node:fs/promises';
import { spawn } from 'node:child_process';
import { parseEnv } from 'node:util';
import { dirname, join, relative, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const projectRoot = resolve(dirname(fileURLToPath(import.meta.url)), '../..');
const root = resolve(process.env.ORBIT_ROOT_DIR || projectRoot);
const configRoot = resolve(process.env.ORBIT_NATIVE_CONFIG_DIR || join(process.env.HOME || '/home/meada', '.config/orbit'));
const runtimes = {
  orbit: { manifestId: 'prod', configId: 'orbit' },
  'orbit-dev': { manifestId: 'dev', configId: 'orbit-dev' },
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

async function prepare(id, kind) {
  const alias = runtimes[id];
  if (!alias || !['api', 'web'].includes(kind)) throw new Error('Informe um runtime e componente autorizados.');
  const workspace = JSON.parse(await regularFile(join(root, 'orbit.workspace.json')));
  const runtime = workspace.runtimes?.find(item => item.id === alias.manifestId);
  if (!runtime || typeof runtime.app !== 'string' || !Number.isInteger(runtime.apiPort) || !Number.isInteger(runtime.webPort)) throw new Error('Manifesto Orbita não contém o runtime autorizado.');
  const appRoot = resolve(root, runtime.app);
  if (!inside(root, appRoot) || !(await lstat(appRoot)).isDirectory()) throw new Error('Diretório do runtime fora do monorepo.');

  const envDir = resolve(configRoot, 'environments', alias.configId);
  const settingsPath = resolve(envDir, `${kind}.json`);
  if (!inside(envDir, settingsPath)) throw new Error('Arquivo de configuração fora do runtime.');
  const settings = JSON.parse(await regularFile(settingsPath));
  if (typeof settings.mutableEnvFile !== 'string') throw new Error('Configuração mutável não definida.');
  const mutablePath = resolve(settings.mutableEnvFile);
  if (!inside(envDir, mutablePath)) throw new Error('Arquivo de ambiente fora do runtime.');
  const mutable = parseEnv(await regularFile(mutablePath));
  const env = { ...process.env, ...settings.environment, ...mutable, ...settings.overrides };
  for (const value of Object.values(env)) if (typeof value !== 'string') throw new Error('Configuração inválida.');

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
  let args;
  if (kind === 'web') args = [join(appRoot, 'node_modules/next/dist/bin/next'), 'dev', '--turbopack', '--hostname', '127.0.0.1', '--port', String(runtime.webPort)];
  else {
    try { await access(join(cwd, 'dev-watch.mjs')); args = ['dev-watch.mjs']; }
    catch { await access(join(cwd, 'dist/main.js')); args = ['--watch', 'dist/main.js']; }
  }
  return { cwd, env, args };
}

async function main() {
  const [id, kind, mode] = process.argv.slice(2);
  if (process.argv.length !== (mode === '--check' ? 5 : 4) || (mode !== undefined && mode !== '--check')) throw new Error('Uso: run-native.mjs <runtime> <api|web> [--check]');
  const prepared = await prepare(id, kind);
  if (mode === '--check') { console.log('Runtime Orbita e configuração privada válidos.'); return; }
  await ensureBuildLock(prepared.env.ORBIT_DEV_BUILD_LOCK);
  const child = spawn(process.execPath, prepared.args, { cwd: prepared.cwd, env: prepared.env, stdio: 'inherit' });
  let closing = false;
  for (const signal of ['SIGINT', 'SIGTERM']) process.on(signal, () => { closing = true; child.kill(signal); });
  child.once('error', () => { console.error('Não foi possível iniciar o processo nativo.'); process.exitCode = 1; });
  child.once('exit', (code, signal) => { process.exitCode = closing ? 0 : (code ?? (signal ? 1 : 0)); });
}

main().catch(() => { console.error('Inicialização interrompida: confira o manifesto Orbita, arquivos privados e executáveis nativos. Conteúdo das configurações omitido.'); process.exitCode = 1; });
