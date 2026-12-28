// Produce an unsigned review of the exact Git sources destined for HOM.
// A compatibility receipt and an assembled source tree are not a release.
import {mkdtempSync,readFileSync,rmSync,statfsSync} from 'node:fs';
import {join,resolve} from 'node:path';
import {isDeepStrictEqual} from 'node:util';
import {checkedBackup} from './rehearse-recovery.mjs';
import {layout,repositoryMatrix,verifyDispatchInputs,verifyInitialComposition} from './inventory.mjs';
import {pendingSet,planSet} from './promotion-set.mjs';
import {promotionPlan} from './repositories.mjs';
import {assemble} from './verify-composition.mjs';
import {dirty,fingerprint,requireState} from '../tools/orbit/generation-baseline.mjs';
import {inventoryPreview} from '../tools/orbit/reconciliation-observation.mjs';

const root=resolve(import.meta.dirname,'..');
const clean=()=>requireState(!dirty(root)&&!pendingSet(root),'supervisor-review-required');

export function matchCompatibility(receipt,report,matrix){
  const dev=matrix.filter(row=>row.stage==='dev');
  requireState(receipt.stage==='dev'&&receipt.compatibility.status==='passed'&&
    receipt.compatibility.logSha256===receipt.evidence['sync-composition.log']&&
    report.verification==='passed'&&report.activated===false&&report.stage==='dev'&&
    report.supervisor===receipt.supervisor&&report.tree===receipt.compatibility.tree&&
    dev.length===5&&report.selected.length===dev.length&&dev.every(row=>report.selected.some(source=>
      source.id===row.component&&source.commit===row.commit&&source.tree===row.tree)),'dev-compatibility-drift');
  return {supervisor:report.supervisor,tree:report.tree,log:receipt.compatibility.logSha256,
    sameSupervisor:report.supervisor===matrix[0].commit};
}

export function homReview(directory,pin){
  clean();
  const matrix=repositoryMatrix(root);
  const {storage,composition}=layout(root);
  verifyInitialComposition(root);
  verifyDispatchInputs(root,matrix);
  const {index,checked}=checkedBackup(directory,pin);
  requireState(isDeepStrictEqual(index.matrix,matrix),'recovery-matrix-drift');
  const plan=()=>planSet(root,'hom',(id,to)=>promotionPlan(root,id,to));
  const initial=plan();
  requireState(isDeepStrictEqual(initial,JSON.parse(readFileSync(checked('hom-plan.json')))),'hom-plan-drift');
  const receipt=JSON.parse(readFileSync(join(root,'control/verified-dev.json')));
  for(const [name,sha] of Object.entries(receipt.evidence)){
    checked(name);
    requireState(index.files[name]===sha,'historical-evidence-drift');
  }
  const log=readFileSync(checked('sync-composition.log'),'utf8').trimEnd();
  const compatibility=matchCompatibility(receipt,JSON.parse(log.slice(log.lastIndexOf('\n')+1)),matrix);
  const parent=resolve(root,'..'),disk=statfsSync(parent);
  requireState(disk.bavail*disk.bsize>2*1024**3,'insufficient-review-space');
  const dir=mkdtempSync(join(parent,'.orbit-hom-review-'));
  try{
    const candidate=assemble(dir,root,storage,composition,matrix,'dev');
    const inspection=inventoryPreview(dir);
    requireState(!dirty(dir)&&inspection.grant===false&&inspection.components.some(c=>
      c.component==='control'&&c.kind==='supervisor'&&c.version==='main'),'invalid-hom-inventory');
    clean();
    verifyDispatchInputs(root,matrix);
    requireState(isDeepStrictEqual(initial,plan()),'hom-plan-drift');
    return {schema:'orbit.hom-review/1',supervisor:matrix[0].commit,backup:pin,plan:initial,planHash:fingerprint(initial),
      candidate,compatibility:{...compatibility,sameTree:candidate.tree===compatibility.tree},
      historicalEvidence:Object.keys(receipt.evidence).length,analysis:inspection.policy,
      inventoryHash:inspection.inventoryHash,components:inspection.components,blockers:inspection.blockers,
      approved:false,activated:false};
  }finally{rmSync(dir,{recursive:true,force:true});}
}

if(process.argv[1]===import.meta.filename){
  const observe=process.argv[4]==='--stable';
  requireState(process.argv.length===(observe?5:4),'expected-recovery-directory-and-pin');
  const review=homReview(resolve(process.argv[2]),process.argv[3]);
  if(observe){
    const {inspectControlBase}=await import('./stable-release.mjs');
    const stable=await inspectControlBase();
    requireState(stable.targets[0].commit===review.supervisor&&
      isDeepStrictEqual(review.plan,planSet(root,'hom',(id,to)=>promotionPlan(root,id,to))),'hom-plan-drift');
    review.stable=stable;
    if(stable.localOwner||stable.release.status==='resolved'&&Date.now()<stable.release.expires){
      review.blockers=review.blockers.filter(reason=>reason!=='stable-release-and-supervisor-unobserved'&&
        !(reason==='control-handover-required'&&(stable.localOwner||stable.release.handover)));
    }
  }
  console.log(JSON.stringify(review,null,2));
}
