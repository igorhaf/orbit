import {currentSource,originalRoots as roots,readStableRoots} from '../tools/orbit/stable-sources.mjs';
// Rehearse the production layout using private Git indexes and read-only
// access to existing object stores. There is deliberately no live apply mode.
import {execFileSync} from 'node:child_process';
import {createHash} from 'node:crypto';
import {cpSync,lstatSync,appendFileSync,readFileSync,writeFileSync,mkdtempSync,mkdirSync,realpathSync,rmSync,statfsSync} from 'node:fs';
import {join,resolve} from 'node:path';
import {isDeepStrictEqual} from 'node:util';
import {layout,repositoryMatrix,verifyDispatchInputs,verifyInitialComposition} from './inventory.mjs';
import {loadWorkspaceConfig} from '../tools/orbit/workspace-config.mjs';
import {inspectShared} from '../tools/orbit/shared.mjs';
import {runCompatibilityGate} from './verify-composition.mjs';

const root=resolve(import.meta.dirname,'..');
const env={PATH:'/usr/bin:/bin',HOME:'/nonexistent',LC_ALL:'C',GIT_ALLOW_PROTOCOL:'file',
  GIT_CONFIG_NOSYSTEM:'1',GIT_CONFIG_GLOBAL:'/dev/null',GIT_NO_REPLACE_OBJECTS:'1',GIT_OPTIONAL_LOCKS:'0'};
const git=(cwd,...args)=>execFileSync('/usr/bin/git',['-c','core.hooksPath=/dev/null','-c','core.fsmonitor=false',
  '-c','gc.auto=0',...args],{cwd,env,stdio:'pipe',timeout:30000,maxBuffer:8388608,encoding:'utf8'}).trimEnd();
function check(value,reason){if(!value)throw Error(reason);}

// Verify both renderings without changing a single byte in the pinned product.
// Historical observations, source fingerprints and citations cannot be rebased.
export function compareProjection(previous,next,shipped,stable){
  const draft=JSON.parse(previous);
  let relocated=0;
  function move(path){
    const result=currentSource(path,stable);
    if(result!==path)relocated++;
    return result;
  }
  for(const node of draft.nodes){
    node.evidence=move(node.evidence);
    node.ownership.source=move(node.ownership.source);
    node.contracts=node.contracts.map(move);
  }
  check(JSON.stringify(draft,null,2)+'\n'===next,'unexpected-registry-change');
  check(shipped===previous||shipped===next,'unrecognized-workspace-projection');
  const hash=bytes=>createHash('sha256').update(bytes).digest('hex');
  return {relocated,views:draft.views.length,shipped:hash(shipped),required:hash(next),updateRequired:shipped!==next};
}

function renderProjection(cwd){
  return execFileSync(process.execPath,['tools/orbit/architecture/generate-diagrams.mjs','--json'],
    {cwd,env,stdio:'pipe',encoding:'utf8',maxBuffer:8*1024*1024,timeout:30000});
}

export function stableIgnores(components){
  return '\n# Stable product worktrees\n'+components.map(c=>'/'+c.checkout+'/\n').join('');
}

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

// Keep code constant across the two layouts. Stable sources can legitimately
// differ from DEV, so a DEV comparison needs its own pre-move baseline.
function devBaseline(base,head,storage,rows){
  const dir=join(base,'before');
  privateGit(dir,git(root,'rev-parse','--absolute-git-dir'),false);
  git(dir,'update-ref','refs/heads/main',head);
  git(dir,'read-tree',head);
  git(dir,'rm','-rq','--cached','--',...Object.values(roots));
  for(const {component,tree} of rows){
    const objects=join(storage,component+'.git','objects');
    check(realpathSync(objects)===objects&&!/[\r\n]/.test(objects),'invalid-object-source');
    appendFileSync(join(dir,'.git/objects/info/alternates'),objects+'\n');
    git(dir,'read-tree','--prefix='+roots[component]+'/',tree);
  }
  const index=git(dir,'write-tree');
  for(const {component,tree} of rows)
    check(git(dir,'rev-parse',index+':'+roots[component])===tree,'wrong-dev-baseline');
  git(dir,'checkout-index','--all');
  return dir;
}

