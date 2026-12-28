// The Forge host assembles a release from reconciled components. Neither
// credentials nor authority to change Git or traffic enter this process.
import {createPublicKey} from 'node:crypto';
import {lstatSync,readFileSync} from 'node:fs';
import {homedir} from 'node:os';
import {join,resolve} from 'node:path';
import {isDeepStrictEqual} from 'node:util';
import {createVersionManifest,dirty,fingerprint,git,hash,requireState,verifyProof,verifyVersionManifest} from './generation-baseline.mjs';
import {verifyTransition} from './global-reconciliation.mjs';
import {deliverProposal,publish} from './forge-delivery.mjs';
import {forgeDelivery} from '../../control/forge-delivery.mjs';
import {layout,pendingSet,repositoryMatrix} from '../../control/inventory.mjs';
import {productPromotions} from '../../control/repositories.mjs';
import {changeFiles} from '../../control/connectivity.mjs';
import {readPrivateJson,checkPrivateDirectory} from '../../control/native-settings.mjs';

const host=resolve(import.meta.dirname,'../..');
const identities=['approver','supervisor'];
const keyId=key=>hash(key.export({type:'spki',format:'der'}));

function publicIdentities(base){
  checkPrivateDirectory(base);
  const entries=identities.map(role=>{
    const file=join(base,role+'.pem'),stat=lstatSync(file);
    requireState(stat.isFile()&&stat.size<512&&stat.uid===process.getuid()&&!(stat.mode&0o022),'invalid-authority');
    const pem=readFileSync(file,'utf8');
    requireState(pem.startsWith('-----BEGIN PUBLIC KEY-----'),'invalid-public-key');
    const key=createPublicKey(pem);
    requireState(key.asymmetricKeyType==='ed25519','invalid-public-key');
    return [role,key];
  });
  return {stage:'prod',...Object.fromEntries(entries)};
}

// Reconstruct only fields covered by the component's reconciliation and the
// physical Git delta. verifyTransition below checks both issuers, the complete
// matrix and the live observation before any review is published.
function releaseMember(source,record){
  const {component,files,commit,tree,stage}=source.payload;
  const {live,reconciliation}=record;
  const body=reconciliation?.body?.payload;
  requireState(record.source===source.manifestSha256&&body?.stage===stage&&
    body.revision===commit&&body.tree===tree&&body.diff===fingerprint(files)&&
    live?.observed&&live.integrationGate===body.gate,'wrong-component-reconciliation');
  const manifest=createVersionManifest({operation:'candidate-only',environment:stage,
    repositoryId:component,origin:body.origin,commit,version:body.version,tag:body.tag,
    artifact:body.artifact,configuration:body.settings,files,composition:{tree,hash:body.source},
    gate:body.gate,reconciliation});
  return {manifest,live};
}

