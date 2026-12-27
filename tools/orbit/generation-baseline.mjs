import {forgePackage,coreSource} from './host-sources.mjs';
import {execFileSync} from 'node:child_process';
import {createHash,verify} from 'node:crypto';
import {createRequire} from 'node:module';
import {existsSync,readFileSync,realpathSync,lstatSync} from 'node:fs';
import {join,resolve} from 'node:path';
import {buildCatalog} from './catalog.mjs';
import {inspectShared} from './shared.mjs';
import {loadWorkspaceConfig} from './workspace-config.mjs';
import {validateTargets,topology} from './topology.mjs';
import {scopedTargets} from './reverse-inventory.mjs';

const require=createRequire(forgePackage);
const {require:load}=require('tsx/cjs/api');
const versioning=load(join(coreSource,'git/versioning.ts'),import.meta.url);
export const {createVersionManifest,verifyVersionManifest,formalTagName,formalVersionTagMessage,cardCommitMessage}=versioning;
export const hash = bytes=>createHash('sha256').update(bytes).digest('hex');
export const fingerprint = value=>createVersionManifest({value}).manifestSha256;
export const stamp = file=>hash(readFileSync(file));
export const requireState=(ok,code)=>{if(!ok)throw new Error(code);};
export const cleanEnv={PATH:'/usr/bin:/bin',LANG:'C.UTF-8',HOME:'/nonexistent',TZ:'UTC',
  GIT_CONFIG_NOSYSTEM:'1',GIT_CONFIG_GLOBAL:'/dev/null',GIT_OPTIONAL_LOCKS:'0',
  GIT_NO_REPLACE_OBJECTS:'1',GIT_ALLOW_PROTOCOL:'',GIT_TERMINAL_PROMPT:'0'};

export function git(root,...args) {
  return execFileSync('/usr/bin/git',['-c','core.hooksPath=/dev/null','-c','core.fsmonitor=false','-c','commit.gpgSign=false',
    '-c','core.untrackedCache=false','-c','user.name=Orbit DEV','-c','user.email=orbit@dev.invalid',...args],
    {cwd:root,env:cleanEnv,stdio:['ignore','pipe','pipe'],timeout:30000,encoding:'utf8',maxBuffer:16*1024*1024}).trimEnd();
}
export const head=dir=>git(dir,'rev-parse','--verify','HEAD^{commit}');
export const dirty=dir=>Boolean(git(dir,'status','--porcelain','--untracked-files=all','--ignore-submodules=none'));
const read=(root,file)=>JSON.parse(readFileSync(join(root,file),'utf8'));
const optional=(root,file)=>existsSync(join(root,file))?stamp(join(root,file)):null;
const tip=(repo,name)=>git(repo,'for-each-ref','--format=%(objectname) %(refname)',name).split('\n')
  .find(line=>line.endsWith(' '+name))?.split(' ')[0]??null;

export function sourceComposition(root,observeCatalog) {
  const revision=head(root),config=loadWorkspaceConfig(root);
  const shared=inspectShared({root,config});
  const differences=[...shared.diagnostics.map(item=>item.code),...shared.projections.map(item=>'projection:'+item.path),
    ...shared.locks.map(item=>'lock:'+item.path)];
  const catalog=buildCatalog(root,config,undefined,{cache:false});
  for(const item of catalog.diagnostics)if(item.severity==='error')differences.push((item.runtime??'global')+':'+item.code);
  observeCatalog?.(catalog,config);
  const runtimes=config.runtimes.map(runtime=>{
    const app=runtime.app,info=catalog.runtimes.find(item=>item.id===runtime.id);
    const plugins=info.plugins.filter(item=>item.registered);
    // Reuse the DA catalog, including the registered projection of the host.
    const contracts=plugins.map(({id,version,parentPlugin,dependencies,coreCompatibility,capabilities,events})=>({
      id,version,parentPlugin:parentPlugin??null,dependencies,coreCompatibility:coreCompatibility??null,capabilities,events}));
    const migrations=git(root,'ls-tree','-r',revision,'--',app+'/apps/api/sql/migrations');
    return {id:runtime.id,app,tree:git(root,'rev-parse',revision+':'+app),version:read(root,app+'/apps/api/package.json').version??null,
      contract:fingerprint(JSON.parse(JSON.stringify(contracts))),plugins:plugins.length,api:info.coreVersion??null,
      dependencies:optional(root,app+'/package-lock.json'),projection:optional(root,app+'/orbit.shared-lock.json'),
      migrations:hash(migrations)};
  });
  const sharedPackages=shared.packages.map(({id,version,integrity})=>({id,version,integrity}));
  const scaffold=optional(root,'packages/orbit-core/scaffold/product-manifest.json');
  const components=Object.fromEntries(config.sharedPackages.map(pkg=>[pkg.id,git(root,'rev-parse',revision+':'+pkg.path)]));
  const inventory={runtimes,sharedPackages,components,scaffold,registry:optional(root,'workspace/app/apps/api/config/environment-catalog.json'),
    sourceConfig:stamp(join(root,'orbit.workspace.json'))};
  return {revision,tree:git(root,'rev-parse',revision+'^{tree}'),...inventory,hash:fingerprint(inventory),differences};
}

