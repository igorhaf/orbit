// All members sign the same final composition. Git still advances one repository
// at a time, so an interruption must leave a durable reconciliation marker.
import {join} from 'node:path';
import {lstatSync,readFileSync,realpathSync,writeFileSync,renameSync} from 'node:fs';
import {fingerprint,requireState,verifyProof,verifyVersionManifest} from '../tools/orbit/generation-baseline.mjs';
import {repositoryMatrix,pendingSet,promotionJournal as journal} from './inventory.mjs';
import {requireNativeStages} from './board-promotions.mjs';
import {nativeComponents} from '../tools/orbit/composition-manifest.mjs';

export const setSchema='orbit.product-promotion-set/1';
const order=[...nativeComponents,'gastro-oceanica','rumo'];
export {pendingSet} from './inventory.mjs';
function advance(matrix,{component,to,source}){
  return matrix.map(r=>r.component===component&&r.stage===to?{...r,commit:source.commit,tree:source.tree}:r);
}

export function planSet(root,to,plan,scope){
  requireState(scope===undefined||scope==='orbita','invalid-promotion-scope');
  requireState(['hom','prod'].includes(to),'invalid-transition');
  const before=repositoryMatrix(root);
  let after=before;
  const steps=[];
  for(const id of scope==='orbita'?nativeComponents:order){
    const current=plan(id,to);
    requireState(current.matrix===fingerprint(before),'plan-expired');
    if(!current.changed)continue;
    requireNativeStages(after,id,to);
    steps.push({...current,matrix:fingerprint(after)});
    after=advance(after,current);
  }
  requireState(fingerprint(repositoryMatrix(root))===fingerprint(before),'plan-expired');
  return {schema:setSchema,...(scope?{scope}:{}),from:to==='hom'?'dev':'hom',to,steps,matrix:fingerprint(before),finalMatrix:fingerprint(after)};
}

export function promotionSets({root,keys,plan,validate,applyOne,checkStep}){
  const makePlan=(to,scope)=>planSet(root,to,plan,scope);
  async function prepare(input){
    const {intent,approval,control,manifests}=structuredClone(input);
    requireState(intent?.plan?.schema===setSchema&&intent.stage===keys.stage&&
      !keys.approver.equals(keys.supervisor)&&verifyProof(approval,keys.approver,intent)&&
      verifyProof(control,keys.supervisor,intent),'unapproved-set');
    const operation=fingerprint(intent);
    const expected=makePlan(intent.plan.to,intent.plan.scope);
    requireState(expected.steps.length>=2&&fingerprint(intent.plan)===fingerprint(expected)&&
      Number.isSafeInteger(intent.expires)&&Date.now()<intent.expires&&intent.expires<=Date.now()+300000,'plan-expired');
    const {steps,to,from}=expected;
    requireState(Array.isArray(manifests)&&manifests.length===steps.length&&Array.isArray(intent.releases)&&
      intent.releases.length===steps.length&&!pendingSet(root),'invalid-promotion-set');
    const initial=repositoryMatrix(root);
    const final=steps.reduce(advance,initial);
    requireState(fingerprint(initial)===expected.matrix&&fingerprint(final)===expected.finalMatrix,'plan-expired');
    const members=[];
    let matrixHash;
    for(const [index,step] of steps.entries()){
      const manifest=manifests[index],record=intent.releases[index];
      requireState(record.component===step.component&&verifyVersionManifest(manifest)&&
        record.release===manifest.manifestSha256,'wrong-set-release');
      const member={manifest,intent:{...record,plan:step,expires:intent.expires,stage:intent.stage}};
      const validated=await validate(member,step,operation,final);
      const hash=manifest.payload.reconciliation.body.payload.matrixHash;
      requireState(!matrixHash||matrixHash===hash,'inconsistent-release-matrix');
      matrixHash=hash;
      checkStep(step);
      members.push({member,validated});
    }
    requireState(Date.now()<intent.expires&&fingerprint(repositoryMatrix(root))===expected.matrix,'plan-expired');
    return {operation,expected,from,to,members,final,expires:intent.expires};
  }
  async function review(input){
    const {operation,expected,from,to,expires}=await prepare(input);
    const changes=expected.steps.map(step=>({component:step.component,source:step.source.commit,
      previous:step.destination.commit,mountedProduction:Boolean(step.checkout)}));
    return {operation,from,to,changes,expires,mountedProduction:changes.some(c=>c.mountedProduction)};
  }
  async function apply(input,{signal}={}){
    const {operation,expected,members,final,from,to}=await prepare(input);
    const path=journal(root),done=join(root,'.git','orbit-promotion-set-'+operation+'.json');
    requireState(realpathSync(join(root,'.git'))===join(root,'.git')&&!lstatSync(done,{throwIfNoEntry:false}),'invalid-set-journal');
    const record={operation,plan:expected};
    const checkMarker=()=>{
      const info=lstatSync(path);
      requireState(info.isFile()&&info.nlink===1&&info.uid===process.getuid()&&!(info.mode&0o077)&&info.size<32768&&
        fingerprint(JSON.parse(readFileSync(path)))===fingerprint(record),'promotion-review-required');
    };
    const results=[];
    for(const [index,{member,validated}] of members.entries()){
      const last=index===members.length-1;
      const group={operation,final,validated,check:()=>index===0?
        requireState(!pendingSet(root),'promotion-review-required'):checkMarker(),
        start:()=>{
          if(index===0)writeFileSync(path,JSON.stringify(record)+'\n',{mode:0o600,flag:'wx',flush:true});
          checkMarker();
        },
        finish:()=>{
          checkMarker();
          if(last){
            requireState(fingerprint(repositoryMatrix(root))===expected.finalMatrix,'post-promotion-drift');
            renameSync(path,done);
          }
        }};
      results.push(await applyOne(member,{signal},group));
    }
    return {operation,from,to,results,published:false};
  }
  return {planSet:makePlan,review,apply};
}
