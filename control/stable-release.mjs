// Read-only comparison. The branch tips describe sources on disk, not the
// loaded binaries. Only the independent release and live proofs can bind them.
import {lstatSync,realpathSync} from 'node:fs';
import {userInfo} from 'node:os';
import {join,resolve} from 'node:path';
import {isDeepStrictEqual} from 'node:util';
import {git,inspectTree,requireState,fingerprint,verifyProof,selectCertifiedRelease} from '../tools/orbit/generation-baseline.mjs';
import {originalRoots,readStableRoots} from '../tools/orbit/stable-sources.mjs';
import {handoverFromObservation,localAuthority} from './handover.mjs';
import {layout,pendingSet,repositoryMatrix} from './inventory.mjs';
import {inspectStableHosts} from './native-traffic.mjs';
import {readPrivateJson,readSettings} from './native-settings.mjs';

const root=resolve(import.meta.dirname,'..');
const blocked=reason=>({status:'blocked',reason,baseline:null});
const hex=/^[0-9a-f]{64}$/;

export function stableSources(directory=root){
  const {composition,storage}=layout(directory),matrix=repositoryMatrix(directory);
  const roots=readStableRoots(directory),legacy=roots===originalRoots;
  const main=matrix[0];
  requireState(!pendingSet(directory)&&inspectTree(directory,main,main.commit).status==='aligned','unstable-supervisor');
  const targets=[{id:'supervisor',repository:'orbit',branch:'main',commit:main.commit,tree:main.tree,path:'.'}];
  const production=[];
  for(const c of composition.components){
    const pin=matrix.find(row=>row.component===c.id&&row.stage==='prod');
    const repo=join(storage,c.repository+'.git');
    for(const name of ['orbit-promotion.pending','orbit-traffic.pending'])
      requireState(!lstatSync(join(repo,name),{throwIfNoEntry:false}),'unfinished-transition');
    const path=roots[c.id];
    if(!legacy){
      const checkout=join(directory,path);
      requireState(path===c.checkout&&realpathSync(checkout)===checkout&&
        git(checkout,'rev-parse','--path-format=absolute','--git-common-dir')===repo&&
        inspectTree(checkout,pin,pin.commit).status==='aligned','unverified-stable-checkout');
    }
    const {repository,branch,commit}=legacy?main:pin;
    const tree=legacy?git(directory,'rev-parse',main.commit+':'+path):pin.tree;
    targets.push({id:c.id,repository,branch,commit,tree,path:legacy?path:'.'});
    production.push({id:c.id,repository:pin.repository,branch:pin.branch,commit:pin.commit,tree:pin.tree,
      sameSourceTree:tree===pin.tree,mounted:!legacy});
  }
  const mode=legacy?'monorepo':'separate';
  const registry=fingerprint({schema:'orbit.stable-sources/1',mode,composition,targets});
  return {mode,registry,targets,production};
}

