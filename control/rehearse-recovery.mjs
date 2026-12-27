// Recover into a new private directory with no network, Git alternates, runtime
// credentials or live refs. Never execute code from a restored repository.
import {execFileSync} from 'node:child_process';
import {createHash} from 'node:crypto';
import {copyFileSync,lstatSync,mkdirSync,mkdtempSync,readFileSync,realpathSync,renameSync,rmSync,statfsSync,writeFileSync} from 'node:fs';
import {join,resolve} from 'node:path';
import {isDeepStrictEqual} from 'node:util';
import {reviewCutover} from './cutover-review.mjs';
import {splitWorkspace,stableIgnores} from './rehearse-split.mjs';
import {readStableRoots} from '../tools/orbit/stable-sources.mjs';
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

// Private to this restore. Never accept a checkout path from the command line.
// Detach at the pinned DEV commits without moving or impersonating any PROD ref.
function previewMount(scratch,root,storage,matrix){
  const review=reviewCutover(root);
  check(review.devReconciled,'candidate-loses-main-changes');
  const {composition}=layout(root);
  const previous=readStableRoots(root),parked=join(scratch,'parked');
  const config=join(root,'orbit.workspace.json'),ignore=join(root,'.gitignore');
  const oldConfig=readFileSync(config),oldIgnore=readFileSync(ignore);
  const {projected}=splitWorkspace(JSON.parse(oldConfig),composition.components);
  const index=git(root,'write-tree');
  const mounts=review.components.map(({component,source,checkout,dev})=>{
    const original=join(root,source),saved=join(parked,component),path=join(root,checkout);
    const repo=join(storage,component+'.git'),name='.env.orbit-mount-fixture';
    const fixture='fixture-'+component+'\n';
    check(git(root,'check-ignore','--',source+'/'+name)===source+'/'+name,'fixture-not-ignored');
    writeFileSync(join(original,name),fixture,{flag:'wx',mode:0o600});
    return {component,source,checkout,dev,original,saved,path,repo,name,fixture,inode:lstatSync(original).ino};
  });
  mkdirSync(parked,{mode:0o700});
  git(root,'rm','--cached','-rq','--',...Object.values(previous));
  for(const row of mounts)renameSync(row.original,row.saved);
  writeFileSync(ignore,oldIgnore.toString()+stableIgnores(composition.components));
  writeFileSync(config,JSON.stringify(projected,null,2)+'\n');
  git(root,'add','--','.gitignore','orbit.workspace.json');
  const supervisorTree=git(root,'write-tree');
  for(const {repo,checkout,source,path,dev,name} of mounts){
    check(!git(root,'ls-files','--',source,checkout)&&git(root,'check-ignore','--',checkout+'/')===checkout+'/',
      'product-still-tracked');
    git(repo,'worktree','add','--quiet','--detach',path,dev.commit);
    check(realpathSync(path)===path&&git(path,'rev-parse','--git-common-dir')===repo&&
      git(path,'rev-parse','HEAD^{tree}')===dev.tree&&!git(path,'branch','--show-current')&&
      !git(path,'status','--porcelain')&&!lstatSync(join(path,name),{throwIfNoEntry:false}),'invalid-preview-mount');
  }
  const selected=readStableRoots(root);
  check(mounts.every(row=>selected[row.component]===row.checkout)&&!git(root,'diff','--name-only')&&
    !git(root,'ls-files','-o','--exclude-standard'),'invalid-preview-layout');
  for(const row of mounts.reverse()){
    git(row.repo,'worktree','remove',row.path);
    check(!lstatSync(row.original,{throwIfNoEntry:false}),'occupied-return-path');
    renameSync(row.saved,row.original);
    check(lstatSync(row.original).ino===row.inode&&readFileSync(join(row.original,row.name),'utf8')===row.fixture,
      'local-fixture-lost');
  }
  writeFileSync(config,oldConfig);
  writeFileSync(ignore,oldIgnore);
  git(root,'read-tree',index);
  check(isDeepStrictEqual(readStableRoots(root),previous)&&git(root,'write-tree')===index&&
    isDeepStrictEqual(repositoryMatrix(root),matrix)&&!git(root,'status','--porcelain'),'mount-rollback-drift');
  verifyInitialComposition(root);
  verifyDispatchInputs(root,matrix);
  return {sourceStage:'dev',detached:mounts.length,supervisorTree,restoredIndex:index,
    reviewed:review.components.reduce((n,c)=>n+c.dev.reviewed,0),devPreservesMain:review.devPreservesMain,
    ignoredFixturesRestored:mounts.length,productionExact:review.productionExact,rolledBack:true};
}

// The optional planner is supplied by the trusted supervisor. Recovery also
// works on a machine with only Node and Git installed.
export function rehearseRecovery(directory,pin,planner,preview=false){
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
    const mount=preview?previewMount(scratch,root,storage,matrix):undefined;
    return {main:main.commit,mount,baseline:history.baseline,components:history.components,branches:matrix.length,
      evidence:Object.keys(receipt.evidence).length,planCompared:Boolean(planner),activated:false,approved:false};
  }finally{rmSync(scratch,{recursive:true,force:true});}
}

if(process.argv[1]===import.meta.filename){
  const [directory,pin,...flags]=process.argv.slice(2);
  check(directory&&pin&&flags.length===new Set(flags).size&&flags.every(flag=>
    ['--compare-plan','--preview-mount'].includes(flag)),'invalid-recovery-command');
  const preview=flags.includes('--preview-mount');
  let planner;
  if(flags.includes('--compare-plan')){
    const {planSet}=await import('./promotion-set.mjs');
    const {promotionPlan}=await import('./repositories.mjs');
    planner=root=>planSet(root,'hom',(id,to)=>promotionPlan(root,id,to));
  }
  console.log(JSON.stringify(rehearseRecovery(resolve(directory),pin,planner,preview),null,2));
}
