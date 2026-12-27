// Deployment is a separate signed operation after Git promotion. The traffic
// switch never interprets a Git receipt alone as permission to cut over.
import {join,resolve} from 'node:path';
import {lstatSync,unlinkSync,writeFileSync} from 'node:fs';
import {git,dirty,fingerprint,head,requireState,verifyProof} from '../tools/orbit/generation-baseline.mjs';
import {verifyLocalDelta} from './connectivity.mjs';
import {verifyTransition} from '../tools/orbit/global-reconciliation.mjs';
import {layout,repositoryMatrix} from './inventory.mjs';
import {readPrivateJson} from './native-settings.mjs';
import {pendingSet} from './promotion-set.mjs';

const supervisor=resolve(import.meta.dirname,'..');
const hash=value=>typeof value==='string'&&/^[a-f0-9]{64}$/.test(value);

// Claim the signed operation before switching. A crash leaves the claim for
// reconciliation, even if it happens between publishing the receipt and cleanup.
export function deploymentJournal(root){
  const {storage}=layout(root);
  return (plan,operation)=>{
    requireState(hash(operation)&&['workspace','forge','rumo','gastro-oceanica'].includes(plan.component),'invalid-switch');
    const repo=join(storage,plan.component+'.git');
    const marker='orbit-traffic.pending',path=join(repo,marker);
    const receipt=join(repo,'orbit-traffic-'+operation+'.json');
    const record={operation,plan,startedAt:Date.now()};
    const write=(file,entry)=>writeFileSync(file,JSON.stringify(entry)+'\n',{flag:'wx',mode:0o600,flush:true});
    requireState(!lstatSync(receipt,{throwIfNoEntry:false}),'deployment-already-attempted');
    write(path,record);
    requireState(!pendingSet(root)&&!lstatSync(join(repo,'orbit-promotion.pending'),{throwIfNoEntry:false}),
      'promotion-review-required');
    return result=>{
      requireState(fingerprint(readPrivateJson(repo,marker,4096))===fingerprint(record),'deployment-review-required');
      write(receipt,{...record,result,recordedAt:Date.now()});
      unlinkSync(path);
    };
  };
}

export function deploymentAuthorizer({root,keys,pending,observe}){
  const operational=root===supervisor;
  const {storage}=layout(root);
  requireState(operational?keys.stage==='prod':keys.stage==='laboratory'&&
    storage!==resolve(supervisor,'../orbit-repositories'),'unauthorized-supervisor');
  return (plan,operation)=>{
    const {component,previous,next}=plan;
    requireState(hash(operation)&&plan.schema==='orbit.traffic-switch/1'&&
      ['workspace','forge','rumo','gastro-oceanica'].includes(component),'invalid-switch');
    const requests=pending().filter(row=>fingerprint(row.intent)===operation);
    requireState(requests.length===1,'withdrawn-deployment');
    const {intent,approval,control,manifest}=requests[0];
    requireState(intent.stage===keys.stage&&intent.action==='deploy'&&hash(intent.promotion)&&
      hash(intent.receipt)&&hash(intent.coexistence)&&hash(intent.homolog)&&
      fingerprint(intent.plan)===fingerprint(plan)&&intent.release===manifest.manifestSha256&&
      !keys.approver.equals(keys.supervisor)&&verifyProof(approval,keys.approver,intent)&&
      verifyProof(control,keys.supervisor,intent),'unapproved-deployment');
    const repo=join(storage,component+'.git');
    requireState(!pendingSet(root)&&!lstatSync(join(repo,'orbit-promotion.pending'),{throwIfNoEntry:false}),
      'promotion-review-required');
    const receipt=readPrivateJson(repo,'orbit-promotion-'+intent.promotion+'.json',4096);
    const matrix=repositoryMatrix(root);
    const row=matrix.find(r=>r.component===component&&r.stage==='prod');
    requireState(fingerprint(receipt)===intent.receipt&&receipt.operation===intent.promotion&&
      receipt.component===component&&receipt.from==='hom'&&receipt.to==='prod'&&receipt.previous===previous.commit&&
      receipt.release===intent.release&&receipt.commit===next.commit&&receipt.commit===row.commit&&
      receipt.tree===row.tree&&manifest.payload.repositoryId===component&&manifest.payload.commit===row.commit&&
      manifest.payload.composition.tree===row.tree&&manifest.payload.artifact===next.artifact,'wrong-deployment-receipt');
    const live=observe(component,'prod',intent.release,operation);
    requireState(live.homolog&&fingerprint(live.homolog)===intent.homolog&&
      live.integrationGate===manifest.payload.gate&&live.coexistence===intent.coexistence,'missing-deployment-evidence');
    if(operational)requireState(live.observed.control?.stage==='prod'&&live.observed.control.authority===true&&
      live.observed.control.commit===head(root)&&!dirty(root),'inactive-control');
    verifyTransition(manifest,keys,live.observed,live.homolog);
    if(operational&&live.observed.acm?.healthy!==true)
      verifyLocalDelta(git,repo,receipt.previous,receipt.commit,manifest.payload.files);
    const releases=manifest.payload.reconciliation.body.payload.matrix;
    const production=matrix.filter(r=>r.stage==='prod');
    requireState(production.length===releases.length&&production.every(r=>releases.some(item=>
      item.id===r.component&&item.release.commit===r.commit&&(item.id!==component||item.release.artifact===next.artifact))),
      'deployment-matrix-drift');
    const now=Date.now();
    requireState(Number.isSafeInteger(intent.expires)&&intent.expires>now&&intent.expires<=now+300000,'deployment-expired');
    return operation;
  };
}
