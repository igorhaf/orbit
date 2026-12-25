import {createHash} from 'node:crypto';
import {execFileSync,spawn} from 'node:child_process';
import {readFileSync} from 'node:fs';
import {createRequire} from 'node:module';
import {resolve} from 'node:path';
import {safePath} from './shared.mjs';

const hash = value => createHash('sha256').update(value).digest('hex');
const ignored = /(?:^|\/)(?:node_modules|data|backups?|sessions?|\.git|\.next[^/]*|dist|coverage|\.orbit\/(?:local|cache))(?:\/|$)|(?:^|\/)\.env(?:\.|$)|\.(?:pem|key|enc)$/;
export const verificationFileInScope = (path, scopes) => Boolean(path && !ignored.test(path) && scopes.some(scope => path === scope || path.startsWith(`${scope}/`)));

export function getVerificationSnapshot(root, scopes) {
  const paths = execFileSync('git', ['ls-files', '--cached', '--others', '--exclude-standard', '-z'], { cwd: root, encoding: 'utf8', maxBuffer: 16 * 1024 * 1024 }).split('\0').filter(path => verificationFileInScope(path, scopes));
  const environment = Object.fromEntries(Object.entries(process.env).filter(([key]) => key !== 'ORBIT_WORKSPACE_SUPERVISOR_PARENT_PID' && /^(?:ORBIT_|TEST_|SMTP_|NODE_ENV$|TZ$|LANG$|CI$|DATABASE_URL$|JWT_SECRET$)/.test(key)).sort(([a], [b]) => a.localeCompare(b)));
  const state = createHash('sha256').update(JSON.stringify({ node: process.version, platform: process.platform, architecture: process.arch, environment: hash(JSON.stringify(environment)) }));
  for (const path of [...new Set(paths)].sort()) {
    state.update(path);
    try { state.update(readFileSync(safePath(root, path))); } catch (error) { if (error.code !== 'ENOENT') throw error; state.update('<deleted>'); }
  }
  return state.digest('hex');
}

// Older receipts omit impactDigest. Their original keys remain readable for audits.
export function verificationKey(check, command, snapshot, impactDigest) {
  return hash(JSON.stringify({ id: check.id, command, cwd: check.cwd,
    environment: check.env || {}, impactDigest, snapshot }));
}

export function verificationCommand(check, root, config) {
  const command = [...check.command];
  // npm exec may fetch a missing executable. Resolve the installed compiler only.
  if (command[0] === 'npm' && command[1] === 'exec' && command.includes('tsc')) {
    const runtime = config.runtimes.find(item => check.cwd === item.app || check.cwd.startsWith(`${item.app}/`));
    if (!runtime) throw new Error(`No runtime for compiler check ${check.id}`);
    const require = createRequire(resolve(root, runtime.app, 'package.json'));
    return [process.execPath, require.resolve('typescript/bin/tsc'), ...command.slice(command.indexOf('tsc') + 1)];
  }
  if (command[0] === 'node') command[0] = process.execPath;
  return command;
}

export function verificationScopes(config, check) {
  const runtime = config.runtimes.find(item => check.id.startsWith(`${item.id}:`));
  return runtime ? [runtime.app, 'docs/architecture/value', 'tools/orbit/architecture/value-gate.mjs', 'packages', 'orbit.workspace.json', 'tools/orbit/verify.mjs', 'tools/orbit/catalog.mjs', 'tools/orbit/product-contracts.mjs', 'tools/orbit/source-parser.mjs', 'tools/orbit/diff-analysis.mjs','tools/orbit/verification-runtime.mjs','tools/orbit/dependency-cycles.mjs','tools/orbit/knowledge-impact.mjs','tools/orbit/impact-evidence.mjs'] : ['tools/orbit', 'docs/architecture/value', 'scripts', 'packages', 'orbit.workspace.json', 'package.json', ...config.runtimes.map(item => item.app)];
}

export function milestoneChecks(impactChecks, runtimes, { focused = false } = {}) {
  const checks = impactChecks.filter(check => focused
    ? !check.id.includes(':api:unit')
    : !check.id.includes(':api:unit') && (!check.id.includes(':unit:affected') || check.id.includes(':web:unit:affected')));
  for (const runtime of runtimes) {
    const app = runtime.app;
    if (!focused) checks.push({ id: `${runtime.id}:api:unit`, cwd: `${app}/apps/api`, command: ['npm', 'test'], reason: 'Milestone: API unit and plugin contract suite.' });
    for (const part of ['api', 'web']) checks.push({ id: `${runtime.id}:${part}:typecheck`, cwd: `${app}/apps/${part}`, command: ['npm', 'exec', '--', 'tsc', '--noEmit', '--incremental', 'false', '-p', 'tsconfig.json'], reason: 'Milestone: isolated runtime compilation.' });
    checks.push({ id: `${runtime.id}:lint`, cwd: app, command: ['npm', 'run', 'lint'], reason: 'Milestone: source conventions and zero warnings.' });
  }
  return [...new Map(checks.map(check => [check.id, check])).values()];
}

export function run(command, cwd, timeout = 300_000, environment = {}) {
  return new Promise(done => {
    const start = Date.now();
    const child = spawn(command[0], command.slice(1), { cwd, shell: false, env: { ...process.env, ...environment }, stdio: ['ignore', 'pipe', 'pipe'], detached: process.platform !== 'win32' });
    let output = '', timedOut = false, finished = false;
    const finish = (exitCode, error) => {
      if (finished) return;
      finished = true; clearTimeout(timer);
      done({ exitCode, elapsedMs: Date.now() - start, timedOut, ...(error ? { error } : {}), output });
    };
    const timer = setTimeout(() => { timedOut = true; try { process.kill(-child.pid, 'SIGKILL'); } catch { child.kill('SIGKILL'); } }, timeout);
    for (const stream of [child.stdout, child.stderr]) stream.on('data', data => { if (output.length < 300_000) output += data.toString().slice(0, 300_000 - output.length); });
    child.on('error', error => finish(null, error.message));
    child.on('close', code => finish(code));
  });
}
