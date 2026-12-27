import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {compareProjection,splitWorkspace,rehearsalRevision,rehearseSplit} from './rehearse-split.mjs';
import {runCompatibilityGate} from './verify-composition.mjs';
import {supervisor} from '../tools/orbit/stable-sources.mjs';
import {responsibilityLayer} from '../tools/orbit/dependency-cycles.mjs';

const read=name=>JSON.parse(readFileSync(new URL('../'+name,import.meta.url)));
const {components}=read('orbit.composition.json');
const config=read('orbit.workspace.json');

test('the mounted gate requires DEV host verification and cannot provision the live supervisor',()=>{
  assert.throws(()=>rehearseSplit({gate:true,hosts:true}),/gate-requires-dev-hosts/);
  assert.throws(()=>rehearseSplit({gate:true,sourceStage:'dev'}),/gate-requires-dev-hosts/);
  assert.throws(()=>rehearseSplit({registryJson:true,hosts:true}),/registry-requires-dev-hosts/);
  assert.throws(()=>rehearseSplit({registryJson:true,sourceStage:'dev',hosts:true,gate:true}),/registry-requires-dev-hosts/);
  assert.throws(()=>runCompatibilityGate(supervisor),/disposable-gate-required/);
});

test('projection rehearsal relocates only live paths and reports the exact shipped asset separately',()=>{
  const stable=Object.fromEntries(components.map(c=>[c.id,c.checkout]));
  const render=(forge,core,workspace,history='forge/app/main.ts')=>JSON.stringify({
    views:[{id:'dispatch'}],nodes:[{evidence:forge+'/main.ts',ownership:{source:core+'/src'},
      contracts:[workspace+'/contract.ts','tools/orbit/cli.mjs'],history:[history]}]
  },null,2)+'\n';
  const previous=render('forge/app','packages/orbit-core','workspace/app');
  const next=render('products/forge','products/core','products/workspace');
  const result=compareProjection(previous,next,previous,stable);
  assert.equal(result.relocated,3);
  assert.equal(result.updateRequired,true);
  assert.notEqual(result.shipped,result.required);
  assert.equal(compareProjection(previous,next,next,stable).updateRequired,false);
  assert.throws(()=>compareProjection(previous,next,next+' ',stable),/unrecognized-workspace-projection/);
  const rewritten=render('products/forge','products/core','products/workspace','products/forge/main.ts');
  assert.throws(()=>compareProjection(previous,rewritten,previous,stable),/unexpected-registry-change/);
  assert.throws(()=>compareProjection(previous,next.replace('dispatch','other'),previous,stable),/unexpected-registry-change/);
});

test('only the stable product prefixes retain the previously reviewed source roles',()=>{
  for(const [component,suffix] of [
    ['forge','apps/api/src/plugins/codex-ide/forge-gateway.ts'],
    ['workspace','apps/api/src/plugins/environment-management/environment-management.ts'],
    ['workspace','apps/web/public/architecture-registry.json'],
    ['core','src/execution/workspace-coordinator.ts'],
    ['core','core-version.json'],
    ['core','scaffold/web/app/page.tsx']
  ]){
    const original=components.find(c=>c.id===component).sourceRoots[0];
    const role=responsibilityLayer(original+'/'+suffix);
    assert.ok(role);
    assert.deepEqual(responsibilityLayer('products/'+component+'/'+suffix),role);
  }
  for(const prefix of ['dev/core','hom/core','core-extra','rumo/app']){
    assert.equal(responsibilityLayer('products/'+prefix+'/src/execution/workspace-coordinator.ts'),null);
  }
});

test('project only paths with complete source prefixes, preserving the historical version and ownership',()=>{
  const original=structuredClone(config);
  original.sample={path:'forge/application',reason:'workspace/app',source:'packages/orbit-core',nested:{path:'forge/app/one'}};
  const {projected,changed}=splitWorkspace(original,components);
  assert.equal(original.sample.nested.path,'forge/app/one');
  assert.deepEqual(projected.sample,{...original.sample,nested:{path:'products/forge/one'}});
  assert.deepEqual(projected.runtimes.map(r=>r.app),['products/forge','products/workspace','products/gastro-oceanica/app','products/rumo/app']);
  assert.equal(projected.runtimeOwnershipReviews.length,config.runtimeOwnershipReviews.length);
  assert.ok(changed>3);
  assert.deepEqual(splitWorkspace(projected,components),{projected,changed:0});
});

test('rehearsal refuses unknown origins, unrelated targets, missing products and Core as a service',()=>{
  assert.throws(()=>splitWorkspace(config,components.slice(1)),/incomplete-split/);
  for(const patch of [{sourceRoots:['.']},{checkout:'products/dev/workspace'},{runtime:'dev'}]){
    assert.throws(()=>splitWorkspace(config,[{...components[0],...patch},...components.slice(1)]),/unexpected-source|wrong-app/);
  }
  assert.throws(()=>splitWorkspace({...config,runtimes:[...config.runtimes,{id:'core'}]},components),/invalid-core-source/);
});

test('a DEV rehearsal cannot substitute its tree for a missing or divergent production tree',()=>{
  const c=components[0];
  const row=stage=>({component:c.id,stage,branch:c.branches[stage],tree:stage+'-tree'});
  const matrix=[row('dev'),row('prod')];
  assert.deepEqual(rehearsalRevision(c,matrix,'dev','old'),row('dev'));
  assert.deepEqual(rehearsalRevision(c,matrix,'prod','prod-tree'),row('prod'));
  assert.throws(()=>rehearsalRevision(c,matrix,'prod','dev-tree'),/unreconciled-stable-tree/);
  assert.throws(()=>rehearsalRevision(c,[row('dev')],'prod','dev-tree'),/wrong-rehearsal-branch/);
  assert.throws(()=>rehearsalRevision(c,[{...row('dev'),branch:c.id}],'dev','old'),/wrong-rehearsal-branch/);
  assert.throws(()=>rehearsalRevision(c,matrix,'hom','old'),/invalid-rehearsal-stage/);
});
