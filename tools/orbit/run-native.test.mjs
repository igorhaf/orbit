import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
import { chmod, mkdtemp, mkdir, readFile, rm, stat, symlink, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import test from 'node:test';

import { localEnvironmentPaths } from './native-dev.mjs';
import { splitWorkspace } from '../../control/rehearse-split.mjs';

// Keep the historical fixture explicit. The live manifest already points
// at the separate worktrees used by the split checkout test.
const manifest = JSON.parse(await readFile(resolve('orbit.workspace.json')));
manifest.runtimes.find(r=>r.id==='prod').app='workspace/app';
manifest.runtimes.find(r=>r.id==='dev').app='forge/app';
manifest.sharedPackages.find(p=>p.id==='@orbit/core-source').path='packages/orbit-core';
const composition = JSON.parse(await readFile(resolve('orbit.composition.json')));
const runner = resolve('tools/orbit/run-native.mjs');

async function fixture(t) {
  const home = await mkdtemp(join(tmpdir(), 'orbit-native-runner-'));
  const root = join(home, 'orbit');
  t.after(() => rm(home, { recursive: true, force: true }));
  const app = join(root, 'workspace/app');
  const config = join(root, 'private/environments/orbit');
  await mkdir(join(app, 'apps/api'), { recursive: true });
  await mkdir(config, { recursive: true });
  await writeFile(join(app, 'apps/api/dev-watch.mjs'), '');
  await writeFile(join(root, 'orbit.workspace.json'), JSON.stringify(manifest));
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

test('native product checkouts never inherit the shared parent environment', () => {
  for (const name of ['products/workspace', 'products/forge', 'products/dev/workspace', 'products/hom/forge']) {
    assert.deepEqual(localEnvironmentPaths(name), [resolve(name, 'apps/api/.env'), resolve(name, '.env')]);
  }
  for (const name of ['workspace/app', 'forge/app', 'products/fixture/app', 'products/example-b/app']) {
    assert.equal(localEnvironmentPaths(name).at(-1), resolve(name, '../.env'));
  }
});

test('stable runner rejects DEV paths, mixed layouts and executables outside the product', async t => {
  const {root,env} = await fixture(t);
  const check = () => spawnSync(process.execPath, [runner, 'orbit', 'api', '--check'], {env, encoding: 'utf8'});
  const config = structuredClone(manifest);
  const host = config.runtimes.find(r => r.id === 'prod');
  for (const path of ['products/dev/workspace', 'products/hom/workspace', 'products/workspace']) {
    host.app = path;
    await mkdir(join(root,path,'apps/api'),{recursive:true});
    await writeFile(join(root,path,'apps/api/dev-watch.mjs'),'');
    await writeFile(join(root,'orbit.workspace.json'),JSON.stringify(config));
    assert.equal(check().status,1);
  }
  await writeFile(join(root,'orbit.workspace.json'),JSON.stringify(manifest));
  const file = join(root,'workspace/app/apps/api/dev-watch.mjs');
  await rm(file);
  await symlink(join(root,'products/dev/workspace/apps/api/dev-watch.mjs'),file);
  assert.equal(check().status,1);
});

test('the launcher starts in the stable product from the supervisor directory and rejects a switched branch', async t => {
  const {root,env} = await fixture(t);
  const {projected} = splitWorkspace(manifest,composition.components);
  await writeFile(join(root,'orbit.workspace.json'),JSON.stringify(projected));
  await writeFile(join(root,'orbit.composition.json'),JSON.stringify(composition));
  const git=(cwd,...args)=>execFileSync('/usr/bin/git',['-c','user.name=Fixture','-c','user.email=test@example.invalid',
    '-c','core.hooksPath=/dev/null',...args],{cwd,stdio:'pipe'});
  for (const [id,component] of [['orbit','workspace'],['orbit-dev','forge']]) {
    const repo=resolve(root,'../orbit-repositories',component+'.git');
    const checkout=join(root,'products',component);
    git(root,'init','--bare','-b',component,repo);
    git(repo,'worktree','add','--orphan','-b',component,checkout);
    const config=join(root,'private/environments',id);
    await mkdir(config,{recursive:true});
    for (const kind of ['api','web']) {
      const cwd=join(checkout,'apps',kind);
      await mkdir(cwd,{recursive:true});
      const dir=kind==='api'?cwd:join(checkout,'node_modules/next/dist/bin');
      await mkdir(dir,{recursive:true});
      await writeFile(join(dir,kind==='api'?'dev-watch.mjs':'next'),'console.log(process.cwd())');
      await writeFile(join(config,kind+'.env'),'');
      await writeFile(join(config,kind+'.json'),JSON.stringify({mutableEnvFile:join(config,kind+'.env')}));
    }
    git(checkout,'add','.');
    git(checkout,'commit','-m','fixture');
    for (const kind of ['api','web']) {
      const result=spawnSync(process.execPath,[runner,id,kind],{env,cwd:root,encoding:'utf8'});
      assert.equal(result.status,0,result.stderr);
      assert.equal(result.stdout.trim(),join(checkout,'apps',kind));
    }
    git(checkout,'switch','-c',component+'-dev');
    const switched=spawnSync(process.execPath,[runner,id,'api','--check'],{env,cwd:root,encoding:'utf8'});
    assert.equal(switched.status,1);
    assert.doesNotMatch(switched.stderr,/DATABASE_URL|postgresql:|orbit-repositories/);
  }
});

test('native APIs isolate dispatch inputs and web receives neither repository paths nor the project map', async t => {
  const { root, env } = await fixture(t);
  const context = join(root, '.orbit/local/workspace/repository-context');
  await mkdir(context, {recursive: true, mode: 0o700});
  await mkdir(resolve(root, '../orbit-repositories'), {mode: 0o700});
  await writeFile(join(root, 'orbit.composition.json'), JSON.stringify(composition));
  const git = (...args) => execFileSync('/usr/bin/git', args, {cwd: root, stdio: 'pipe'});
  git('init', '-q', '-b', 'main');
  const mode = 'ORBIT_PRODUCT_REPOSITORY_DISPATCH';
  const source = 'ORBIT_REPOSITORY_ROOT';
  const publication = 'ORBIT_REPOSITORY_CONTEXT_ROOT';
  const map = 'ORBIT_FORGE_CODEX_PROJECT_MAP';
  const file = 'ORBIT_API_ENV_FILE';
  const keys = [mode, source, publication, map, file];
  const probe = 'console.log(JSON.stringify(' + JSON.stringify(keys) + '.map(k=>process.env[k])))';
  Object.assign(env, {[mode]: 'enabled', [source]: '/elsewhere', [publication]: '/other/context',
    [map]: 'inherited-map', [file]: '/other/api.env'});
  const launch = (id, kind) => spawnSync(process.execPath, [runner, id, kind], {env, cwd: root, encoding: 'utf8'});
  function expect(id, kind, values) {
    const result = launch(id, kind);
    assert.equal(result.status, 0, result.stderr);
    assert.deepEqual(JSON.parse(result.stdout), values);
  }
  for (const [id, app] of [['orbit', 'workspace/app'], ['orbit-dev', 'forge/app']]) {
    const config = join(root, 'private/environments', id);
    const api = join(config, 'api.env');
    await mkdir(config, {recursive: true});
    await mkdir(join(root, app, 'apps/api'), {recursive: true});
    await mkdir(join(root, app, 'apps/web'), {recursive: true});
    await mkdir(join(root, app, 'node_modules/next/dist/bin'), {recursive: true});
    await writeFile(join(root, app, 'apps/api/dev-watch.mjs'), probe);
    await writeFile(join(root, app, 'node_modules/next/dist/bin/next'), probe);
    for (const kind of ['api','web']) {
      const path = join(config, kind+'.env');
      await writeFile(join(config, kind+'.json'), JSON.stringify({mutableEnvFile: path}));
      await writeFile(path, kind === 'api' ? '' : mode+'=enabled\n'+map+'=private-map\n'+file+'='+api+'\n');
    }
    expect(id, 'web', [null, null, null, null, null]);
    expect(id, 'api', ['disabled', null, null, null, api]);
    if (id === 'orbit') {
      await writeFile(api, publication+'='+context+'\n');
      expect(id, 'api', ['disabled', null, context, null, api]);
      await writeFile(api, mode+'=enabled\n');
      expect(id, 'api', ['enabled', null, context, null, api]);
    } else {
      await writeFile(api, mode+'=enabled\n'+map+'={}\n');
      expect(id, 'api', ['enabled', root, null, '{}', api]);
    }
    for (const bad of [mode+'=unknown', file+'=/other/api.env', source+'=/other', publication+'=/other']) {
      await writeFile(api, bad+'\n');
      const result = launch(id, 'api');
      assert.equal(result.status, 1);
      assert.doesNotMatch(result.stderr, /inherited-map|\/other|private-map/);
    }
  }
  git('symbolic-ref', 'HEAD', 'refs/heads/preview');
  await writeFile(join(root, 'private/environments/orbit/api.env'), mode+'=enabled\n');
  assert.equal(launch('orbit', 'api').status, 1);
});

test('Workspace context cannot be redirected by a link or a public directory', async t => {
  const {root, config, env} = await fixture(t);
  const context = join(root, '.orbit/local/workspace/repository-context');
  await mkdir(join(root, '.orbit/local/workspace'), {recursive: true});
  await writeFile(join(config, 'api.env'), 'ORBIT_REPOSITORY_CONTEXT_ROOT='+context+'\n');
  const check = () => spawnSync(process.execPath, [runner, 'orbit', 'api', '--check'], {env, encoding: 'utf8'});
  await symlink(config, context);
  assert.equal(check().status, 1);
  await rm(context);
  await mkdir(context, {mode: 0o700});
  await chmod(context, 0o755);
  assert.equal(check().status, 1);
  await chmod(context, 0o700);
  assert.equal(check().status, 0);
});

test('reject unregistered products and isolate private settings for registered checkouts', async t => {
  const {root,env}=await fixture(t);
  const {projected}=splitWorkspace(manifest,composition.components);
  await writeFile(join(root,'orbit.workspace.json'),JSON.stringify(projected));
  await writeFile(join(root,'orbit.composition.json'),JSON.stringify(composition));
  const git=(cwd,...args)=>execFileSync('/usr/bin/git',['-c','user.name=Fixture','-c','user.email=test@example.invalid',
    '-c','core.hooksPath=/dev/null',...args],{cwd,stdio:'pipe'});
  for(const id of ['fixture','example-b']){
    if(!composition.components.some(component=>component.id===id)){
      for(const kind of ['api','web']){
        const denied=spawnSync(process.execPath,[runner,id,kind,'--check'],{cwd:root,env,encoding:'utf8'});
        assert.equal(denied.status,1);
        assert.doesNotMatch(denied.stderr,/DATABASE_URL|JWT_SECRET/);
      }
      continue;
    }
    const repo=resolve(root,'../orbit-repositories',id+'.git'),checkout=join(root,'products',id);
    git(root,'init','--bare','-b',id,repo);
    git(repo,'worktree','add','--orphan','-b',id,checkout);
    const app=join(checkout,'app'),file=join(checkout,'.env');
    const runtime=manifest.runtimes.find(row=>row.id===id);
    const settings='DATABASE_URL=postgresql://localhost/orbit_'+id.replaceAll('-','_')+'\nJWT_SECRET=fixture-api-only\nTHEME=dark\n';
    await writeFile(file,settings,{mode:0o600});
    await writeFile(join(checkout,'.gitignore'),'.env\n');
    for(const kind of ['web','api']){
      const cwd=join(app,'apps',kind);
      await mkdir(cwd,{recursive:true});
      const bin=kind==='api'?cwd:join(app,'node_modules/next/dist/bin');
      await mkdir(bin,{recursive:true});
      await writeFile(join(bin,kind==='api'?'dev-watch.mjs':'next'),
        `const e=process.env;console.log(JSON.stringify({cwd:process.cwd(),product:e.ORBIT_PRODUCT,stage:e.ORBIT_STAGE,
          private:Boolean(e.DATABASE_URL&&e.JWT_SECRET==='fixture-api-only'&&e.ORBIT_API_ENV_FILE),
          theme:e.NEXT_PUBLIC_ORBIT_THEME,port:e.API_PORT,keys:Object.keys(e)}))`);
    }
    git(checkout,'add','.');
    git(checkout,'commit','-m','fixture');
    const run=(kind,...args)=>spawnSync(process.execPath,[runner,id,kind,...args],{cwd:root,env:{...env,
      ORBIT_STAGE:'dev',ORBIT_FORGE_CODEX_PROJECT_MAP:'private-map',DATABASE_URL:'inherited',ORBIT_API_ENV_FILE:'/outside',
      JWT_SECRET:'inherited',ORBIT_BOOTSTRAP_ROOT_PASSWORD:'inherited'},encoding:'utf8'});
    for(const kind of ['api','web']){
      const result=run(kind);
      assert.equal(result.status,0,result.stderr);
      const data=JSON.parse(result.stdout);
      assert.equal(data.cwd,join(app,'apps',kind));
      assert.equal(data.stage,'prod');
      assert.equal(data.product,id);
      assert.equal(data.port,String(runtime.apiPort));
      assert.equal(data.private,kind==='api');
      assert.equal(data.theme,'dark');
      assert(!data.keys.includes('ORBIT_FORGE_CODEX_PROJECT_MAP'));
      assert(!data.keys.includes('ORBIT_BOOTSTRAP_ROOT_PASSWORD'));
      if(kind==='web')for(const key of ['DATABASE_URL','JWT_SECRET','ORBIT_API_ENV_FILE'])assert(!data.keys.includes(key));
    }
    const parallel=join(app,'apps/web/.env.local');
    await symlink(file,parallel);
    assert.equal(run('web','--check').status,1);
    await rm(parallel);
    for(const input of [settings.replace(/orbit_[a-z_]+/,'wrong_product'),settings+'ORBIT_STAGE=hom\n',
      settings+'ORBIT_PRODUCT_REPOSITORY_DISPATCH=enabled\n',settings+'ORBIT_NATIVE_ROOT=/other\n']){
      await writeFile(file,input);
      const result=run('api','--check');
      assert.equal(result.status,1);
      assert.doesNotMatch(result.stderr,/fixture-api-only|postgresql|private-map/);
    }
    await writeFile(file,settings);
    await chmod(file,0o644);
    assert.equal(run('web','--check').status,1);
    await chmod(file,0o600);
    for(const suffix of ['-dev','-hom']){
      git(checkout,'switch','-c',id+suffix);
      assert.equal(run('api','--check').status,1);
    }
    git(checkout,'switch',id);
    git(checkout,'add','-f','.env');
    assert.equal(run('api','--check').status,1);
  }
});
