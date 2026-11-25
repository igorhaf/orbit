import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createNativeDevPlan } from './native-dev.mjs';
import { loadRuntimeHostConfig } from './runtime-host-config.mjs';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '../..');
const workspace = JSON.parse(readFileSync(resolve(root, 'orbit.workspace.json'), 'utf8'));

function parseExample(runtime) {
  const text = readFileSync(resolve(root, runtime.app, '.env.example'), 'utf8');
  const values = new Map();
  for (const line of text.split(/\r?\n/)) {
    if (!line || line.startsWith('#')) continue;
    const separator = line.indexOf('=');
    if (separator < 1) continue;
    const key = line.slice(0, separator);
    values.set(key, [...(values.get(key) || []), line.slice(separator + 1)]);
  }
  return values;
}

test('six runtimes declare isolated database examples, matching endpoints and host identities', () => {
  const databaseNames = new Set();
  const ports = new Set();

  for (const runtime of workspace.runtimes) {
    const values = parseExample(runtime);
    const architecture = readFileSync(resolve(root, runtime.app, 'apps/api/src/orbit-architecture.ts'), 'utf8');
    const runtimeIdentity = architecture.match(/export\s+const\s+orbitContextRuntime\s*=\s*['"]([^'"]+)['"]/);
    assert.ok(runtimeIdentity, `${runtime.id} must declare orbitContextRuntime in host code`);
    assert.equal(runtimeIdentity[1], runtime.id, `${runtime.id} must not inherit another runtime identity`);

    const one = key => {
      assert.equal(values.get(key)?.length, 1, `${runtime.id} must declare exactly one ${key}`);
      return values.get(key)[0];
    };
    const databaseUrl = new URL(one('DATABASE_URL'));
    const databaseName = databaseUrl.pathname.slice(1);
    assert.ok(databaseName, `${runtime.id} must have a sample database name`);
    assert.ok(!databaseNames.has(databaseName), `database example ${databaseName} must be unique`);
    databaseNames.add(databaseName);

    const apiPort = String(runtime.apiPort);
    const webPort = String(runtime.webPort);
    assert.equal(one('API_PORT'), apiPort, `${runtime.id} API_PORT must match orbit.workspace.json`);
    assert.equal(one('PORT'), webPort, `${runtime.id} web PORT must match orbit.workspace.json`);
    assert.equal(one('WEB_ORIGIN'), `http://localhost:${webPort}`);
    assert.equal(one('API_PUBLIC_URL'), `http://localhost:${apiPort}`);
    assert.equal(one('ORBIT_API_PROXY_URL'), `http://127.0.0.1:${apiPort}`);
    assert.equal(one('ORBIT_NATIVE_ROOT'), resolve(root, runtime.app));
    assert.equal(one('ORBIT_DEVELOPMENT_ROOT'), resolve(root, runtime.app));

    for (const key of ['DROPBOX_REDIRECT_URI', 'GOOGLE_CALENDAR_REDIRECT_URI', 'MICROSOFT_REDIRECT_URI']) {
      const callback = values.get(key)?.[0];
      if (callback) assert.equal(new URL(callback).port, apiPort, `${runtime.id} ${key} must target its API port`);
    }

    for (const port of [runtime.webPort, runtime.apiPort]) {
      assert.ok(!ports.has(port), `port ${port} must be unique across runtimes`);
      ports.add(port);
    }
  }

  assert.equal(databaseNames.size, 6);
  assert.equal(ports.size, 12);
});

test('native web proxy fallbacks target each runtime API instead of another product', () => {
  for (const runtime of workspace.runtimes) {
    const config = readFileSync(resolve(root, runtime.app, 'apps/web/next.config.ts'), 'utf8');
    const proxyFallbacks = [...config.matchAll(/process\.env\.ORBIT_API_PROXY_URL\s*\|\|\s*['"](http:\/\/127\.0\.0\.1:\d+)['"]/g)];

    assert.equal(proxyFallbacks.length, 1, `${runtime.id} must declare exactly one native API proxy fallback`);
    assert.equal(proxyFallbacks[0][1], `http://127.0.0.1:${runtime.apiPort}`, `${runtime.id} web must proxy to its own API port`);
  }
});

test('native runtime managers derive host ports from the owning runtime manifest', () => {
  const managedRuntimeIds = new Set(['dev', 'prod', 'safdoulas', 'suinda']);
  for (const runtime of workspace.runtimes.filter(item => managedRuntimeIds.has(item.id))) {
    const appRoot = resolve(root, runtime.app);
    const host = loadRuntimeHostConfig(appRoot);
    assert.equal(host.id, runtime.id);
    assert.equal(host.webPort, runtime.webPort);
    assert.equal(host.apiPort, runtime.apiPort);
    assert.equal(host.environment.API_PORT, String(runtime.apiPort));
    assert.equal(host.environment.PORT, String(runtime.webPort));
    assert.equal(host.environment.ORBIT_API_PROXY_URL, `http://127.0.0.1:${runtime.apiPort}`);

    const manager = readFileSync(resolve(appRoot, 'scripts/orbit-dev-manager.mjs'), 'utf8');
    assert.match(manager, /loadRuntimeHostConfig\(root,/, `${runtime.id} manager must load its own runtime config`);
    assert.doesNotMatch(manager, /API_PORT:'4001'|PORT:'3001'/, `${runtime.id} manager must not hardcode Forge ports`);
  }
});

test('npm run dev plans isolated API and loopback Web processes for all six products', () => {
  for (const runtime of workspace.runtimes) {
    const appRoot = resolve(root, runtime.app);
    const plan = createNativeDevPlan(appRoot, {});
    const appPackage = JSON.parse(readFileSync(resolve(appRoot, 'package.json'), 'utf8'));
    const webPackage = JSON.parse(readFileSync(resolve(appRoot, 'apps/web/package.json'), 'utf8'));

    assert.equal(appPackage.scripts.dev, 'node ../../tools/orbit/native-dev.mjs', `${runtime.id} must use the isolated launcher`);
    assert.equal(webPackage.scripts.dev, 'next dev --hostname 127.0.0.1', `${runtime.id} Web must bind to loopback`);
    assert.equal(plan.runtime.apiPort, runtime.apiPort);
    assert.equal(plan.runtime.webPort, runtime.webPort);
    assert.equal(plan.environment.API_PORT, String(runtime.apiPort));
    assert.equal(plan.environment.PORT, String(runtime.webPort));
    assert.equal(plan.environment.ORBIT_API_PROXY_URL, `http://127.0.0.1:${runtime.apiPort}`);
    if (['safdoulas', 'suinda', 'rumo', 'gastro-oceanica'].includes(runtime.id)) {
      assert.equal(plan.environment.ORBIT_PRODUCT, runtime.id);
    }
  }
});
