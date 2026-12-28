import test from 'node:test';
import assert from 'node:assert/strict';
import {join} from 'node:path';
import {tmpdir} from 'node:os';
import {existsSync,mkdirSync,mkdtempSync,readFileSync,rmSync,symlinkSync,writeFileSync} from 'node:fs';
import {fingerprint,git,head} from '../tools/orbit/generation-baseline.mjs';
import {loadComposition} from '../tools/orbit/composition-manifest.mjs';
import {repositoryMatrix} from './inventory.mjs';
import {withFixtureDatabases} from './fixture-postgres.mjs';
import {goalBranchPlan,prepareGoalBranch} from './goal-branch.mjs';

function fixture(t){
  const base=mkdtempSync(join(tmpdir(),'orbit-goal-'));
  t.after(()=>rmSync(base,{recursive:true,force:true}));
  const root=join(base,'orbit'),storage=join(base,'orbit-repositories');
  const {components}=loadComposition(join(import.meta.dirname,'..'));
  mkdirSync(root);
  mkdirSync(storage,{mode:0o700});
  git(root,'init','-q','-b','main');
  writeFileSync(join(root,'.gitignore'),'/.orbit/local/\n/products/dev/\n/products/hom/\n');
  writeFileSync(join(root,'orbit.composition.json'),readFileSync(join(import.meta.dirname,'../orbit.composition.json')));
  const initial=[];
  for(const c of components){
    const repo=join(storage,c.id+'.git'),dev=join(root,c.devCheckout),source=join(root,c.sourceRoots[0]);
    mkdirSync(source,{recursive:true});
    git(root,'init','--bare','-b',c.branches.dev,repo);
    git(repo,'worktree','add','--orphan','-b',c.branches.dev,dev);
    for(const dir of [source,dev])writeFileSync(join(dir,'file'),c.id);
    git(dev,'add','file');
    git(dev,'commit','-m','initial');
    git(dev,'branch',c.branches.prod);
    git(dev,'worktree','add','-b',c.branches.hom,join(root,c.homCheckout));
    initial.push({id:c.id,commit:head(dev),historyCommits:1,sourceTree:git(dev,'rev-parse','HEAD^{tree}'),remote:null,
      branches:c.branches,mounts:['dev','hom'].map(stage=>({stage,path:c[stage+'Checkout'],branch:c.branches[stage]}))});
  }
  git(root,'add','.');
  git(root,'commit','-m','base');
  const lock=JSON.stringify({schemaVersion:1,baseline:head(root),components:initial});
  writeFileSync(join(root,'orbit.composition.lock.json'),lock);
  writeFileSync(join(storage,'initial-composition.json'),lock);
  const dev=join(root,'products/dev/workspace');
  writeFileSync(join(dev,'file'),'next');
  git(dev,'commit','-am','next');
  mkdirSync(join(root,'control'));
  const pins=repositoryMatrix(root).filter(r=>r.stage==='dev').map(r=>({...r,id:r.component}));
  writeFileSync(join(root,'control/verified-dev.json'),JSON.stringify({schemaVersion:1,stage:'dev',compatibility:{status:'passed'},components:pins}));
  git(root,'add','.');
  git(root,'commit','-m','pins');
  return root;
}

test('a Goal gets only its pinned DEV or HOM tree, never a permanent branch',async t=>{
  const root=fixture(t),before=repositoryMatrix(root);
  for(const args of [['workspace','prod','review'],['other','dev','review'],['workspace','dev','../outside'],['workspace','dev','--detach']])
    assert.throws(()=>goalBranchPlan(root,...args),/invalid-goal-target/);
  await assert.rejects(prepareGoalBranch(root,'core','dev','no-origin','0'.repeat(64),null),/expected-predictive-goal/);
  const plan=base=>goalBranchPlan(root,'workspace',base,'review-'+base);
  await withFixtureDatabases(async (_,pool)=>{
    for(const stage of ['dev','hom']){
      const expected=plan(stage),slug='review-'+stage;
      assert.equal(expected.integration.branch,'workspace-dev');
      assert.equal(expected.source.branch,'workspace-'+stage);
      const path=join(root,expected.checkout);
      await assert.rejects(prepareGoalBranch(root,'workspace',stage,slug,'0'.repeat(64),pool),/stale-goal-plan/);
      assert.equal(existsSync(path),false);
      const result=await prepareGoalBranch(root,'workspace',stage,slug,fingerprint(expected),pool);
      assert.ok(result.prepared&&!result.integrated&&!result.published);
      assert.equal(head(path),expected.source.commit);
      assert.equal(git(path,'branch','--show-current'),expected.branch);
      assert.equal(readFileSync(join(path,'file'),'utf8'),stage==='dev'?'next':'workspace');
      writeFileSync(join(path,'file'),'pending');
      assert.throws(()=>plan(stage),/goal-branch-exists/);
      assert.equal(readFileSync(join(path,'file'),'utf8'),'pending');
      assert.deepEqual(repositoryMatrix(root),before);
    }
  });
  const parent=join(root,'.orbit/local/goal-worktrees');
  symlinkSync(join(root,'products/hom/forge'),join(parent,'forge'));
  assert.throws(()=>goalBranchPlan(root,'forge','dev','review'),/unsafe-goal-directory/);
  mkdirSync(join(parent,'workspace','other'));
  assert.throws(()=>goalBranchPlan(root,'workspace','dev','other'),/goal-path-occupied/);
  writeFileSync(join(root,'products/hom/workspace/file'),'local');
  assert.throws(()=>goalBranchPlan(root,'workspace','hom','fix'),/unverified-hom-base/);
  writeFileSync(join(root,'products/dev/workspace/file'),'local');
  assert.throws(()=>goalBranchPlan(root,'workspace','dev','fix'),/unexpected-dev-checkout/);
});
