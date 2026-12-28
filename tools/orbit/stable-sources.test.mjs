import test from 'node:test';
import assert from 'node:assert/strict';
import {join,dirname} from 'node:path';
import {tmpdir} from 'node:os';
import {mkdtempSync,mkdirSync,writeFileSync,symlinkSync,rmSync,readFileSync} from 'node:fs';
import {productDirectory,stableRoots,originalRoots,readStableRoots,supervisor} from './stable-sources.mjs';
import {runtimeEnvironmentPath} from './plugin-state.mjs';
import {runtimeModuleCandidates} from './runtime-module-dependencies.mjs';
import {splitWorkspace} from '../../control/rehearse-split.mjs';

const read=file=>JSON.parse(readFileSync(join(supervisor,file)));
const config=read('orbit.workspace.json');
const {projected}=splitWorkspace(config,read('orbit.composition.json').components);
function fixture(t){
  const home=mkdtempSync(join(tmpdir(),'orbit-layout-'));
  t.after(()=>rmSync(home,{force:true,recursive:true}));
  const root=join(home,'projects/orbit');
  const paths=stableRoots(projected);
  for(const dir of Object.values(paths))mkdirSync(join(root,dir),{recursive:true});
  writeFileSync(join(root,'orbit.workspace.json'),JSON.stringify(projected));
  return {home,root};
}

test('the complete catalog selects the stable roots, including the Core dependency graph',t=>{
  const {root}=fixture(t);
  const legacy=structuredClone(config);
  legacy.runtimes.find(r=>r.id==='prod').app=originalRoots.workspace;
  legacy.runtimes.find(r=>r.id==='dev').app=originalRoots.forge;
  legacy.sharedPackages.find(pkg=>pkg.id==='@orbit/core-source').path=originalRoots.core;
  assert.equal(stableRoots(legacy),originalRoots);
  const paths=readStableRoots(root);
  for(const [key,path] of Object.entries(paths))assert.equal(path,'products/'+key);
  for(const [cfg,source] of [[legacy,originalRoots],[config,paths],[projected,paths]]){
    assert.deepEqual(runtimeModuleCandidates('tools/orbit/core-knowledge.mjs','knowledge-lexical',cfg),
      [source.core+'/src/execution/knowledge-lexical.js']);
    assert.deepEqual(runtimeModuleCandidates('tools/orbit/runtime-health.mjs','workspace-registry',cfg),
      [source.workspace+'/apps/api/src/plugins/environment-management/runtime/model.ts']);
  }
  const moved=join(root,paths.core);
  rmSync(moved,{recursive:true});
  symlinkSync(join(root,paths.forge),moved);
  assert.throws(()=>readStableRoots(root),/Symlink/);
});

test('partial layouts, duplicate identities, previews and sibling products cannot select a stable source',()=>{
  for(const app of ['workspace/app','products/dev/workspace','products/hom/workspace','products/forge']){
    const cfg=structuredClone(projected);
    cfg.runtimes.find(r=>r.id==='prod').app=app;
    assert.throws(()=>stableRoots(cfg),/invalid-stable-layout/);
  }
  assert.throws(()=>stableRoots({...projected,runtimes:[...projected.runtimes,projected.runtimes[0]]}));
  assert.throws(()=>productDirectory({id:'dev',app:'products/workspace'}));
  assert.throws(()=>productDirectory({id:'prod',app:'products/hom/workspace'}));
});

test('the split never reads products/.env or an adjacent runtime configuration',t=>{
  const {home,root}=fixture(t);
  const write=path=>{mkdirSync(dirname(path),{recursive:true});writeFileSync(path,'fixture');return path;};
  write(join(root,'products/.env'));
  for(const [id,env,other] of [['prod','orbit','orbit-dev'],['dev','orbit-dev','orbit']]){
    const runtime=projected.runtimes.find(r=>r.id===id);
    const local=join(root,runtime.app,'.env');
    const outside=join(home,'.config/orbit/environments',env,'api.env');
    rmSync(outside,{force:true});
    assert.throws(()=>runtimeEnvironmentPath(root,runtime),{code:'ENOENT'});
    write(outside);
    assert.equal(runtimeEnvironmentPath(root,runtime),outside);
    write(local);
    assert.equal(runtimeEnvironmentPath(root,runtime),local);
    const api=join(root,runtime.app,'apps/api/.env');
    mkdirSync(dirname(api),{recursive:true});
    const file=dir=>write(join(home,'.config/orbit/environments',dir,'api.env'));
    for(const otherHost of [file(other),join(root,'products/.env')]){
      symlinkSync(otherHost,api);
      assert.throws(()=>runtimeEnvironmentPath(root,runtime),/outside-approved-roots/);
      rmSync(api);
    }
    const expected=file(env);
    symlinkSync(expected,api);
    assert.equal(runtimeEnvironmentPath(root,runtime),expected);
  }
});
