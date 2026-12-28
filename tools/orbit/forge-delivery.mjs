// Host-side adapter for the existing Forge → Core verification. The isolated
// product processes never receive access to Control's configuration or queue.
import {mkdirSync,writeFileSync,renameSync,rmSync} from 'node:fs';
import {join,resolve} from 'node:path';
import {userInfo} from 'node:os';
import {randomUUID} from 'node:crypto';
import {dirty,fingerprint,requireState} from './generation-baseline.mjs';
import {repositoryMatrix,pendingSet} from '../../control/inventory.mjs';
import {checkPrivateDirectory} from '../../control/native-settings.mjs';
import {verifyComposition} from '../../control/verify-composition.mjs';
import {forgeDelivery} from '../../control/forge-delivery.mjs';
import {planSet} from '../../control/promotion-set.mjs';
import {promotionPlan} from '../../control/repositories.mjs';

const root=resolve(import.meta.dirname,'../..');
const directory=join(userInfo().homedir,'.config/orbit/forge-releases');
export function publish(dir,name,data,current){
  checkPrivateDirectory(dir);
  const tmp=join(dir,'.'+randomUUID());
  const bytes=JSON.stringify(data)+'\n';
  requireState(Buffer.byteLength(bytes)<=2097152,'delivery-too-large');
  try{
    writeFileSync(tmp,bytes,{mode:0o600,flag:'wx',flush:true});
    current();
    renameSync(tmp,join(dir,name));
  }finally{rmSync(tmp,{force:true});}
}

// The release pipeline supplies the completed proposal. Never create a release
// from a compatibility report or grant the producer access to the Control queue.
export function deliverProposal(proposal,base=root,dir=directory){
  const {intent}=proposal,to=intent?.plan?.to;
  requireState(['hom','prod'].includes(to),'invalid-target');
  const matrix=repositoryMatrix(base);
  const report=forgeDelivery(dir).compatibility(matrix,to);
  const set=planSet(base,to,(id,target)=>promotionPlan(base,id,target),'orbita');
  const plan=set.steps.length===1?set.steps[0]:set;
  requireState(set.steps.length&&report&&report.plan===fingerprint(plan)&&report.plan===fingerprint(intent.plan)&&
    proposal.approval&&proposal.control&&(set.steps.length===1?proposal.witness&&proposal.manifest:
      proposal.manifests?.length===set.steps.length&&set.steps.every(s=>proposal.witnesses?.[s.component])),
    'incomplete-forge-proposal');
  publish(dir,'promotion-'+to+'.json',proposal,()=>{
    requireState(!pendingSet(base)&&fingerprint(repositoryMatrix(base))===report.matrix&&
      Number.isSafeInteger(intent.expires)&&Date.now()<intent.expires&&intent.expires<=Date.now()+300000,'outdated-forge-proposal');
  });
  return {operation:fingerprint(intent),to,delivered:true,activated:false};
}
export function deliverCompatibility(to){
  requireState(['hom','prod'].includes(to),'invalid-target');
  const matrix=repositoryMatrix(root);
  const current=()=>requireState(!dirty(root)&&!pendingSet(root)&&
    fingerprint(repositoryMatrix(root))===fingerprint(matrix),'changed-delivery-inputs');
  current();
  const set=planSet(root,to,(id,target)=>promotionPlan(root,id,target),'orbita');
  requireState(set.steps.length>0,'no-native-changes');
  const plan=set.steps.length===1?set.steps[0]:set;
  const report=verifyComposition(set.from,{nativeTarget:to});
  current();
  mkdirSync(directory,{recursive:true,mode:0o700});
  const record={...report,matrix:set.matrix,plan:fingerprint(plan),checkedAt:new Date().toISOString()};
  publish(directory,'compatibility-'+to+'.json',record,current);
  return record;
}
if(process.argv[1]===import.meta.filename){
  if(process.argv[2]==='--publish'){
    let size=0;
    const chunks=[];
    for await(const chunk of process.stdin){
      size+=chunk.length;
      requireState(size<=2097152,'delivery-too-large');
      chunks.push(chunk);
    }
    console.log(JSON.stringify(deliverProposal(JSON.parse(Buffer.concat(chunks)))));
  }else console.log(JSON.stringify(deliverCompatibility(process.argv[2])));
}
