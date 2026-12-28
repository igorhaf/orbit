// The native supervisor supplies trusted public keys, live observations and the
// physical write coordinator. HTTP inputs can never select a filesystem path.
import {join,resolve} from 'node:path';
import {isDeepStrictEqual} from 'node:util';
import {realpathSync,readFileSync,writeFileSync,existsSync,lstatSync,unlinkSync} from 'node:fs';
import {git,head,dirty,requireState,fingerprint,verifyProof,verifyVersionManifest} from '../tools/orbit/generation-baseline.mjs';
import {verifyLocalDelta} from './connectivity.mjs';
import {verifyTransition} from '../tools/orbit/global-reconciliation.mjs';

import {layout,repositoryMatrix,verifyInitialComposition,verifyDispatchInputs} from './inventory.mjs';
import {pendingSet,planSet,promotionSets,setSchema} from './promotion-set.mjs';
import {requireNativeStages,publishBoardPromotions} from './board-promotions.mjs';
import {withPromotionLease} from './promotion-lease.mjs';
export {repositoryMatrix};
const supervisorRoot=resolve(import.meta.dirname,'..');
const ref=branch=>'refs/heads/'+branch;
function requireSettledTraffic(repo){
  requireState(!lstatSync(join(repo,'orbit-traffic.pending'),{throwIfNoEntry:false}),'deployment-review-required');
}

// A signed plan for a bare ref must never authorize writes to a mounted tree.
function productionCheckout(root,component,repo,destination){
  const marker='branch '+ref(destination.branch);
  const mounts=git(repo,'worktree','list','--porcelain','-z').split('\0\0')
    .map(entry=>entry.split('\0')).filter(entry=>entry.includes(marker));
  if(!mounts.length)return null;
  const checkout=component.checkout;
  requireState(mounts.length===1&&mounts[0][0]==='worktree '+join(root,checkout)&&
    !mounts[0].some(field=>/^(locked|prunable)( |$)/.test(field))&&
    !git(root,'ls-files','--',checkout)&&git(root,'check-ignore','--',checkout+'/')===checkout+'/','unexpected-production-mount');
  assertBoundCheckout(root,component,'prod',destination,repo);
  return checkout;
}

export function promotionPlan(root,id,to){
  const {storage,composition}=layout(root);
  const component=composition.components.find(c=>c.id===id);
  requireState(component&&['hom','prod'].includes(to),'invalid-transition');
  const from=to==='hom'?'dev':'hom',matrix=repositoryMatrix(root);
  const source=matrix.find(r=>r.component===id&&r.stage===from);
  const destination=matrix.find(r=>r.component===id&&r.stage===to);
  const repo=join(storage,id+'.git');
  requireState(git(repo,'merge-base',destination.commit,source.commit)===destination.commit,'not-fast-forward');
  const checkout=to==='prod'?productionCheckout(root,component,repo,destination):null;
  return {schema:'orbit.product-promotion/1',component:id,from,to,source,destination,...(checkout?{checkout}:{}),
    composition:fingerprint(composition),matrix:fingerprint(matrix),changed:source.commit!==destination.commit};
}

function assertBoundCheckout(root,component,stage,row,repo){
  const path=join(root,stage==='prod'?component.checkout:component[stage+'Checkout']);
  requireState(realpathSync(path)===path&&git(path,'rev-parse','--show-toplevel')===path&&
    git(path,'rev-parse','--git-common-dir')===repo&&git(path,'symbolic-ref','HEAD')===ref(row.branch)&&
    head(path)===row.commit&&!dirty(path),'checkout-changed');
  return path;
}

