import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {splitWorkspace,rehearsalRevision} from './rehearse-split.mjs';

const read=name=>JSON.parse(readFileSync(new URL('../'+name,import.meta.url)));
const {components}=read('orbit.composition.json');
const config=read('orbit.workspace.json');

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
