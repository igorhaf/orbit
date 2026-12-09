import { strict as assert } from 'node:assert';
import { test } from 'node:test';
import { mkdtempSync, mkdirSync, readFileSync, writeFileSync, rmSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { APPLICATION_IDS, readRegistry } from './model';

test('active catalog and native allowlist exclude archived products', () => {
  const previousRoot = process.env.ORBIT_ROOT_DIR, previousCatalog = process.env.ORBIT_ENVIRONMENT_CATALOG;
  const root = mkdtempSync(join(process.cwd(), 'orbit-catalog-test-'));
  try {
    const catalogPath = resolve('apps/api/config/environment-catalog.json');
    const catalog = JSON.parse(readFileSync(catalogPath, 'utf8'));
    process.env.ORBIT_ROOT_DIR = root;
    process.env.ORBIT_ENVIRONMENT_CATALOG = join(root, 'catalog.json');
    writeFileSync(process.env.ORBIT_ENVIRONMENT_CATALOG, JSON.stringify(catalog));
    for (const id of ['safdoulas', 'suinda', 'adope']) {
      const dir = join(root, 'products', id); mkdirSync(dir, { recursive: true });
      writeFileSync(join(dir, 'product.profile.json'), JSON.stringify({ id, name: id, app: `products/${id}/app`, basedOn: 'prod', coreValidationEnvironment: 'core', aiPolicy: 'assistive-only', aiCodeDevelopment: false, ports: { web: 3008, api: 4008 } }));
    }
    assert.deepEqual(new Set(readRegistry().applications.map(app => app.id)), new Set(APPLICATION_IDS));
    assert.deepEqual(new Set(APPLICATION_IDS), new Set(['orbit', 'orbit-dev', 'gastro-oceanica', 'rumo']));
    catalog.applications.push({ ...catalog.applications[0], id: 'adope' });
    writeFileSync(process.env.ORBIT_ENVIRONMENT_CATALOG, JSON.stringify(catalog));
    assert.throws(() => readRegistry(), /Aplicação inválida/);
  } finally {
    if (previousRoot === undefined) delete process.env.ORBIT_ROOT_DIR; else process.env.ORBIT_ROOT_DIR = previousRoot;
    if (previousCatalog === undefined) delete process.env.ORBIT_ENVIRONMENT_CATALOG; else process.env.ORBIT_ENVIRONMENT_CATALOG = previousCatalog;
    rmSync(root, { recursive: true, force: true });
  }
});
