import {test} from 'node:test';
import assert from 'node:assert/strict';
import {join,resolve} from 'node:path';
import {tmpdir} from 'node:os';
import {mkdirSync,mkdtempSync,rmSync,symlinkSync} from 'node:fs';
import {loadComposition} from '../tools/orbit/composition-manifest.mjs';
import {partitionScope} from './scopes.mjs';

test('preserves every source path and refuses implicit reassignment or broadening',t=>{
  const root=mkdtempSync(join(tmpdir(),'orbit-scope-'));
  t.after(()=>rmSync(root,{recursive:true,force:true}));
  const composition=loadComposition(resolve(import.meta.dirname,'..'));
  for(const c of composition.components)mkdirSync(join(root,c.devCheckout),{recursive:true});
  const project=join(root,'forge/app/apps/api');
  mkdirSync(project,{recursive:true});
  const classify=(scope,options={})=>partitionScope(root,composition,{environment:'orbit-dev',project:root,scope,...options});
  assert.deepEqual(classify(['src/file.ts'],{project}),{state:'same-product',groups:{forge:['apps/api/src/file.ts']}});
  assert.deepEqual(classify(['forge/app/a','docs/x','workspace/app/b','products/rumo/app/c','packages/orbit-core/src/d']),
    {state:'multiple-repositories',groups:{forge:['a'],supervisor:['docs/x'],workspace:['b'],rumo:['app/c'],core:['src/d']}});
  assert.equal(classify(['forge/app/a'],{environment:'orbit'}).state,'different-product');
  assert.equal(classify(['forge/application/a']).state,'supervisor-only');
  assert.equal(classify(['forge/app/a'],{environment:'other'}).state,'unknown-environment');
  assert.equal(classify(['a'],{project:tmpdir()}).state,'unknown-project');
  assert.equal(classify([]).state,'missing-scope');
  symlinkSync(tmpdir(),join(project,'link'));
  symlinkSync(tmpdir(),join(root,'products/dev/forge/link'));
  for(const path of ['forge/app','forge/app/link/x','forge/app/apps/api/link/x','../other','a/./b','a/*','x/.env','data/a','products/hom/rumo/a','products/dev/core/b','a\0b'])
    assert.equal(classify([path]).state,'invalid-scope',path);
  assert.equal(classify(['a','a']).state,'invalid-scope');
});
