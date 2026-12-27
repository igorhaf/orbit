// The native supervisor supplies trusted public keys, live observations and the
// physical write coordinator. HTTP inputs can never select a filesystem path.
import {join,resolve} from 'node:path';
import {realpathSync,readFileSync,writeFileSync,existsSync} from 'node:fs';
import {git,head,dirty,requireState,fingerprint,verifyProof} from '../tools/orbit/generation-baseline.mjs';
import {verifyTransition} from '../tools/orbit/global-reconciliation.mjs';

import {layout,repositoryMatrix,verifyInitialComposition} from './inventory.mjs';
export {repositoryMatrix};
const supervisorRoot=resolve(import.meta.dirname,'..');
const ref=branch=>'refs/heads/'+branch;

export function promotionPlan(root,id,to){
  const {storage,composition}=layout(root);
  const component=composition.components.find(c=>c.id===id);
  requireState(component&&['hom','prod'].includes(to),'invalid-transition');
  const from=to==='hom'?'dev':'hom',matrix=repositoryMatrix(root);
  const source=matrix.find(r=>r.component===id&&r.stage===from);
  const destination=matrix.find(r=>r.component===id&&r.stage===to);
  const repo=join(storage,id+'.git');
  requireState(git(repo,'merge-base',destination.commit,source.commit)===destination.commit,'not-fast-forward');
  return {schema:'orbit.product-promotion/1',component:id,from,to,source,destination,
    composition:fingerprint(composition),matrix:fingerprint(matrix),changed:source.commit!==destination.commit};
}

function assertBoundCheckout(root,component,stage,row,repo){
  const path=join(root,component[stage+'Checkout']);
  requireState(realpathSync(path)===path&&git(path,'rev-parse','--show-toplevel')===path&&
    git(path,'rev-parse','--git-common-dir')===repo&&git(path,'symbolic-ref','HEAD')===ref(row.branch)&&
    head(path)===row.commit&&!dirty(path),'checkout-changed');
  return path;
}

export function productPromotions({root=supervisorRoot,keys,observe,withRepositoryLease}){
  const {storage,composition}=layout(root);
  const operational=root===supervisorRoot;
  requireState(operational?keys?.stage==='prod':
    keys?.stage==='laboratory'&&storage!==resolve(supervisorRoot,'../orbit-repositories'),'unauthorized-supervisor');
  const plan=(id,to)=>promotionPlan(root,id,to);
  async function apply(request){
    const {intent,manifest,approval,control}=structuredClone(request);
    const {component:id,to}=intent.plan;
    const component=composition.components.find(c=>c.id===id);
    requireState(component&&['hom','prod'].includes(to)&&intent.stage===keys.stage&&
      intent.release===manifest.manifestSha256&&verifyProof(approval,keys.approver,intent)&&
      verifyProof(control,keys.supervisor,intent)&&!keys.approver.equals(keys.supervisor),'unapproved-promotion');
    const repo=join(storage,id+'.git'),operation=fingerprint(intent);
    const receipt=join(storage,operation+'.json');
    return withRepositoryLease(repo,async lease=>{
      await lease.assertActive();
      if(operational)verifyInitialComposition(root);
      if(existsSync(receipt)){
        const result=JSON.parse(readFileSync(receipt,'utf8'));
        requireState(result.operation===operation&&result.commit===intent.plan.source.commit&&
          git(repo,'rev-parse',ref(component.branches[to]))===result.commit,'receipt-drift');
        return result;
      }
      const current=plan(id,to);
      requireState(current.composition===fingerprint(composition)&&fingerprint(current)===fingerprint(intent.plan)&&current.changed,'plan-expired');
      const {source,destination,from}=current;
      const live=await observe(id,to,manifest.manifestSha256);
      const matrix=manifest.payload.reconciliation.body.payload.matrix;
      const destinationSet=repositoryMatrix(root).filter(row=>row.stage===to);
      requireState(matrix.length===destinationSet.length&&destinationSet.every(peer=>matrix.some(row=>
        row.id===peer.component&&row.release.commit===(peer.component===id?source.commit:peer.commit)))&&
        live.integrationGate===manifest.payload.gate&&manifest.payload.commit===source.commit&&
        manifest.payload.composition.tree===source.tree&&manifest.payload.repositoryId===id&&
        matrix.some(row=>row.id===id&&row.release.commit===source.commit&&
          row.release.artifact===manifest.payload.artifact),'unbound-candidate');
      if(to==='prod')requireState(live.homolog&&intent.homolog===fingerprint(live.homolog),'homolog-required');
      verifyTransition(manifest,keys,live.observed,to==='prod'?live.homolog:null);
      await lease.assertActive();
      requireState(fingerprint(plan(id,to))===fingerprint(current)&&Number.isSafeInteger(intent.expires)&&Date.now()<intent.expires&&
        intent.expires<=Date.now()+300000,'plan-expired');
      assertBoundCheckout(root,component,from,source,repo);
      if(to==='hom'){
        const path=assertBoundCheckout(root,component,to,destination,repo);
        git(path,'merge','--ff-only','--no-edit',source.commit);
        requireState(head(path)===source.commit&&!dirty(path),'homolog-checkout-drift');
      }else{
        requireState(!git(repo,'worktree','list','--porcelain').split('\n').includes('branch '+ref(destination.branch)),'production-mounted');
        git(repo,'update-ref',ref(destination.branch),source.commit,destination.commit);
      }
      await lease.assertActive();
      const result={operation,component:id,from,to,previous:destination.commit,commit:source.commit,
        tree:source.tree,release:intent.release,recordedAt:new Date().toISOString(),published:false};
      writeFileSync(receipt,JSON.stringify(result)+'\n',{flag:'wx',mode:0o600,flush:true});
      return result;
    });
  }
  return {plan,apply};
}

if(process.argv[1]===import.meta.filename){
  const [id,to]=process.argv.slice(2);
  console.log(JSON.stringify(id?promotionPlan(supervisorRoot,id,to):repositoryMatrix(),null,2));
}