// Reuse only the installed dependency caches and the local compiled Workspace
// API. The supervisor sources and product trees themselves come from Git.
function compareHosts(candidate,stable,base,local,before){
  const dist='apps/api/dist';
  const copyApi=target=>cpSync(join(root,local.workspace,dist),target,{
    recursive:true,force:false,errorOnExist:true,filter:path=>{
      const stat=lstatSync(path);
      check(stat.isDirectory()||stat.isFile(),'unexpected-dist-entry');
      return stat.isDirectory()||/\.(js|json)$/.test(path);
    }
  });
  copyApi(join(candidate,stable.workspace,dist));
  if(before!==root)copyApi(join(before,roots.workspace,dist));
  const modules=[local.forge,local.workspace].flatMap(app=>['node_modules','apps/api/node_modules'].map(dir=>{
    const path=join(root,app,dir);
    check(realpathSync(path)===path,'unexpected-host-dependencies');
    return path;
  }));
  const load=cwd=>JSON.parse(execFileSync(process.execPath,['control/verify-stable-hosts.mjs'],{
    cwd,env:{...env,HOME:base,TMPDIR:base,NODE_PATH:modules.join(':'),TSX_DISABLE_CACHE:'1'},
    timeout:30000,stdio:'pipe',encoding:'utf8'
  }));
  const current=load(before),next=load(candidate);
  check(isDeepStrictEqual(current,next),'host-comparison-drift');
  return next;
}

// Development trees can be rehearsed before promotion. They never stand in
// for a missing production revision in the stable cutover check.
export function rehearsalRevision(component,matrix,sourceStage,legacyTree){
  check(sourceStage==='prod'||sourceStage==='dev','invalid-rehearsal-stage');
  const revision=matrix.find(r=>r.component===component.id&&r.stage===sourceStage);
  check(revision&&revision.branch===component.branches[sourceStage],'wrong-rehearsal-branch');
  if(sourceStage==='prod')check(legacyTree===revision.tree,'unreconciled-stable-tree-'+component.id);
  return revision;
}