export async function assembleRelease({root,directory,keys,to}){
  requireState(['hom','prod'].includes(to)&&keys.stage===(root===host?'prod':'laboratory')&&
    !keys.approver.equals(keys.supervisor),'invalid-release-host');
  checkPrivateDirectory(directory);
  const inputs=new Map();
  const read=name=>{
    const file=name+'-'+to+'.json';
    if(!lstatSync(join(directory,file),{throwIfNoEntry:false}))return;
    return readPrivateJson(directory,file,2097152);
  };
  const input=name=>{
    const value=read(name);
    inputs.set(name,value);
    return value;
  };
  const matrix=repositoryMatrix(root),revision=matrix[0].commit;
  const report=forgeDelivery(directory).compatibility(matrix,to);
  if(!report)return {to,status:'awaiting-compatibility'};
  const {storage,composition}=layout(root);
  const current=()=>{
    requireState(!dirty(root)&&!pendingSet(root)&&isDeepStrictEqual(matrix,repositoryMatrix(root))&&
      isDeepStrictEqual(report,read('compatibility'))&&
      [...inputs].every(([name,value])=>isDeepStrictEqual(value,read(name))),'release-input-changed');
  };
  const save=(name,data)=>{
    if(isDeepStrictEqual(read(name),data)){current();return;}
    publish(directory,name+'-'+to+'.json',data,current);
  };
  const observations={};
  const manager=productPromotions({root,keys,coordinationPool:{connect(){throw Error('release-review-only');}},
    observe:id=>observations[id]?.live});
  const set=manager.planSet(to,'orbita'),steps=set.steps,multi=steps.length>1;
  const plan=multi?set:steps[0];
  requireState(steps.length&&report.plan===fingerprint(plan),'wrong-release-plan');
  const request={schema:'orbit.forge/release-request/1',stage:keys.stage,plan,compatibility:fingerprint(report),
    authorities:Object.fromEntries(identities.map(role=>[role,keyId(keys[role])])),
    components:steps.map(({component,source,destination})=>{
      const repo=join(storage,component+'.git');
      const files=changeFiles(git,repo,destination.commit,source.commit);
      const diff=git(repo,'diff','--no-ext-diff','--no-textconv','--binary','--full-index',destination.commit,source.commit,'--');
      return {component,files,canonicalDiffSha256:hash(diff)};
    })};
  save('request',request);
  const id=fingerprint(request);
  const sources=steps.map(({component,source,destination},index)=>{
    const manifest=createVersionManifest({schema:'orbit.forge/source/1',stage:keys.stage,
      request:id,to,supervisor:revision,compatibility:request.compatibility,
      ...request.components[index],branch:source.branch,commit:source.commit,tree:source.tree,
      previous:destination.commit});
    save('source-'+component,manifest);
    return manifest;
  });
  let candidate=input('candidate');
  if(candidate?.request!==id){
    const records=steps.map(({component})=>input('reconciliation-'+component));
    const missing=steps.filter((_,i)=>records[i]?.source!==sources[i].manifestSha256)
      .map(step=>step.component);
    if(missing.length)return {to,id,status:'awaiting-reconciled-components',missing};
    const members=sources.map((source,i)=>releaseMember(source,records[i]));
    requireState(records.every(r=>Number.isSafeInteger(r.expires)),'invalid-release-candidate');
    candidate={request:id,members,expires:Math.min(...records.map(r=>r.expires))};
  }
  const {members,expires}=candidate;
  requireState(Array.isArray(members)&&members.length===steps.length&&Number.isSafeInteger(expires)&&
    expires>Date.now()&&expires<=Date.now()+300000,'invalid-release-candidate');
  const manifests=[],releases=[];
  let matrixHash;
  for(const [i,step] of steps.entries()){
    const {component,source}=step,{manifest,live}=members[i];
    const body=manifest?.payload,observed=live?.observed;
    requireState(verifyVersionManifest(manifest)&&body.repositoryId===component&&body.commit===source.commit&&
      body.composition.tree===source.tree&&Array.isArray(body.files)&&
      isDeepStrictEqual([...body.files].sort(),request.components[i].files)&&live.integrationGate===body.gate&&
      observed.control?.stage===keys.stage&&observed.control.authority===true&&observed.control.commit===revision&&
      expires<=observed.checkedAt+60000,'wrong-release-component');
    if(to==='prod')requireState(live.homolog,'homolog-required');
    verifyTransition(manifest,keys,observed,to==='prod'?live.homolog:null);
    const reconciliation=body.reconciliation.body.payload;
    requireState(expires<=reconciliation.expires&&(!matrixHash||matrixHash===reconciliation.matrixHash)&&
      reconciliation.matrix.length===report.selected.length&&report.selected.every(row=>
        reconciliation.matrix.some(peer=>peer.id===row.id&&peer.release.commit===row.commit&&
          (peer.id!==component||peer.release.artifact===body.artifact))),'wrong-release-matrix');
    matrixHash=reconciliation.matrixHash;
    manifests.push(manifest);
    releases.push({component,release:manifest.manifestSha256,homolog:to==='prod'?fingerprint(live.homolog):null});
  }
  const intent={stage:keys.stage,plan,expires,...(multi?{releases}:{release:releases[0].release,homolog:releases[0].homolog})};
  const operation=fingerprint(intent);
  for(const [i,{component,release}] of releases.entries()){
    observations[component]={schema:'orbit.control-observation/1',stage:keys.stage,revision,
      composition:fingerprint(composition),operation,component,to,release,live:members[i].live};
  }
  const challenge={schema:'orbit.forge/release-review/1',request:id,intent,observations};
  save('review',challenge);
  const review=fingerprint(challenge);
  const responses=identities.map(input);
  if(responses.some(r=>!r||r.review!==review))return {to,id,review,status:'awaiting-decisions'};
  const attest=(subject,select)=>{
    const [approval,control]=responses.map(select);
    requireState(verifyProof(approval,keys.approver,subject)&&verifyProof(control,keys.supervisor,subject),
      'invalid-release-decision');
    return {approval,control};
  };
  const witnesses=Object.fromEntries(Object.entries(observations).map(([component,body])=>
    [component,{body,...attest(body,r=>r.observations?.[component])}]));
  const proposal={intent,...attest(intent,r=>r.intent),...(multi?{manifests,witnesses}:
    {manifest:manifests[0],witness:witnesses[steps[0].component]})};
  const reviewed=await manager.review(proposal);
  requireState(reviewed.operation===operation,'release-review-mismatch');
  current();
  if(isDeepStrictEqual(read('promotion'),proposal))return {to,operation,status:'already-delivered'};
  return {...deliverProposal(proposal,root,directory),status:'delivered'};
}

if(process.argv[1]===import.meta.filename){
  const home=join(homedir(),'.config/orbit');
  try{
    const keys=publicIdentities(join(home,'control-identities'));
    const result=await assembleRelease({root:host,directory:join(home,'forge-releases'),keys,to:process.argv[2]});
    console.log(JSON.stringify(result));
  }catch(error){
    console.error('Entrega do Forge interrompida.',/^[a-z-]{3,60}$/.test(error.message)?error.message:'invalid-release-input');
    process.exitCode=1;
  }
}
