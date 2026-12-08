import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdtemp, mkdir, rm, stat, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import test from 'node:test';

const runner = resolve('tools/orbit/run-native.mjs');

async function fixture(t) {
  const root = await mkdtemp(join(tmpdir(), 'orbit-native-runner-'));
  t.after(() => rm(root, { recursive: true, force: true }));
  const app = join(root, 'workspace/app');
  const config = join(root, 'private/environments/orbit');
  await mkdir(join(app, 'apps/api'), { recursive: true });
  await mkdir(config, { recursive: true });
  await writeFile(join(app, 'apps/api/dev-watch.mjs'), '');
  await writeFile(join(root, 'orbit.workspace.json'), JSON.stringify({ runtimes: [{ id: 'prod', app: 'workspace/app', webPort: 3000, apiPort: 4000 }] }));
  await writeFile(join(config, 'api.env'), 'DATABASE_URL=postgresql://local/fixture\n');
  await writeFile(join(config, 'api.json'), JSON.stringify({ mutableEnvFile: join(config, 'api.env'), overrides: { API_PORT: '9999' } }));
  const env = { ...process.env, HOME: root, ORBIT_ROOT_DIR: root, ORBIT_NATIVE_CONFIG_DIR: join(root, 'private') };
  return { root, config, env };
}

test('validates an allowlisted runtime from the Orbita manifest and private config', async t => {
  const fixtureData = await fixture(t);
  const result = spawnSync(process.execPath, [runner, 'orbit', 'api', '--check'], { env: fixtureData.env, encoding: 'utf8' });
  assert.equal(result.status, 0, result.stderr);
  assert.match(result.stdout, /configuração privada válidos/);
});

test('rejects retired or unknown runtime identifiers', async t => {
  const fixtureData = await fixture(t);
  const result = spawnSync(process.execPath, [runner, 'control', 'api', '--check'], { env: fixtureData.env, encoding: 'utf8' });
  assert.equal(result.status, 1);
  assert.doesNotMatch(result.stderr, /DATABASE_URL|postgresql:\/\//);
});

test('rejects mutable environment files outside the runtime private directory', async t => {
  const fixtureData = await fixture(t);
  const outside = join(fixtureData.root, 'private/outside.env');
  await writeFile(outside, 'DATABASE_URL=postgresql://local/outside\n');
  await writeFile(join(fixtureData.config, 'api.json'), JSON.stringify({ mutableEnvFile: outside }));
  const result = spawnSync(process.execPath, [runner, 'orbit', 'api', '--check'], { env: fixtureData.env, encoding: 'utf8' });
  assert.equal(result.status, 1);
  assert.doesNotMatch(result.stderr, /postgresql:\/\/|outside/);
});

test('creates the configured dev build lock before starting the native API watcher', async t => {
  const fixtureData = await fixture(t);
  const lock = join(fixtureData.root, 'state/dev-locks/build.lock');
  fixtureData.env.ORBIT_DEV_BUILD_LOCK = lock;
  await writeFile(join(fixtureData.root, 'workspace/app/apps/api/dev-watch.mjs'), 'process.exit(0);');
  const result = spawnSync(process.execPath, [runner, 'orbit', 'api'], { env: fixtureData.env, encoding: 'utf8' });
  assert.equal(result.status, 0, result.stderr);
  assert.equal((await stat(lock)).isFile(), true);
});