export function rehearseSplit({hosts=false,sourceStage='prod',gate=false,registryJson=false}={}){
  check(!gate||sourceStage==='dev'&&hosts,'gate-requires-dev-hosts');
  check(!registryJson||sourceStage==='dev'&&hosts&&!gate,'registry-requires-dev-hosts');
  verifyInitialComposition(root);
  const {composition,storage}=layout(root);
  const matrix=repositoryMatrix(root);
  const dev=sourceStage==='dev';
  if(dev)verifyDispatchInputs(root,matrix);
  const head=matrix[0].commit;
  const clean=()=>!git(root,'status','--porcelain','--','.gitignore','orbit.workspace.json','orbit.composition.json',
    'orbit.composition.lock.json','packages',...Object.values(roots),...composition.components.map(c=>c.checkout));
  check(clean(),'supervisor-dirty');
  const {projected,changed}=splitWorkspace(JSON.parse(git(root,'show',head+':orbit.workspace.json')),composition.components);
  const parent=resolve(root,'..'),disk=statfsSync(parent);
  check(disk.bavail*disk.bsize>(gate?5:2)*1024**3,'insufficient-rehearsal-space');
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
    appendFileSync(ignore,stableIgnores(composition.components));
    git(candidate,'add','--','.gitignore','orbit.workspace.json');
    const rows=[];
    for(const c of composition.components){
      const legacyTree=git(root,'rev-parse',head+':'+roots[c.id]);
      const revision=rehearsalRevision(c,matrix,sourceStage,legacyTree);
      const repo=join(base,c.id+'.git'),path=join(candidate,c.checkout);
      const sourceTree=revision.tree;
      check(!git(candidate,'ls-files','--',c.checkout)&&git(candidate,'check-ignore','--',c.checkout+'/')===c.checkout+'/','tracked-destination');
      privateGit(repo,join(storage,c.id+'.git'),true);
      verifyPhysical(repo,sourceTree);
      git(repo,'update-ref','refs/heads/'+revision.branch,revision.commit);
      git(repo,'worktree','add','--quiet',path,revision.branch);
      check(git(path,'rev-parse','--git-common-dir')===repo&&git(path,'branch','--show-current')===revision.branch&&
        git(path,'rev-parse','HEAD^{tree}')===sourceTree&&!git(path,'status','--porcelain'),'invalid-stable-mount-'+c.id);
      rows.push({component:c.id,checkout:c.checkout,branch:revision.branch,commit:revision.commit,tree:sourceTree});
    }
    check(!git(candidate,'status','--porcelain','--untracked-files=normal').split('\n').some(line=>line.startsWith('??')),'untracked-product');
    const stable=readStableRoots(candidate);
    check(rows.every(r=>stable[r.component]===r.checkout),'invalid-stable-layout');
    const config=loadWorkspaceConfig(candidate);
    check(isDeepStrictEqual(config,projected),'unexpected-runtime-discovery');
    const audit=inspectShared({root:candidate,config});
    check(!audit.diagnostics.length&&!audit.projections.length&&!audit.locks.length,'incompatible-shared-packages');
    const local=dev?Object.fromEntries(composition.components.map(c=>[c.id,c.devCheckout])):readStableRoots(root);
    const before=hosts&&dev?devBaseline(base,head,storage,rows):root;
    const hostComparison=hosts?compareHosts(candidate,stable,base,local,before):undefined;
    const rendering=hosts?renderProjection(candidate):undefined;
    const projection=hosts?compareProjection(renderProjection(before),rendering,
      readFileSync(join(candidate,stable.workspace,'apps/web/public/architecture-registry.json'),'utf8'),stable):undefined;
    if(gate){
      verifyDispatchInputs(root,matrix);
      const index=git(candidate,'write-tree');
      // Keep the receipt on stdout and send the gate's progress to stderr.
      runCompatibilityGate(candidate,{output:2});
      for(const row of rows){
        const path=join(candidate,row.checkout);
        check(git(path,'rev-parse','HEAD')===row.commit&&git(path,'branch','--show-current')===row.branch&&
          !git(path,'status','--porcelain','--untracked-files=no'),'modified-rehearsal-product-'+row.component);
      }
      check(git(candidate,'rev-parse','HEAD')===head&&git(candidate,'write-tree')===index&&
        !git(candidate,'diff','--name-only'),'modified-rehearsal-supervisor');
    }
    if(dev)verifyDispatchInputs(root,matrix);
    check(isDeepStrictEqual(matrix,repositoryMatrix(root))&&clean(),'rehearsal-drift');
    if(registryJson)return rendering;
    return {supervisor:head,mode:'disposable',sourceStage,activated:false,hostComparison,projection,components:rows,relocated:changed,
      compatibility:gate?'forge-core-passed':undefined,
      packages:audit.packages.length,projections:audit.projectionStates.length,runtimes:config.runtimes.map(r=>r.id)};
  }finally{rmSync(base,{recursive:true,force:true});}
}
if(process.argv[1]===import.meta.filename){
  const args=process.argv.slice(2);
  check(args.length===new Set(args).size&&args.every(a=>['--hosts','--dev','--gate','--registry-json'].includes(a)),'rehearsal-only');
  const registryJson=args.includes('--registry-json');
  const result=rehearseSplit({hosts:args.includes('--hosts'),gate:args.includes('--gate'),registryJson,
    sourceStage:args.includes('--dev')?'dev':'prod'});
  if(registryJson)process.stdout.write(result);
  else console.log(JSON.stringify(result,null,2));
}
