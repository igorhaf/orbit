import {nativeGoal} from './project-bindings.mjs';
import {predictiveOnly} from './dispatch-bindings.mjs';
// Local supervisor operation for an operator-authorized Goal. A plan digest
// prevents a stale checkout. It is never an authorization for a card run.
import {lstatSync,mkdirSync,realpathSync,readFileSync} from 'node:fs';
import {join,resolve} from 'node:path';
import {layout,pendingSet,repositoryMatrix,verifyDispatchInputs,verifyInitialComposition} from './inventory.mjs';
import {approvedHom} from './prepare-stages.mjs';
import {withGoalLease} from './promotion-lease.mjs';
import {withForgePeer} from './native-promotions.mjs';
import {dirty,fingerprint,git,head,requireState} from '../tools/orbit/generation-baseline.mjs';

const supervisor=resolve(import.meta.dirname,'..');
const stat=path=>lstatSync(path,{throwIfNoEntry:false});

function destination(root,id,slug,create){
  let parent=root;
  for(const part of ['.orbit','local','goal-worktrees',id]){
    parent=join(parent,part);
    if(!stat(parent)){
      if(!create)break;
      mkdirSync(parent,{mode:0o700});
    }
    const info=stat(parent);
    requireState(info.isDirectory()&&realpathSync(parent)===parent&&info.uid===process.getuid()&&
      !(info.mode&(part==='.orbit'||part==='local'?0o002:0o077)),'unsafe-goal-directory');
  }
  const path=join('.orbit','local','goal-worktrees',id,slug);
  requireState(git(root,'check-ignore','--',path)===path&&!stat(join(root,path)),'goal-path-occupied');
  return path;
}

export function goalBranchPlan(root,id,base,slug){
  const {composition,storage}=layout(root);
  const component=composition.components.find(row=>row.id===id);
  requireState(component&&composition.dispatch.goal.baseStages.includes(base)&&
    typeof slug==='string'&&slug.length<=64&&/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug),'invalid-goal-target');
  verifyInitialComposition(root);
  const matrix=repositoryMatrix(root);
  verifyDispatchInputs(root,matrix);
  const repo=join(storage,id+'.git'),branch='goal/'+id+'/'+slug;
  const select=stage=>matrix.find(row=>row.component===id&&row.stage===stage);
  const source=select(base),integration=select('dev');
  requireState(!pendingSet(root)&&!stat(join(repo,'orbit-promotion.pending')),'promotion-pending');
  if(base==='hom'){
    const lock=JSON.parse(git(root,'show','HEAD:orbit.composition.lock.json'));
    requireState(approvedHom(repo,source,lock.components.find(row=>row.id===id).nativeCleanupCommit ?? lock.components.find(row=>row.id===id).factoryCommit ?? lock.components.find(row=>row.id===id).commit,root)&&
      !dirty(join(root,component.homCheckout))&&git(repo,'merge-base',source.commit,integration.commit)===source.commit,
      'unverified-hom-base');
  }
  requireState(!git(repo,'for-each-ref','--format=%(refname)','refs/heads/'+branch),'goal-branch-exists');
  requireState(!/^(120000|160000) /m.test(git(repo,'ls-tree','-r',source.commit)),'unexpected-goal-link');
  const checkout=destination(root,id,slug,false);
  return {schema:'orbit.goal-branch/1',component:id,branch,checkout,source,integration,
    matrix:fingerprint(matrix),composition:fingerprint(composition),
    receipt:fingerprint(JSON.parse(readFileSync(join(root,'control/verified-dev.json'))))};
}

// Bind the supervisor plan and its recheck to the very same native board revision.
async function checkedPlan(root,id,base,slug){
  const plan=goalBranchPlan(root,id,base,slug);
  if(predictiveOnly(id))plan.origin=await nativeGoal(id,slug);
  return plan;
}

export async function prepareGoalBranch(root,id,base,slug,expected,pool){
  const review=async()=>{
    const plan=await checkedPlan(root,id,base,slug);
    requireState(fingerprint(plan)===expected,'stale-goal-plan');
    return plan;
  };
  await review();
  const {composition,storage}=layout(root),repo=join(storage,id+'.git');
  const component=composition.components.find(row=>row.id===id);
  return withGoalLease({root,component,repo,operation:expected,pool,signal:AbortSignal.timeout(60000)},async lease=>{
    const plan=await review();
    await lease.assertActive();
    const path=join(root,destination(root,id,slug,true));
    await lease.mutate(repo,['worktree','add','--quiet','--no-track','-b',plan.branch,path,plan.source.commit]);
    // On failure leave all work and ownership evidence available for inspection.
    requireState(realpathSync(path)===path&&git(path,'rev-parse','--show-toplevel')===path&&
      git(path,'rev-parse','--git-common-dir')===repo&&git(path,'symbolic-ref','HEAD')==='refs/heads/'+plan.branch&&
      head(path)===plan.source.commit&&!dirty(path),'goal-checkout-drift');
    const after=repositoryMatrix(root);
    requireState(fingerprint(after)===plan.matrix&&!pendingSet(root)&&!stat(join(repo,'orbit-promotion.pending')),'goal-ref-drift');
    verifyDispatchInputs(root,after);
    await lease.assertActive();
    return {plan,digest:expected,prepared:true,integrated:false,published:false};
  });
}

if(process.argv[1]===import.meta.filename){
  const [mode,id,base,slug,expected]=process.argv.slice(2);
  requireState(mode==='--plan'&&process.argv.length===6||
    mode==='--prepare'&&process.argv.length===7&&/^[a-f0-9]{64}$/.test(expected),'invalid-goal-command');
  if(mode==='--plan'){
    const plan=await checkedPlan(supervisor,id,base,slug);
    console.log(JSON.stringify({plan,digest:fingerprint(plan),prepared:false},null,2));
  }else{
    const result=await withForgePeer(pool=>prepareGoalBranch(supervisor,id,base,slug,expected,pool));
    console.log(JSON.stringify(result,null,2));
  }
}
