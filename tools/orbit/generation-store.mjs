import {DatabaseSync} from 'node:sqlite';
import {closeSync,existsSync,fsyncSync,lstatSync,mkdirSync,openSync,readFileSync,realpathSync,renameSync,writeFileSync} from 'node:fs';
import {dirname,join,resolve} from 'node:path';
import {randomUUID} from 'node:crypto';
import {safePath} from './shared.mjs';
import {requireState,fingerprint,git,head,dirty,inspectTree} from './generation-baseline.mjs';

export const identity=value=>{
  requireState(typeof value==='string' && /^[a-z0-9][a-z0-9._-]{0,80}$/.test(value),'invalid-generation-key');
  return value;
};
export const readState=path=>JSON.parse(readFileSync(path,'utf8'));
export function privateDirectory(path){
  requireState(realpathSync(path)===resolve(path)&&lstatSync(path).isDirectory()&&
    lstatSync(path).uid===process.getuid()&&!(lstatSync(path).mode&0o077),'supervisor-storage-must-be-private');
  return path;
}
export function persist(path,value,{immutable=false}={}) {
  const dir=dirname(path),contents=JSON.stringify(value,null,2)+'\n';
  mkdirSync(dir,{recursive:true,mode:0o700});
  if(immutable&&existsSync(path)){
    requireState(lstatSync(path).isFile() && readFileSync(path,'utf8')===contents,'conflicting-immutable-receipt');
    return;
  }
  const temp=immutable?path:path+'.'+randomUUID();
  writeFileSync(temp,contents,{mode:0o600,flag:'wx',flush:true});
  if(!immutable)renameSync(temp,path);
  const fd=openSync(dir,'r');
  try{fsyncSync(fd);}finally{closeSync(fd);}
}

// The stable external host owns these locks. A dead process releases the native
// file lock. The durable intent survives, and must be reconciled before reuse.
export async function withEnvironmentLocks(root,targets,fn) {
  privateDirectory(root);
  const paths=[...new Set(targets.map(identity))].sort();
  requireState(paths.length>0,'no-environment-lock');
  const acquired=[];
  try{
    for(const target of paths){
      const lock=safePath(root,'locks/'+target+'.sqlite');
      mkdirSync(dirname(lock),{recursive:true,mode:0o700});
      const db=new DatabaseSync(lock);
      acquired.push(db);
      try{db.exec('PRAGMA busy_timeout=0; BEGIN IMMEDIATE');}
      catch{throw new Error('environment-busy:'+target);}
    }
    return await fn();
  }finally{for(const db of acquired.reverse())db.close();}
}

export function journal(home){
  privateDirectory(home);
  const path=join(home,'journal.json');
  let events=existsSync(path)?readState(path):[];
  let previous=null;
  for(const [index,{digest,...entry}] of events.entries()){
    requireState(index===entry.sequence-1&&entry.previous===previous&&fingerprint(entry)===digest,'broken-generation-history');
    previous=digest;
  }
  return {
    events,
    append(type,details){
      if(existsSync(path))requireState(fingerprint(readState(path))===fingerprint(events),'stale-supervisor-journal');
      const event={...details,schemaVersion:1,sequence:events.length+1,previous,type,at:new Date().toISOString()};
      const sealed={...event,digest:fingerprint(event)};
      persist(path,[...events,sealed]);
      events.push(sealed);
      previous=sealed.digest;
      return sealed;
    }
  };
}

export function checkoutAt(repo,path,revision) {
  requireState(/^(?:[a-f0-9]{40}|[a-f0-9]{64})$/.test(revision),'commit-required');
  const expected=realpathSync(git(repo,'rev-parse','--path-format=absolute','--git-common-dir'));
  if(!existsSync(path)){
    mkdirSync(dirname(path),{recursive:true,mode:0o700});
    git(repo,'worktree','add','--quiet','--detach',path,revision);
  }
  requireState(lstatSync(path).isDirectory() && realpathSync(path)===resolve(path) &&
    git(path,'rev-parse','--show-toplevel')===path &&
    realpathSync(git(path,'rev-parse','--path-format=absolute','--git-common-dir'))===expected &&
    !git(path,'branch','--show-current') && head(path)===revision && !dirty(path),'worktree-preserved-for-review');
  return path;
}