export function productPromotions({root=supervisorRoot,keys,observe,coordinationPool}){
  const {storage,composition}=layout(root);
  const operational=root===supervisorRoot;
  requireState(operational?keys?.stage==='prod':
    keys?.stage==='laboratory'&&storage!==resolve(supervisorRoot,'../orbit-repositories'),'unauthorized-supervisor');
  requireState(typeof coordinationPool?.connect==='function'&&typeof observe==='function','missing-control-dependencies');
  const plan=(id,to)=>promotionPlan(root,id,to);
  function authorized(request){
    const {intent,manifest,approval,control}=request;
    const {component:id,to}=intent.plan;
    const component=composition.components.find(c=>c.id===id);
    requireState(component&&['hom','prod'].includes(to)&&intent.stage===keys.stage&&
      verifyVersionManifest(manifest)&&intent.release===manifest.manifestSha256&&verifyProof(approval,keys.approver,intent)&&
      verifyProof(control,keys.supervisor,intent)&&!keys.approver.equals(keys.supervisor),'unapproved-promotion');
    return {component,id,to,operation:fingerprint(intent)};
  }
  async function validateCandidate({intent,manifest},{component:id,to,source,destination,checkout},operation,final){
    const live=structuredClone(await observe(id,to,manifest.manifestSha256,operation));
    if(operational)requireState(live.observed?.control?.stage==='prod'&&live.observed.control.authority===true&&
      live.observed.control.commit===head(root),'missing-operational-authority');
    const matrix=manifest.payload.reconciliation.body.payload.matrix;
    const refs=final??repositoryMatrix(root);
    const destinationSet=refs.filter(row=>row.stage===to);
    requireState(matrix.length===destinationSet.length&&destinationSet.every(peer=>matrix.some(row=>
      row.id===peer.component&&row.release.commit===(peer.component===id?source.commit:peer.commit)))&&
      live.integrationGate===manifest.payload.gate&&manifest.payload.commit===source.commit&&
      manifest.payload.composition.tree===source.tree&&manifest.payload.repositoryId===id&&
      matrix.some(row=>row.id===id&&row.release.commit===source.commit&&
        row.release.artifact===manifest.payload.artifact),'unbound-candidate');
    requireNativeStages(refs,id,to);
    if(to==='prod')requireState(live.homolog&&intent.homolog===fingerprint(live.homolog),'homolog-required');
    if(checkout){
      const maintenance=live.maintenance;
      requireState(maintenance?.component===id&&maintenance.checkout===checkout&&maintenance.quiescent===true&&
        maintenance.previous===destination.commit&&maintenance.next===source.commit&&
        typeof maintenance.verifiedBackup==='string'&&/^[a-f0-9]{64}$/.test(maintenance.verifiedBackup),'production-maintenance-required');
    }
    const homolog=to==='prod'?live.homolog:null;
    verifyTransition(manifest,keys,live.observed,homolog);
    if(operational&&live.observed.acm?.healthy!==true)
      verifyLocalDelta(git,join(storage,id+'.git'),destination.commit,source.commit,manifest.payload.files);
    return {live,homolog};
  }
  function checkStep(step){
    const c=composition.components.find(item=>item.id===step.component);
    const repo=join(storage,c.id+'.git');
    requireSettledTraffic(repo);
    requireState(!existsSync(join(repo,'orbit-promotion.pending')),'promotion-review-required');
    assertBoundCheckout(root,c,step.from,step.source,repo);
    if(step.to==='hom'||step.checkout)assertBoundCheckout(root,c,step.to,step.destination,repo);
  }
  const sets=promotionSets({root,keys,plan,validate:validateCandidate,applyOne,checkStep});
  function coordinated(input){
    if(input?.intent?.plan?.schema!==setSchema)return false;
    if(operational){
      verifyInitialComposition(root);
      if(input.intent.plan.to==='hom')verifyDispatchInputs(root);
    }
    return true;
  }
  async function review(request){
    if(coordinated(request))return sets.review(request);
    requireState(!pendingSet(root),'promotion-review-required');
    const {component,id,to,operation}=authorized(request);
    const {intent}=request;
    const current=plan(id,to);
    requireState(current.changed&&fingerprint(current)===fingerprint(intent.plan)&&
      Number.isSafeInteger(intent.expires)&&Date.now()<intent.expires&&intent.expires<=Date.now()+300000,'plan-expired');
    requireState(!existsSync(join(storage,id+'.git','orbit-promotion.pending')),'promotion-review-required');
    requireSettledTraffic(join(storage,id+'.git'));
    await validateCandidate(request,current,operation);
    return {operation,component:component.id,from:current.from,to,source:current.source.commit,mountedProduction:Boolean(current.checkout),
      previous:current.destination.commit,release:intent.release,expires:intent.expires};
  }
  async function applyOne(input,{signal}={},group){
    const request=structuredClone(input);
    const {component,id,to,operation}=group?{component:composition.components.find(c=>c.id===request.intent.plan.component),
      id:request.intent.plan.component,to:request.intent.plan.to,operation:group.operation}:authorized(request);
    const {intent,manifest}=request;
    const repo=join(storage,id+'.git');
    const receipt=join(repo,'orbit-promotion-'+operation+'.json');
    const pending=join(repo,'orbit-promotion.pending');
    const deadline=AbortSignal.timeout(60000);
    return withPromotionLease({root,component,repo,operation,mountedProduction:to==='prod'&&intent.plan.checkout===component.checkout,pool:coordinationPool,
      signal:signal?AbortSignal.any([signal,deadline]):deadline},async lease=>{
      await lease.assertActive();
      if(operational)verifyInitialComposition(root);
      if(group)group.check();
      else requireState(!pendingSet(root),'promotion-review-required');
      requireState(!existsSync(pending),'promotion-review-required');
      requireSettledTraffic(repo);
      if(existsSync(receipt)){
        requireState(!group,'promotion-review-required');
        const info=lstatSync(receipt);
        requireState(info.isFile()&&info.nlink===1&&info.uid===process.getuid()&&!(info.mode&0o077)&&info.size<4096,'invalid-receipt');
        const result=JSON.parse(readFileSync(receipt,'utf8'));
        requireState(result.operation===operation&&result.component===id&&result.to===to&&result.from===intent.plan.from&&
          result.release===intent.release&&result.published===false&&result.previous===intent.plan.destination.commit&&
          result.tree===intent.plan.source.tree&&result.commit===intent.plan.source.commit&&result.checkout===intent.plan.checkout&&
          (!result.checkout||/^[a-f0-9]{64}$/.test(result.maintenance))&&
          git(repo,'rev-parse',ref(component.branches[to]))===result.commit,'receipt-drift');
        if(to==='prod')requireState(productionCheckout(root,component,repo,{...intent.plan.destination,commit:result.commit})===
          (intent.plan.checkout??null),'receipt-mount-drift');
        else assertBoundCheckout(root,component,to,{...intent.plan.destination,commit:result.commit},repo);
        return result;
      }
      const current=plan(id,to);
      requireState(current.composition===fingerprint(composition)&&fingerprint(current)===fingerprint(intent.plan)&&current.changed,'plan-expired');
      const {source,destination,from}=current;
      const {live,homolog}=await validateCandidate(request,current,operation,group?.final);
      if(group)requireState(isDeepStrictEqual(group.validated.live,live),'observation-changed');
      await lease.assertActive();
      requireState(fingerprint(plan(id,to))===fingerprint(current)&&Number.isSafeInteger(intent.expires)&&Date.now()<intent.expires&&
        intent.expires<=Date.now()+300000,'plan-expired');
      assertBoundCheckout(root,component,from,source,repo);
      const mounted=to==='hom'||Boolean(current.checkout);
      const path=mounted?assertBoundCheckout(root,component,to,destination,repo):repo;
      await lease.assertActive();
      requireState(isDeepStrictEqual(await observe(id,to,manifest.manifestSha256,operation),live),'observation-changed');
      verifyTransition(manifest,keys,live.observed,homolog);
    if(operational&&live.observed.acm?.healthy!==true)
      verifyLocalDelta(git,join(storage,id+'.git'),destination.commit,source.commit,manifest.payload.files);
      if(to==='prod')requireState(productionCheckout(root,component,repo,destination)===(current.checkout??null),'production-mount-drift');
      requireState(Date.now()<intent.expires,'plan-expired');
      const finalRefs=repositoryMatrix(root);
      requireState(fingerprint(finalRefs)===current.matrix,'plan-expired');
      requireNativeStages(finalRefs,id,to);
      // If ownership or the process is lost after this point, leave the
      // attempt visible for reconciliation. Never retry or roll back blindly.
      const mount=current.checkout?{checkout:current.checkout,maintenance:fingerprint(live.maintenance)}:{};
      const attempt={operation,component:id,from,to,previous:destination.commit,commit:source.commit,release:intent.release,...mount};
      group?.start();
      writeFileSync(pending,JSON.stringify(attempt)+'\n',{flag:'wx',mode:0o600,flush:true});
      requireSettledTraffic(repo);
      await lease.mutate(path,mounted?['merge','--ff-only','--no-edit','--no-overwrite-ignore',source.commit]:
        ['update-ref',ref(destination.branch),source.commit,destination.commit]);
      if(mounted)assertBoundCheckout(root,component,to,{...destination,commit:source.commit},repo);
      const expected=repositoryMatrix(root).map(row=>row.component===id&&row.stage===to?destination:row);
      requireState(git(repo,'rev-parse',ref(destination.branch))===source.commit&&fingerprint(expected)===current.matrix,
        'post-promotion-drift');
      await lease.assertActive();
      const result={...attempt,tree:source.tree,recordedAt:new Date().toISOString(),published:false};
      writeFileSync(receipt,JSON.stringify(result)+'\n',{flag:'wx',mode:0o600,flush:true});
      requireState(fingerprint(JSON.parse(readFileSync(pending,'utf8')))===fingerprint(attempt),'promotion-review-required');
      unlinkSync(pending);
      group?.finish();
      if(operational&&!pendingSet(root)){
        try{publishBoardPromotions()}catch{console.warn('board-promotion-projection-pending')}
      }
      return result;
    });
  }
  const apply=(input,options)=>coordinated(input)?sets.apply(input,options):applyOne(input,options);
  return {plan,planSet:sets.planSet,review,apply};
}

if(process.argv[1]===import.meta.filename){
  const [id,to]=process.argv.slice(2);
  const result=['--set','--orbita'].includes(id)?planSet(supervisorRoot,to,(name,stage)=>promotionPlan(supervisorRoot,name,stage),
    id==='--orbita'?'orbita':undefined):
    id?promotionPlan(supervisorRoot,id,to):repositoryMatrix();
  console.log(JSON.stringify(result,null,2));
}
