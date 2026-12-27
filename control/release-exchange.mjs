// Public-key-only preparation for the independent release issuers.
// Output goes to the operator. Never sign, install a record or operate the queue.
import {basename,dirname,join,resolve} from 'node:path';
import {userInfo} from 'node:os';
import {isDeepStrictEqual} from 'node:util';
import {createVersionManifest,fingerprint,hash,requireState,selectCertifiedRelease,validReleaseRows} from '../tools/orbit/generation-baseline.mjs';
import {requestBootstrap} from './bootstrap.mjs';
import {delegation} from './handover.mjs';
import {readPrivateJson,readSettings} from './native-settings.mjs';
import {inspectStableHosts} from './native-traffic.mjs';
import {resolveStableRelease,stableSources,stableTagVerifier} from './stable-release.mjs';

const material=['artifact','version','tag','contract','migrations','scaffold','health'];
const keysOf=value=>Object.keys(value).sort();
const checkedSource=(targets,confirmTag)=>row=>{
  const target=targets.find(t=>t.id===row.id);
  return target&&target.branch===row.branch&&target.tree===row.tree&&target.commit===row.commit&&
    confirmTag(target,row.tag)===true;
};

export function worksheet(request){
  const {backup,registry,hosts,authorities,targets}=request;
  return {backup,registry,hosts,authorities,sequence:null,
    releases:targets.map(({id,repository,branch,commit,tree})=>({id,repository,branch,commit,tree,
      ...Object.fromEntries(material.map(k=>[k,null]))}))};
}

export function unsignedManifest(request,input,confirmTag){
  const form=worksheet(request);
  const {targets,registry}=request;
  requireState(input&&isDeepStrictEqual(keysOf(input),keysOf(form))&&
    ['backup','registry','hosts','authorities'].every(key=>isDeepStrictEqual(input[key],form[key])),'worksheet-drift');
  const {sequence,releases}=input;
  requireState(Number.isSafeInteger(sequence)&&sequence>0,'issuer-sequence-required');
  requireState(Array.isArray(releases)&&releases.length===targets.length&&
    releases.every(row=>row&&isDeepStrictEqual(keysOf(row),keysOf(form.releases[0]))&&
      material.every(key=>typeof row[key]==='string'))&&
    validReleaseRows(targets,releases,checkedSource(targets,confirmTag)),'invalid-release-evidence');
  return createVersionManifest({stage:'prod',operation:'global-reconciled',registry,sequence,releases});
}

export function unsignedObservation(request,receipt,keys,confirmTag,hosts,handover=false,now=Date.now()){
  const {targets,registry}=request;
  requireState(fingerprint(hosts)===request.hosts,'listener-drift');
  const {manifest}=selectCertifiedRelease(targets,[receipt],{stage:'prod',registry,
    approver:keys.approver,supervisor:keys.supervisor,confirm:checkedSource(targets,confirmTag)});
  requireState(manifest,'independent-release-signatures-required');
  const {payload,manifestSha256}=manifest;
  const artifacts=Object.fromEntries(payload.releases.map(r=>[r.id,r.artifact]));
  return {schema:'orbit.stable-observation/1',stage:'prod',registry,sequence:payload.sequence,
    manifest:manifestSha256,hosts:request.hosts,checkedAt:now,artifacts,
    supervisor:{commit:targets[0].commit,healthy:true,...(handover===true?{handover:delegation}:{})}};
}

async function run([mode,backup,pin,file,flag,...extra]){
  const template=mode==='--template';
  requireState(['--template','--manifest','--observe','--check'].includes(mode)&&backup&&pin&&
    (template?file===undefined:Boolean(file))&&!extra.length&&
    (flag===undefined||mode==='--observe'&&flag==='--handover'),'invalid-release-command');
  const request=await requestBootstrap(resolve(backup),pin);
  if(template)return worksheet(request);
  const input=readPrivateJson(dirname(resolve(file)),basename(file),1048576);
  const confirmTag=stableTagVerifier();
  if(mode==='--manifest'){
    const manifest=unsignedManifest(request,input,confirmTag);
    return {manifest,digest:fingerprint(manifest)};
  }
  const {hosts}=await inspectStableHosts();
  requireState(stableSources().registry===request.registry,'stable-source-drift');
  const {keys}=readSettings(join(userInfo().homedir,'.config/orbit/control-git'));
  requireState(Object.entries(keys).every(([id,key])=>
    hash(key.export({type:'spki',format:'der'}))===request.authorities[id]),'authority-drift');
  requireState(fingerprint(hosts)===request.hosts,'listener-drift');
  if(mode==='--observe'){
    const body=unsignedObservation(request,input,keys,confirmTag,hosts,flag==='--handover');
    return {body,digest:fingerprint(body)};
  }
  const result=resolveStableRelease(request,hosts,input,keys,confirmTag);
  requireState(result.status==='resolved','unverified-stable-release');
  return {manifest:result.manifest,expires:result.expires,handover:Boolean(result.handover),installed:false};
}

if(process.argv[1]===import.meta.filename){
  try{console.log(JSON.stringify(await run(process.argv.slice(2)),null,2));}
  catch(error){
    console.error(/^[a-z][a-z0-9-]{1,80}$/.test(error.message)?error.message:'invalid-release-input');
    process.exitCode=1;
  }
}
