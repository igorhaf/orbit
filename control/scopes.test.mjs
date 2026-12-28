import {test} from 'node:test';
import assert from 'node:assert/strict';
import {join,resolve} from 'node:path';
import {tmpdir} from 'node:os';
import {mkdirSync,mkdtempSync,rmSync,symlinkSync,writeFileSync} from 'node:fs';
import {loadComposition} from '../tools/orbit/composition-manifest.mjs';
import {partitionScope,compareScope} from './scopes.mjs';

test('preserves every source path and refuses implicit reassignment or broadening',t=>{
  const root=mkdtempSync(join(tmpdir(),'orbit-scope-'));
  t.after(()=>rmSync(root,{recursive:true,force:true}));
  const composition=loadComposition(resolve(import.meta.dirname,'..'));
  composition.components.push({id:'fixture',projectEnvironmentId:'fixture',sourceRoots:['products/fixture'],devCheckout:'products/dev/fixture'});
  for(const c of composition.components)mkdirSync(join(root,c.devCheckout),{recursive:true});
  const project=join(root,'forge/app/apps/api');
  mkdirSync(project,{recursive:true});
  const classify=(scope,options={})=>partitionScope(root,composition,{environment:'orbit-dev',project:root,scope,...options});
  assert.deepEqual(classify(['src/file.ts'],{project}),{state:'same-product',groups:{forge:['apps/api/src/file.ts']}});
  assert.deepEqual(classify(['forge/app/a','docs/x','workspace/app/b','products/fixture/app/c','packages/orbit-core/src/d']),
    {state:'multiple-repositories',groups:{forge:['a'],supervisor:['docs/x'],workspace:['b'],fixture:['app/c'],core:['src/d']}});
  assert.equal(classify(['forge/app/a'],{environment:'orbit'}).state,'different-product');
  assert.equal(classify(['forge/application/a']).state,'supervisor-only');
  assert.equal(classify(['forge/app/a'],{environment:'other'}).state,'unknown-environment');
  assert.equal(classify(['a'],{project:tmpdir()}).state,'unknown-project');
  assert.equal(classify([]).state,'missing-scope');
  symlinkSync(tmpdir(),join(project,'link'));
  symlinkSync(tmpdir(),join(root,'products/dev/forge/link'));
  for(const path of ['forge/app','forge/app/link/x','forge/app/apps/api/link/x','../other','a/./b','a/*','x/.env','data/a','products/hom/fixture/a','products/dev/core/b','a\0b'])
    assert.equal(classify([path]).state,'invalid-scope',path);
  assert.equal(classify(['a','a']).state,'invalid-scope');
});

test('identical files do not hide changed checks, resources, permissions or context',t=>{
  const root=mkdtempSync(join(tmpdir(),'orbit-scope-compare-'));
  t.after(()=>rmSync(root,{recursive:true,force:true}));
  const component={sourceRoots:['forge/app'],devCheckout:'products/dev/forge'};
  const project=join(root,'forge/app'),dest=join(root,component.devCheckout),published=join(root,'published');
  const policy='permissions: [filesystem.read, filesystem.write]\nrequire_write_scope: true\npost_execution_checks: [[npm, test]]\n';
  for(const location of [project,dest,published]){
    mkdirSync(join(location,'.orbit/agents'),{recursive:true});
    writeFileSync(join(location,'.orbit/orbit.yaml'),policy);
    writeFileSync(join(location,'.orbit/agents/developer.md'),'fixture');
    writeFileSync(join(location,'same'),'identical');
  }
  const row={project,working_directory:'.',agent:'developer',skills:[],permissions:['filesystem.write']};
  const inspect=(paths=['same'])=>compareScope(root,component,row,paths,published);
  assert.deepEqual(inspect(),{files:1,equal:1,absent:0,reasons:[]});
  writeFileSync(join(dest,'.orbit/orbit.yaml'),'permissions: [filesystem.read]\n');
  writeFileSync(join(published,'.orbit/agents/developer.md'),'different');
  const comparison=inspect();
  assert.equal(comparison.equal,1);
  for(const reason of ['published-policy-changed','checks-changed','scope-setting-changed','permission-mismatch',
    'agents-changed-or-missing','project-configuration-changed'])assert.ok(comparison.reasons.includes(reason));
  writeFileSync(join(dest,'same'),'changed');
  symlinkSync(join(project,'same'),join(dest,'alias'));
  const drift=inspect(['same','future','alias']);
  assert.equal(drift.absent,1);
  assert.equal(drift.equal,0);
  for(const reason of ['file-changed','file-unverified','new-path'])assert.ok(drift.reasons.includes(reason));
});

test('a published context has a component-relative scope only for the verified current commit',t=>{
  const root=mkdtempSync(join(tmpdir(),'orbit-scope-published-'));
  t.after(()=>rmSync(root,{recursive:true,force:true}));
  const composition=loadComposition(resolve(import.meta.dirname,'..'));
  const commit='c'.repeat(40),component='core';
  const project=join(root,'.orbit/local/workspace/repository-context',component,commit);
  const checkout=join(root,'products/dev/core');
  mkdirSync(project,{recursive:true});
  mkdirSync(checkout,{recursive:true});
  symlinkSync(tmpdir(),join(checkout,'alias'));
  const row={environment:'core',project,scope:['src/a','forge/app/file']};
  const publication={component,commit,verified:true};
  const run=(patch={},published=[publication])=>partitionScope(root,composition,{...row,...patch},published);
  assert.deepEqual(run(),{state:'published-context',groups:{core:row.scope}});
  assert.equal(run({environment:'orbit'}).state,'wrong-context');
  assert.equal(run({},null).state,'unchecked-context');
  for(const diff of [{commit:'a'.repeat(40)},{component:'forge'},{verified:false}]){
    assert.equal(run({},[{...publication,...diff}]).state,'stale-context');
  }
  for(const file of ['.env','alias/file','data/file','../forge/a'])assert.equal(run({scope:[file]}).state,'invalid-scope');
});