export function resolveStableRelease(snapshot,hosts,proof,keys,confirmTag,now=Date.now()){
  const {registry,targets}=snapshot;
  const channels=targets.filter(t=>!['supervisor','core'].includes(t.id)).flatMap(t=>['api','web'].map(c=>t.id+'/'+c)).sort();
  requireState(targets.length===4&&new Set(targets.map(t=>t.id)).size===4&&channels.length===4&&
    targets[0].id==='supervisor'&&targets[0].branch==='main'&&targets[0].repository==='orbit'&&
    isDeepStrictEqual(hosts.map(h=>h.component+'/'+h.channel).sort(),channels)&&
    hosts.every(h=>hex.test(h.identity))&&new Set(hosts.map(h=>h.identity)).size===4,'incomplete-live-observation');
  if(!proof)return {status:'unproven',reason:'global-release-evidence-required',baseline:null};
  const {receipts,observation}=proof;
  const body=observation?.body;
  if(!Array.isArray(receipts)||!receipts.length||!body||body.schema!=='orbit.stable-observation/1'||
    body.stage!=='prod'||body.registry!==registry||body.hosts!==fingerprint(hosts)||
    body.supervisor?.commit!==targets[0].commit||body.supervisor?.healthy!==true||
    !Number.isSafeInteger(body.checkedAt)||body.checkedAt>now||now-body.checkedAt>=60000||
    !Number.isSafeInteger(body.sequence)||body.sequence<1||!body.artifacts||
    !verifyProof(observation.approval,keys.approver,body)||!verifyProof(observation.control,keys.supervisor,body))
    return blocked('unverified-stable-observation');
  const selected=selectCertifiedRelease(targets,receipts,{stage:'prod',registry,
    approver:keys.approver,supervisor:keys.supervisor,minimumSequence:body.sequence,
    confirm:row=>{
      const src=targets.find(t=>t.id===row.id);
      return row.commit===src.commit&&row.tree===src.tree&&row.branch===src.branch&&
        Object.hasOwn(body.artifacts,row.id)&&body.artifacts[row.id]===row.artifact&&confirmTag(src,row.tag)===true;
    }});
  if(!selected.manifest)return selected;
  const {payload,manifestSha256}=selected.manifest;
  if(body.manifest!==manifestSha256||body.sequence!==payload.sequence||
    Object.keys(body.artifacts).length!==targets.length)return blocked('stable-observation-drift');
  return {status:'resolved',baseline:targets[0].commit,manifest:manifestSha256,sequence:payload.sequence,
    handover:handoverFromObservation(proof,manifestSha256),
    scopes:targets.map(({id,repository,branch,commit,tree})=>({id,repository,branch,commit,tree})),
    checkedAt:body.checkedAt,expires:body.checkedAt+60000};
}

export function stableTagVerifier(){
  const {storage}=layout(root);
  return function confirmTag(source,tag){
    const repo=source.repository==='orbit'?root:join(storage,source.repository+'.git');
    const ref='refs/tags/'+tag;
    try{
      return git(repo,'cat-file','-t',ref)==='tag'&&git(repo,'rev-parse','--verify',ref+'^{commit}')===source.commit;
    }catch{return false}
  };
}

const directory=join(userInfo().homedir,'.config/orbit/control-git');

export async function inspectControlBase(){
  const settings=join(directory,'settings.json');
  if(!lstatSync(settings,{throwIfNoEntry:false}))return inspectStableRelease();
  const {config}=readSettings(directory);
  if(config.authority!=='local-owner')return inspectStableRelease();
  const snapshot=await inspectSources(true);
  requireState(isDeepStrictEqual(config,readSettings(directory).config),'stable-authority-drift');
  return {...snapshot,localOwner:localAuthority(snapshot,snapshot.targets[0].commit)};
}

export function inspectStableRelease(){return inspectSources(false);}
async function inspectSources(local){
  const snapshot=stableSources();
  const name='stable-release.json';
  const read=()=>!local&&lstatSync(join(directory,name),{throwIfNoEntry:false})?readPrivateJson(directory,name,1048576):null;
  const proof=read();
  const keys=proof?readSettings(directory).keys:null;
  const {hosts}=await inspectStableHosts();
  const confirmTag=stableTagVerifier();
  requireState(isDeepStrictEqual(snapshot,stableSources())&&isDeepStrictEqual(proof,read()),'stable-release-drift');
  if(proof){
    const current=readSettings(directory).keys;
    requireState(keys.approver.equals(current.approver)&&keys.supervisor.equals(current.supervisor),'stable-authority-drift');
  }
  const release=resolveStableRelease(snapshot,hosts,proof,keys,confirmTag);
  if(local)release.reason='local-owner-no-certification';
  return {...snapshot,hosts:fingerprint(hosts),channels:hosts.length,release,activated:false,approved:false};
}

if(process.argv[1]===import.meta.filename){
  requireState(process.argv.length===2,'unexpected-arguments');
  console.log(JSON.stringify(await inspectStableRelease(),null,2));
}
