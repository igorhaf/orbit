import { strict as assert } from 'node:assert';
import { test } from 'node:test';
import { mkdtempSync, mkdirSync, readFileSync, writeFileSync, rmSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { APPLICATION_IDS, projectEnvironmentIds, readRegistry } from './model';

test('active catalog and native allowlist exclude archived products', () => {
  const previousRoot = process.env.ORBIT_ROOT_DIR, previousCatalog = process.env.ORBIT_ENVIRONMENT_CATALOG;
  const root = mkdtempSync(join(process.cwd(), 'orbit-catalog-test-'));
  try {
    const catalogPath = resolve(__dirname,'../../../../config/environment-catalog.json');
    const catalog = JSON.parse(readFileSync(catalogPath, 'utf8'));
    process.env.ORBIT_ROOT_DIR = root;
    process.env.ORBIT_ENVIRONMENT_CATALOG = join(root, 'catalog.json');
    writeFileSync(process.env.ORBIT_ENVIRONMENT_CATALOG, JSON.stringify(catalog));
    for (const id of ['safdoulas', 'suinda', 'adope']) {
      const dir = join(root, 'products', id); mkdirSync(dir, { recursive: true });
      writeFileSync(join(dir, 'product.profile.json'), JSON.stringify({ id, name: id, app: `products/${id}/app`, basedOn: 'prod', coreValidationEnvironment: 'core', aiPolicy: 'assistive-only', aiCodeDevelopment: false, ports: { web: 3008, api: 4008 } }));
    }
    const generatedId = 'generated-from-core';
    const generatedDir = join(root, 'products', generatedId); mkdirSync(generatedDir, { recursive: true });
    writeFileSync(join(generatedDir, 'product.profile.json'), JSON.stringify({ id: generatedId, name: 'Generated from Core', app: `products/${generatedId}/app`, basedOn: 'core', coreValidationEnvironment: 'core', aiPolicy: 'assistive-only', aiCodeDevelopment: false, ports: { web: 3008, api: 4008 } }));
    assert.equal(readRegistry().applications.some(app => app.id === generatedId), false, 'profile without an Orbit host is not a product');
    for (const path of ['app', 'app/apps/api', 'app/apps/web']) {
      mkdirSync(join(generatedDir, path), { recursive: true });
      writeFileSync(join(generatedDir, path, 'package.json'), JSON.stringify({name: 'fixture'}));
    }
    mkdirSync(join(generatedDir,'app/apps/api/src'),{recursive:true});
    mkdirSync(join(generatedDir,'app/apps/web/app'),{recursive:true});
    writeFileSync(join(generatedDir,'app/apps/api/src/main.ts'),'export {};');
    writeFileSync(join(generatedDir,'app/apps/web/app/page.tsx'),'export {};');
    mkdirSync(join(generatedDir, 'app/plugins'), { recursive: true });
    const version = {coreVersion:'1.19.90',coreApiVersion:{version:'1.0.1',pluginApiVersion:1}};
    writeFileSync(join(generatedDir,'app/apps/api/core-host-version.json'),JSON.stringify(version));
    writeFileSync(join(generatedDir,'app/plugins/manifest.json'),JSON.stringify({format:1,...version,plugins:[]}));
    assert.deepEqual(new Set(readRegistry().applications.map(app => app.id)), new Set([...APPLICATION_IDS, generatedId]));
    assert.deepEqual(projectEnvironmentIds(), ['core', 'orbit', 'orbit-dev', generatedId]);
    assert.deepEqual(readRegistry().applications.find(app=>app.id===generatedId)?.coreManifest,{sourcePackageVersion:'1.19.90',version:'1.0.1',pluginApiVersion:1});
    writeFileSync(join(generatedDir,'app/apps/api/core-host-version.json'),JSON.stringify({...version,runtimeId:'wrong'}));
    assert.equal(projectEnvironmentIds().includes(generatedId),false);
    writeFileSync(join(generatedDir,'app/apps/api/core-host-version.json'),JSON.stringify({...version,runtimeId:generatedId}));
    for (const id of ['rumo','gastro-oceanica']) {
      const api = join(root,'products',id,'app/apps/api');
      mkdirSync(api,{recursive:true});
      writeFileSync(join(api,'package.json'),JSON.stringify({name:'fixture'}));
      writeFileSync(join(api,'core-version.json'),JSON.stringify({version:'1.0.1'}));
    }
    assert.deepEqual(projectEnvironmentIds(), ['core', 'rumo', 'gastro-oceanica', 'orbit', 'orbit-dev', generatedId]);
    writeFileSync(join(generatedDir,'app/plugins/manifest.json'),JSON.stringify({format:1,...version,coreVersion:'0.0.0',plugins:[]}));
    assert.equal(projectEnvironmentIds().includes(generatedId),false);
    writeFileSync(join(generatedDir,'app/plugins/manifest.json'),JSON.stringify({format:1,...version,plugins:[]}));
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
