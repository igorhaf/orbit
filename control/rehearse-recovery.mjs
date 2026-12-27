// Recover into a new private directory with no network, Git alternates, runtime
// credentials or live refs. Never execute code from a restored repository.
import {execFileSync} from 'node:child_process';
import {createHash} from 'node:crypto';
import {copyFileSync,lstatSync,mkdirSync,mkdtempSync,readFileSync,realpathSync,rmSync,statfsSync} from 'node:fs';
import {join,resolve} from 'node:path';
import {isDeepStrictEqual} from 'node:util';
import {layout,repositoryMatrix,verifyDispatchInputs,verifyInitialComposition} from './inventory.mjs';

const check=(ok,code)=>{if(!ok)throw Error(code);};
const digest=bytes=>createHash('sha256').update(bytes).digest('hex');
const git=(cwd,...args)=>execFileSync('/usr/bin/git',['-c','core.hooksPath=/dev/null','-c','gc.auto=0',
  '-c','maintenance.auto=false','-c','pack.threads=1','-c','index.threads=1',...args],{
  cwd,timeout:120000,stdio:'pipe',encoding:'utf8',maxBuffer:8388608,
  env:{PATH:'/usr/bin:/bin',HOME:'/nonexistent',GIT_CONFIG_NOSYSTEM:'1',GIT_CONFIG_GLOBAL:'/dev/null',
    GIT_NO_REPLACE_OBJECTS:'1',GIT_NO_LAZY_FETCH:'1',GIT_ALLOW_PROTOCOL:'',GIT_TERMINAL_PROMPT:'0'}
}).trimEnd();

export function checkedBackup(directory,pin){
  check(realpathSync(directory)===directory&&lstatSync(directory).isDirectory(),'invalid-backup-directory');
  const file=name=>{
    check(typeof name==='string'&&/^[a-zA-Z0-9][a-zA-Z0-9_.-]{0,119}$/.test(name),'unsafe-backup-name');
    const path=join(directory,name);
    const info=lstatSync(path);
    check(info.isFile()&&info.size<=256*1024**2,'invalid-backup-file');
    return path;
  };
  const bytes=readFileSync(file('recovery.json'));
  check(digest(bytes)===pin,'recovery-index-mismatch');
  const index=JSON.parse(bytes);
  check(index.schema==='orbit.recovery/1'&&/^[a-f0-9]{40}$/.test(index.base)&&
    index.matrix?.length===16&&index.approved===false,'invalid-recovery-index');
  const checked=name=>{
    const path=file(name);
    check(Object.hasOwn(index.files,name)&&digest(readFileSync(path))===index.files[name],'backup-digest-mismatch');
    return path;
  };
  return {index,checked};
}

function restoreRefs(repo,bundle,branches){
  git(repo,'bundle','verify',bundle);
  const refs=git(repo,'bundle','unbundle',bundle).split('\n');
  for(const [branch,commit] of branches){
    check(refs.includes(commit+' refs/heads/'+branch),'wrong-backup-branch');
    git(repo,'update-ref','refs/heads/'+branch,commit);
  }
  git(repo,'fsck','--connectivity-only','--no-dangling');
}

// The optional planner is supplied by the trusted supervisor. Recovery also
// works on a machine with only Node and Git installed.
export function rehearseRecovery(directory,pin,planner){
  const {index,checked}=checkedBackup(directory,pin);
  const parent=resolve(directory,'..'),disk=statfsSync(parent);
  check(disk.bavail*disk.bsize>2*1024**3,'insufficient-recovery-space');
  const scratch=mkdtempSync(join(parent,'.orbit-recovery-'));
  try{
    const root=join(scratch,'orbit'),storage=join(scratch,'orbit-repositories');
    mkdirSync(root,{mode:0o700});
    mkdirSync(storage,{mode:0o700});
    const main=index.matrix.find(row=>row.component==='supervisor'&&row.branch==='main');
    check(/^[a-f0-9]{40}$/.test(main?.commit),'missing-supervisor');
    git(root,'init','-q','-b','main');
    restoreRefs(root,checked('orbit-history.bundle'),[['main',index.base]]);
    restoreRefs(root,checked('main-delta.bundle'),[['main',main.commit]]);
    check(git(root,'merge-base',index.base,main.commit)===index.base,'divergent-main');
    check(!/^(120000|160000) /m.test(git(root,'ls-tree','-r','HEAD')),'unexpected-supervisor-link');
    git(root,'read-tree','HEAD');
    git(root,'checkout-index','--all');
    copyFileSync(checked('initial-composition.json'),join(storage,'initial-composition.json'));
    const {composition}=layout(root);
    for(const c of composition.components){
      const repo=join(storage,c.id+'.git');
      git(storage,'init','-q','--bare','-b',c.branches.prod,repo);
      const refs=index.matrix.filter(row=>row.component===c.id);
      check(refs.length===3&&refs.every(r=>r.branch===c.branches[r.stage]&&/^[a-f0-9]{40}$/.test(r.commit)),
        'wrong-product-refs');
      restoreRefs(repo,checked(c.id+'.bundle'),refs.map(r=>[r.branch,r.commit]));
      for(const stage of ['dev','hom']){
        const branch=c.branches[stage];
        check(!/^(120000|160000) /m.test(git(repo,'ls-tree','-r',branch)),'unexpected-product-link');
        git(repo,'worktree','add','--quiet',join(root,c[stage+'Checkout']),branch);
      }
    }
    const history=verifyInitialComposition(root);
    const matrix=repositoryMatrix(root);
    check(isDeepStrictEqual(matrix,index.matrix),'recovery-matrix-drift');
    verifyDispatchInputs(root,matrix);
    const receipt=JSON.parse(readFileSync(join(root,'control/verified-dev.json')));
    for(const [name,sha] of Object.entries(receipt.evidence)){
      checked(name);
      check(index.files[name]===sha,'wrong-verification-log');
    }
    const plan=JSON.parse(readFileSync(checked('hom-plan.json')));
    if(planner)check(isDeepStrictEqual(planner(root),plan),'recovery-plan-drift');
    check(!git(root,'status','--porcelain'),'modified-recovered-supervisor');
    return {main:main.commit,baseline:history.baseline,components:history.components,branches:matrix.length,
      evidence:Object.keys(receipt.evidence).length,planCompared:Boolean(planner),activated:false,approved:false};
  }finally{rmSync(scratch,{recursive:true,force:true});}
}

if(process.argv[1]===import.meta.filename){
  const [directory,pin,mode]=process.argv.slice(2);
  check(process.argv.length===4||process.argv.length===5&&mode==='--compare-plan','invalid-recovery-command');
  let planner;
  if(mode){
    const {planSet}=await import('./promotion-set.mjs');
    const {promotionPlan}=await import('./repositories.mjs');
    planner=root=>planSet(root,'hom',(id,to)=>promotionPlan(root,id,to));
  }
  console.log(JSON.stringify(rehearseRecovery(resolve(directory),pin,planner),null,2));
}