// Prepare a new generation instead of rewriting a checkout. A host records
// ownership, leases and in-flight work separately from Git cleanliness.
export async function syncDevelopment({repo,home,baseline,targets,observe,apply=false,authorize,resolveProof,interrupt}) {
  const group=targets.map(target=>identity(target.id)).sort();
  requireState(group.length===3 && new Set(group).size===group.length && targets.every(t=>t.stage==='dev'&&t.repository==='orbit'&&
    t.id===t.component+'-dev' && t.branch===t.id && ['forge','workspace','core'].includes(t.component)),'development-only');
  const revision=baseline?.baseline;
  function verifyOrigin(){
    requireState(baseline?.status==='resolved' && fingerprint(resolveProof?.()??null)===fingerprint(baseline),'no-reconciled-baseline');
  }
  verifyOrigin();
  requireState(baseline.status==='resolved' && revision && git(repo,'rev-parse','--verify',revision+'^{commit}')===revision &&
    targets.every(target=>baseline.scopes.some(scope=>scope.id===target.component && scope.commit===revision && scope.repository==='orbit')),
    'no-reconciled-baseline');
  privateDirectory(home);
  const subject=fingerprint({operation:'sync-development',manifest:baseline.manifest,revision,group});
  const current=join(home,'current-dev.json'),log=join(home,'sync-'+subject+'.json');
  function plan(){
    const observations=targets.map(target=>{
      const item=observe(target);
      if(!item || item.inUse!==false || item.owned!==true || !item.checkout)
        return {id:target.id,status:'in-use-or-unowned',action:'preserve-and-reconcile'};
      const row=inspectTree(item.checkout,target,revision);
      if(row.head && realpathSync(git(item.checkout,'rev-parse','--path-format=absolute','--git-common-dir'))!==
        realpathSync(git(repo,'rev-parse','--path-format=absolute','--git-common-dir')))throw new Error('unrelated-repository');
      return {...row,checkout:resolve(item.checkout),lease:item.lease??null};
    });
    const conflicts=observations.filter(row=>!['aligned','behind','missing'].includes(row.status));
    return {schemaVersion:1,operation:'dev-prepare',subject,revision,proof:baseline.manifest,observations,conflicts,
      eligible:!conflicts.length,dryRun:!apply,productionAuthority:false};
  }
  if(!apply)return plan();
  return withEnvironmentLocks(home,['orbit-integration',...group],async()=>{
    const before=plan();
    if(!before.eligible){
      persist(join(home,'conflicts',fingerprint(before)+'.json'),before,{immutable:true});
      return before;
    }
    requireState(authorize?.(before)===true,'sync-not-authorized');
    const parent=existsSync(current)?readState(current):null;
    const state={...before,origin:parent?.subject??null};
    const next={subject,sequence:baseline.sequence,baseline:revision,proof:baseline.manifest,targets:group,tree:git(repo,'rev-parse',revision+'^{tree}')};
    const root=safePath(home,'generations/'+subject);
    if(parent?.subject===subject){
      requireState(fingerprint(parent)===fingerprint(next)&&existsSync(root),'active-generation-missing');
      checkoutAt(repo,root,revision);
      return {...before,action:'already-prepared',root};
    }
    if(parent){
      requireState(Number.isSafeInteger(parent.sequence) && baseline.sequence>parent.sequence,'stale-development-generation');
      requireState(/^[a-f0-9]{64}$/.test(parent.subject) && /^[a-f0-9]{40}(?:[a-f0-9]{24})?$/.test(parent.baseline),
        'invalid-active-generation');
      requireState(existsSync(safePath(home,'generations/'+parent.subject)) && !dirty(join(home,'generations',parent.subject)),
        'active-tree-needs-reconciliation');
      checkoutAt(repo,join(home,'generations',parent.subject),parent.baseline);
      requireState(git(repo,'merge-base',parent.baseline,revision)===parent.baseline,'successor-not-fast-forward');
    }
    if(existsSync(log))requireState(fingerprint(readState(log))===fingerprint(state),'resume-inputs-changed');
    persist(log,state,{immutable:true});
    checkoutAt(repo,root,revision);
    if(interrupt)await interrupt();
    requireState(fingerprint(plan())===fingerprint(before),'targets-changed-during-sync');
    requireState(head(root)===revision && !dirty(root),'successor-changed');
    requireState(authorize(before)===true,'sync-approval-expired');
    verifyOrigin();
    persist(current,next);
    return {...before,action:'successor-prepared',root};
  });
}
