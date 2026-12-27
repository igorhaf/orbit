import assert from 'node:assert/strict';
import {test} from 'node:test';
import {mkdtempSync,readFileSync,rmSync,symlinkSync} from 'node:fs';
import {join} from 'node:path';
import {tmpdir} from 'node:os';
import {loadComposition} from '../tools/orbit/composition-manifest.mjs';
import {root} from './stage-layout.mjs';
import {stageVersions,checkSnapshot} from './stage-versions.mjs';
import {writeProjection} from './board-promotions.mjs';

const composition=loadComposition(root);
const commit='1'.repeat(40);
const matrix=[{commit},...composition.components.flatMap(c=>['dev','hom','prod'].map(stage=>({
  component:c.id,branch:c.branches[stage],stage,commit
})))];
test('a listening port or a stale proof cannot certify a running version',()=>{
  const release={status:'resolved',baseline:commit,expires:Date.now()+60000,
    scopes:composition.components.map(({id})=>({id,commit}))};
  for(const proof of [null,{...release,expires:0},{...release,baseline:'2'.repeat(40)},release]){
    const result=stageVersions(root,'',composition,matrix,{mode:'monorepo',release:proof});
    assert.equal(result.products.length,5);
    for(const item of result.products){
      assert.deepEqual(item.versions.map(r=>r.files),[null,0,0]);
      assert.deepEqual(item.versions.map(r=>r.running),[null,null,item.id!=='core'&&proof===release?commit:null]);
      if(item.id==='core')assert.ok(item.versions.every(r=>r.webListening===null));
    }
  }
  assert.throws(()=>checkSnapshot(matrix,matrix.slice(1)),/stage-version-drift/);
});
test('a private stage projection replaces its last snapshot and refuses a linked directory',t=>{
  const dir=mkdtempSync(join(tmpdir(),'orbit-projection-'));
  t.after(()=>rmSync(dir,{recursive:true,force:true}));
  writeProjection(dir,'first');
  writeProjection(dir,'next');
  assert.equal(readFileSync(join(dir,'.orbit/local/board-promotions.json'),'utf8'),'next');
  rmSync(join(dir,'.orbit/local'),{recursive:true});
  symlinkSync(dir,join(dir,'.orbit/local'));
  assert.throws(()=>writeProjection(dir,'other'),/unsafe-stage-directory/);
});
