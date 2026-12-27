// Rehearse the production layout using private Git indexes and read-only
// access to existing object stores. There is deliberately no live apply mode.
import {execFileSync} from 'node:child_process';
import {appendFileSync,readFileSync,writeFileSync,mkdtempSync,mkdirSync,realpathSync,rmSync,statfsSync} from 'node:fs';
import {join,resolve} from 'node:path';
import {isDeepStrictEqual} from 'node:util';
import {layout,repositoryMatrix,verifyInitialComposition} from './inventory.mjs';
import {loadWorkspaceConfig} from '../tools/orbit/workspace-config.mjs';
import {inspectShared} from '../tools/orbit/shared.mjs';

const root=resolve(import.meta.dirname,'..');
const env={PATH:'/usr/bin:/bin',HOME:'/nonexistent',LC_ALL:'C',GIT_ALLOW_PROTOCOL:'file',
  GIT_CONFIG_NOSYSTEM:'1',GIT_CONFIG_GLOBAL:'/dev/null',GIT_NO_REPLACE_OBJECTS:'1',GIT_OPTIONAL_LOCKS:'0'};
const git=(cwd,...args)=>execFileSync('/usr/bin/git',['-c','core.hooksPath=/dev/null','-c','core.fsmonitor=false',
  '-c','gc.auto=0',...args],{cwd,env,stdio:'pipe',timeout:30000,maxBuffer:8388608,encoding:'utf8'}).trimEnd();
function check(value,reason){if(!value)throw Error(reason);}
const roots={workspace:'workspace/app',forge:'forge/app',core:'packages/orbit-core',
  rumo:'products/rumo','gastro-oceanica':'products/gastro-oceanica'};

export function splitWorkspace(config,components){
  const moves=new Map();
  for(const c of components){
    check(Object.hasOwn(roots,c.id)&&isDeepStrictEqual(c.sourceRoots,[roots[c.id]])&&c.checkout==='products/'+c.id,'unexpected-source-'+c.id);
    moves.set(roots[c.id],c.checkout);
  }
  check(moves.size===5,'incomplete-split');
  let changed=0;
  const projected=JSON.parse(JSON.stringify(config),(key,value)=>{
    if(typeof value==='string'&&['app','path'].includes(key)){
      for(const [from,to] of moves)if(from!==to&&(value===from||value.startsWith(from+'/'))){
        changed++;
        return to+value.slice(from.length);
      }
    }
    return value;
  });
  for(const c of components){
    if(c.id==='core'){
      check(projected.sharedPackages.find(p=>p.id==='@orbit/core-source')?.path===c.checkout&&
        !projected.runtimes.some(r=>r.id==='core'),'invalid-core-source');
    }else{
      const app=c.checkout+(['workspace','forge'].includes(c.id)?'':'/app');
      check(projected.runtimes.find(r=>r.id===c.runtime)?.app===app,'wrong-app-'+c.id);
    }
  }
  return {projected,changed};
}

function privateGit(dir,source,bare){
  const objects=join(source,'objects');
  check(realpathSync(objects)===objects&&!/[\r\n]/.test(objects),'invalid-object-source');
  mkdirSync(dir,{mode:0o700});
  git(dir,'init','-q','-b','main',...(bare?['--bare']:[]));
  const info=join(dir,bare?'':'.git','objects/info/alternates');
  writeFileSync(info,objects+'\n',{flag:'wx',mode:0o600});
}
function verifyPhysical(repo,tree){
  check(!/^(120000|160000) /m.test(git(repo,'ls-tree','-r',tree)),'link-in-candidate');
}

export function rehearseSplit(){
  verifyInitialComposition(root);
  const {composition,storage}=layout(root);
  const matrix=repositoryMatrix(root);
  const head=matrix[0].commit;
  const clean=()=>!git(root,'status','--porcelain','--','.gitignore','orbit.workspace.json','orbit.composition.json',
    'orbit.composition.lock.json','packages',...Object.values(roots),...composition.components.map(c=>c.checkout));
  check(clean(),'supervisor-dirty');
  const {projected,changed}=splitWorkspace(JSON.parse(git(root,'show',head+':orbit.workspace.json')),composition.components);
  const parent=resolve(root,'..'),disk=statfsSync(parent);
  check(disk.bavail*disk.bsize>2*1024**3,'insufficient-rehearsal-space');
  const base=mkdtempSync(join(parent,'.orbit-split-'));
  try{
    const candidate=join(base,'orbit');
    privateGit(candidate,git(root,'rev-parse','--absolute-git-dir'),false);
    verifyPhysical(candidate,head);
    git(candidate,'update-ref','refs/heads/main',head);
    git(candidate,'read-tree',head);
    git(candidate,'rm','-rq','--cached','--',...Object.values(roots));
    git(candidate,'checkout-index','--all');
    writeFileSync(join(candidate,'orbit.workspace.json'),JSON.stringify(projected,null,2)+'\n');
    const ignore=join(candidate,'.gitignore');
    appendFileSync(ignore,'\n# Stable product worktrees\n'+composition.components.map(c=>'/'+c.checkout+'/\n').join(''));
    git(candidate,'add','--','.gitignore','orbit.workspace.json');
    const rows=[];
    for(const c of composition.components){
      const revision=matrix.find(r=>r.component===c.id&&r.stage==='prod');
      const repo=join(base,c.id+'.git'),path=join(candidate,c.checkout);
      const sourceTree=git(root,'rev-parse',head+':'+roots[c.id]);
      check(sourceTree===revision.tree,'unreconciled-stable-tree-'+c.id);
      check(!git(candidate,'ls-files','--',c.checkout)&&git(candidate,'check-ignore','--',c.checkout+'/')===c.checkout+'/','tracked-destination');
      privateGit(repo,join(storage,c.id+'.git'),true);
      git(repo,'update-ref','refs/heads/'+revision.branch,revision.commit);
      git(repo,'worktree','add','--quiet',path,revision.branch);
      check(git(path,'rev-parse','--git-common-dir')===repo&&git(path,'branch','--show-current')===c.id&&
        git(path,'rev-parse','HEAD^{tree}')===sourceTree&&!git(path,'status','--porcelain'),'invalid-stable-mount-'+c.id);
      rows.push({component:c.id,checkout:c.checkout,branch:revision.branch,commit:revision.commit,tree:sourceTree});
    }
    check(!git(candidate,'status','--porcelain','--untracked-files=normal').split('\n').some(line=>line.startsWith('??')),'untracked-product');
    const config=loadWorkspaceConfig(candidate);
    check(isDeepStrictEqual(config,projected),'unexpected-runtime-discovery');
    const audit=inspectShared({root:candidate,config});
    check(!audit.diagnostics.length&&!audit.projections.length&&!audit.locks.length,'incompatible-shared-packages');
    check(isDeepStrictEqual(matrix,repositoryMatrix(root))&&clean(),'rehearsal-drift');
    return {supervisor:head,mode:'disposable',activated:false,components:rows,relocated:changed,
      packages:audit.packages.length,projections:audit.projectionStates.length,runtimes:config.runtimes.map(r=>r.id)};
  }finally{rmSync(base,{recursive:true,force:true});}
}
if(process.argv[1]===import.meta.filename){
  check(process.argv.length===2,'rehearsal-only');
  console.log(JSON.stringify(rehearseSplit(),null,2));
}