export function verifyProof(proof,publicKey,expected){
  return Boolean(proof && typeof proof.signature==='string' && publicKey && proof.digest===fingerprint(expected) &&
    verify(null,Buffer.from(proof.digest),publicKey,Buffer.from(proof.signature,'base64')));
}

function certified(proof,policy,targets) {
  const payload=proof?.manifest?.payload;
  if(!['prod','laboratory'].includes(policy.stage) || !policy.approver || !policy.supervisor || !policy.registry || typeof policy.confirm!=='function' ||
     policy.approver.equals(policy.supervisor))return false;
  if(!payload || typeof payload!=='object' || !verifyVersionManifest(proof.manifest) || payload.stage!==policy.stage ||
     payload.operation!=='global-reconciled' || payload.registry!==policy.registry ||
     !Number.isSafeInteger(payload.sequence) || payload.sequence<1 || !Array.isArray(payload.releases) ||
     !verifyProof(proof.approval,policy.approver,proof.manifest) ||
     !verifyProof(proof.control,policy.supervisor,proof.manifest) || policy.supervisor===policy.approver)return false;
  return validReleaseRows(targets,payload.releases,policy.confirm);
}

// Shape and source checks shared with the unsigned issuer worksheet.
// No authentication or release authorization is implied by this check.
export function validReleaseRows(targets,releases,confirm){
  const seen=new Set();
  for(const row of releases){
    if(!row || typeof row!=='object' || !targets.some(t=>t.id===row.id && t.repository===row.repository) || seen.has(row.id) ||
       !/^[0-9a-f]{40}(?:[a-f0-9]{24})?$/.test(row.commit) || !/^[a-f0-9]{64}$/.test(row.artifact) ||
       typeof row.version!=='string' || typeof row.tag!=='string' ||
       !/^[a-z0-9][a-z0-9-]*(?:\/[a-z0-9][a-z0-9-]*)?\/v?\d+\.\d+\.\d+(?:[-+][a-zA-Z0-9.+-]+)?$/.test(row.tag) ||
       row.tag.split('/').at(-1).replace(/^v/,'')!==row.version.replace(/^v/,'') ||
       ![row.contract,row.migrations,row.scaffold].every(value=>typeof value==='string' && /^[a-f0-9]{64}$/.test(value)) ||
       row.health!=='verified' || confirm(row)!==true)return false;
    seen.add(row.id);
  }
  return targets.length>0 && seen.size===targets.length;
}

// A host must pin the inventory and authorities independently of the candidate.
// Missing or competing tips are evidence gaps, never a default to main.
export function resolveBaseline(catalog,receipts,policy){
  validateTargets(catalog.targets);
  const targets=catalog.targets.filter(t=>t.stage==='prod' && (policy?.stage==='prod' || t.repository!=='orbit-control'));
  if(!policy || !receipts.length)return {status:'unproven',reason:'global-release-evidence-required',baseline:null};
  requireState(policy.registry===fingerprint({targets:catalog.targets,registry:policy.registryHash}),'inventory-not-pinned');
  const selected=selectCertifiedRelease(targets,receipts,policy);
  if(!selected.manifest)return selected;
  const {manifest}=selected;
  const refs=manifest.payload.releases;
  const monorepo=new Set(refs.filter(item=>item.repository==='orbit').map(item=>item.commit));
  if(monorepo.size!==1)return {status:'blocked',reason:'whole-tree-divergence',baseline:null};
  return {status:'resolved',sequence:manifest.payload.sequence,baseline:[...monorepo][0],manifest:manifest.manifestSha256,
    scopes:refs.map(({id,repository,commit,tag,version})=>({id,repository,commit,tag,version}))};
}

// Callers supply an independently pinned registry and check their own physical
// layout. A certified set alone is not a monorepo or multi-repository baseline.
export function selectCertifiedRelease(targets,receipts,policy){
  const releases=receipts.filter(item=>certified(item,{...policy,confirm:()=>true},targets))
    .sort((a,b)=>b.manifest.payload.sequence-a.manifest.payload.sequence);
  if(!releases.length)return {status:'unproven',reason:'no-certified-composition',baseline:null};
  if(releases.some(item=>item.manifest.payload.sequence===releases[0].manifest.payload.sequence &&
      item.manifest.manifestSha256!==releases[0].manifest.manifestSha256))
    return {status:'blocked',reason:'ambiguous-composition',baseline:null};
  const manifest=releases[0].manifest;
  const refs=manifest.payload.releases;
  if(manifest.payload.sequence<(policy.minimumSequence??1))
    return {status:'blocked',reason:'stale-release-history',baseline:null};
  if(typeof policy.confirm!=='function' || !refs.every(row=>policy.confirm(row)===true))
    return {status:'blocked',reason:'observed-release-drift',baseline:null};
  return {manifest};
}

// Read G02 repositories without applying its original seed or discarding WIP.
export function inspectTree(path,target,desired){
  if(!existsSync(path))return {id:target.id,status:'missing',action:'provision',desired};
  requireState(lstatSync(path).isDirectory() && realpathSync(path)===resolve(path),'unsafe-worktree');
  const current=head(path);
  const branch=git(path,'branch','--show-current');
  requireState(git(path,'rev-parse','--show-toplevel')===resolve(path),'not-a-worktree-root');
  const busy=dirty(path)||git(path,'ls-files','-v').split('\n').some(line=>/^[a-zS] /.test(line))||
    ['MERGE_HEAD','REBASE_HEAD','CHERRY_PICK_HEAD','rebase-merge','rebase-apply','BISECT_LOG'].some(name=>
      existsSync(git(path,'rev-parse','--path-format=absolute','--git-path',name)));
  let state=busy?'dirty':branch!==target.branch?'wrong-branch':!desired?'origin-unproved':
    current===desired?'aligned':'divergent';
  if(state==='divergent'){
    const graph=git(path,'rev-list','--left-right','--count',current+'...'+desired).split(/\s+/).map(Number);
    if(!graph[0])state='behind';
    else if(!graph[1])state='ahead';
  }
  return {id:target.id,branch,head:current,status:state,desired,
    action:state==='behind'?'prepare-successor':state==='aligned'?'reuse':'preserve-and-reconcile'};
}

export function inspectTargets(plan,directory,desired){
  validateTargets(plan.targets);
  const rows=[];
  for(const target of scopedTargets(plan)){
    const {id,component,repository,stage,branch}=target;
    const identity={id,component,repository,stage,branch};
    if(!directory || repository==='orbit-control'){
      rows.push({...identity,status:repository==='orbit-control'?'reserved':'not-inspected',action:'observe'});
      continue;
    }
    const repo=resolve(directory,repository+'.git');
    if(!existsSync(repo)){
      rows.push({...identity,status:'missing-repository',action:'preserve-and-reconcile'});
      continue;
    }
    requireState(lstatSync(repo).isDirectory() && realpathSync(repo)===repo,'unsafe-repository');
    const revision=tip(repo,'refs/heads/'+branch);
    const record={...identity,ref:revision,expected:desired?.scopes?.find(row=>row.repository===repository && row.id===component)?.commit??null};
    if(stage!=='dev'){rows.push({...record,status:revision?'reference-only':'missing-ref',action:'observe'});continue;}
    const path=resolve(directory,target.worktree);
    try{
      const source=inspectTree(path,target,record.expected);
      const same=source.status!=='missing' && realpathSync(git(path,'rev-parse','--path-format=absolute','--git-common-dir'))===repo;
      rows.push({...record,...source,...(!same||source.head!==revision ? {status:'ownership-unconfirmed',action:'preserve-and-reconcile'}:{})});
    }catch{rows.push({...record,status:'worktree-unavailable',action:'preserve-and-reconcile'});}
  }
  return rows;
}

export function inventory(root,directory){
  const plan=topology();
  const info=sourceComposition(root);
  const release=resolveBaseline(plan,[],null);
  const observations=inspectTargets(plan,directory,release);
  const mounted=observations.find(row=>row.id==='workspace-dev' && row.status==='origin-unproved');
  const comparison={basis:'checkout-only',reference:mounted?.head??null,delta:[],approved:false};
  if(mounted && mounted.head!==info.revision){
    const target=plan.targets.find(item=>item.id===mounted.id);
    const source=sourceComposition(resolve(directory,target.worktree));
    for(const field of ['runtimes','sharedPackages','components','scaffold','registry','sourceConfig'])
      if(fingerprint(info[field])!==fingerprint(source[field]))comparison.delta.push(field);
    comparison.from=source.hash;
    comparison.to=info.hash;
    comparison.requiresReview=Boolean(comparison.delta.length || source.differences.length || info.differences.length);
  }
  return {schemaVersion:1,operation:'generation-inventory',readOnly:true,baseline:release,head:info.revision,
    current:info,comparison,dirty:dirty(root),observations,targets:observations.length,registry:plan.registry,
    promotionAuthorized:false,operationalAuthority:false,action:'await-approved-global-manifest'};
}
