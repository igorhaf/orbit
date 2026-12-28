import {nativeComponents} from '../tools/orbit/composition-manifest.mjs';
import {originalRoots,stableRoots} from '../tools/orbit/stable-sources.mjs';
// Materialize the five pinned trees privately for the existing two-stage gate.
// Never install a candidate into a running product or issue a release receipt.
import {execFileSync} from 'node:child_process';
import {lstatSync,mkdirSync,mkdtempSync,readFileSync,realpathSync,rmSync,statfsSync} from 'node:fs';
import {join,resolve,dirname} from 'node:path';
import {layout,repositoryMatrix,verifyInitialComposition} from './inventory.mjs';

const root=resolve(import.meta.dirname,'..');
const env={PATH:'/usr/bin:/bin',LANG:'C.UTF-8',TZ:'UTC',NEXT_TELEMETRY_DISABLED:'1',GIT_CONFIG_NOSYSTEM:'1',
  GIT_CONFIG_GLOBAL:'/dev/null',GIT_NO_REPLACE_OBJECTS:'1',GIT_TERMINAL_PROMPT:'0',GIT_ALLOW_PROTOCOL:'file'};
const git=(cwd,...args)=>execFileSync('/usr/bin/git',['-c','core.hooksPath=/dev/null',...args],
  {cwd,env,stdio:'pipe',timeout:120000,maxBuffer:8388608,encoding:'utf8'}).trim();
const requireState=(ok,message)=>{if(!ok)throw Error(message)};

export function assemble(dir,root,storage,composition,matrix,stage){
  const local=(...args)=>git(dir,...args);
  const fetch=(repo,commit)=>local('fetch','-q','--no-tags','--depth=1',repo,commit);
  local('init','-q','-b','main');
  const supervisor=matrix.find(row=>row.component==='supervisor');
  fetch(root,supervisor.commit);
  // A depth-one checkout otherwise omits the registry's historical citations.
  if(local('ls-tree','--name-only',supervisor.commit,'--','control/knowledge-history.json')){
    const history=JSON.parse(local('show',supervisor.commit+':control/knowledge-history.json'));
    requireState(/^[0-9a-f]{40}$/.test(history.commit),'invalid-knowledge-history');
    fetch(root,history.commit);
  }
  local('update-ref','refs/heads/main',supervisor.commit);
  local('read-tree',supervisor.commit);
  const roots=stableRoots(JSON.parse(local('show',supervisor.commit+':orbit.workspace.json')));
  const selected=[];
  for(const c of composition.components){
    const row=matrix.find(r=>r.component===c.id&&r.stage===stage);
    const path=roots[c.id];
    requireState(row&&path&&c.sourceRoots.length===1&&originalRoots[c.id]===c.sourceRoots[0],'invalid-source-root');
    fetch(join(storage,c.repository+'.git'),row.commit);
    requireState(local('rev-parse',row.commit+'^{tree}')===row.tree,'changed-component-tree');
    if(roots===originalRoots)local('rm','-q','-r','--cached','--',path);
    else requireState(!local('ls-files','--',path),'tracked-product-'+c.id);
    local('read-tree','--prefix='+path+'/',row.commit);
    selected.push({id:c.id,path,commit:row.commit,tree:row.tree});
  }
  const tree=local('write-tree');
  for(const c of selected)requireState(local('rev-parse',tree+':'+c.path)===c.tree,'incomplete-composition');
  requireState(!/^(120000|160000) /m.test(local('ls-tree','-r',tree)),'nonphysical-source');
  local('checkout-index','--all');
  const revision=local('-c','user.name=Orbit validation','-c','user.email=validation@orbit.invalid','commit-tree',tree,
    '-p',supervisor.commit,'-m','Isolated composition verification');
  local('update-ref','refs/heads/main',revision,supervisor.commit);
  return {stage,supervisor:supervisor.commit,tree,selected};
}

// During extraction, an unchanged external product still ships the exact
// package set of the monorepo revision from which its Git tree was extracted.
export function prepareExtractionSources(dir,receipt,baseline){
  requireState(realpathSync(dir)===dir&&dirname(dir)===dirname(root)&&
    dir.startsWith(join(dirname(root),'orbit-verification-'))&&dir!==root,'disposable-gate-required');
  const lock=JSON.parse(readFileSync(join(dir,'orbit.composition.lock.json')));
  requireState(lock.baseline===baseline&&/^[a-f0-9]{40}$/.test(baseline),'invalid-extraction-baseline');
  const pinned=receipt.selected.filter(row=>!nativeComponents.includes(row.id)&&
    lock.components.some(c=>c.id===row.id&&c.commit===row.commit&&c.sourceTree===row.tree));
  if(!pinned.length)return;
  git(dir,'fetch','-q','--no-tags','--depth=1',root,baseline);
  for(const row of pinned)requireState(git(dir,'rev-parse',baseline+':'+row.path)===row.tree,'wrong-extraction-tree');
  const sources=join(dir,'.git','extracted-packages');
  mkdirSync(sources,{mode:0o700});
  requireState(!/^(120000|160000) /m.test(git(dir,'ls-tree','-r',baseline,'--','packages','orbit.workspace.json')),
    'nonphysical-extraction-source');
  const extract=(...args)=>execFileSync('/usr/bin/git',['--work-tree='+sources,...args],
    {cwd:dir,env:{...env,GIT_INDEX_FILE:join(dir,'.git','extraction-index')},stdio:'pipe'});
  extract('read-tree',baseline);
  extract('restore','--source='+baseline,'--worktree','--','packages','orbit.workspace.json');
  return {baseline,products:pinned.map(row=>row.id)};
}

export function runCompatibilityGate(dir,{output='inherit',extraction}={}){
  requireState(dir!==root&&realpathSync(dir)===dir&&
    (dirname(dir)===dirname(root)&&dir.startsWith(join(dirname(root),'orbit-verification-'))||
      dirname(dirname(dir))===dirname(root)&&dirname(dir).startsWith(join(dirname(root),'.orbit-split-'))&&
        join(dirname(dir),'orbit')===dir),'disposable-gate-required');
  // Only these runtimes run scripts in the Forge -> Core gate. The source
  // packages and locks must match the already installed native toolchain.
  const roots=stableRoots(JSON.parse(readFileSync(join(dir,'orbit.workspace.json'))));
  const installed=stableRoots(JSON.parse(readFileSync(join(root,'orbit.workspace.json'))));
  for(const id of ['forge','gastro-oceanica']){
    const suffix=id==='forge'?'':'/app';
    const app=roots[id]+suffix,source=installed[id]+suffix;
    for(const name of ['package-lock.json','package.json','apps/api/package.json','apps/web/package.json']){
      requireState(readFileSync(join(root,source,name)).equals(readFileSync(join(dir,app,name))),'dependency-drift-'+app);
    }
    for(const name of ['node_modules','apps/api/node_modules']){
      const src=join(root,source,name),dst=join(dir,app,name);
      requireState(realpathSync(src)===src&&realpathSync(dirname(dst))===dirname(dst)&&
        !lstatSync(dst,{throwIfNoEntry:false}),'invalid-dependency-source');
      execFileSync('/usr/bin/cp',['-a','--reflink=auto','-T',src,dst],{timeout:180000,env,stdio:'pipe'});
    }
  }
  execFileSync(process.execPath,['tools/orbit/cli.mjs','core','verify','--run','--no-receipt'],
    {cwd:dir,env:{...env,HOME:dir,TMPDIR:dir,...(extraction?{ORBIT_VALIDATION_EXTRACTION:JSON.stringify(extraction)}:{})},stdio:['ignore',output,'inherit'],timeout:1800000});
}

export function verifyComposition(stage,{registry=false,nativeTarget}={}){
  requireState(['dev','hom','prod'].includes(stage),'select-dev-hom-or-prod');
  const {baseline}=verifyInitialComposition(root);
  const {storage,composition}=layout(root);
  const before=repositoryMatrix(root);
  const disk=statfsSync(dirname(root));
  requireState(disk.bavail*disk.bsize>4*1024**3,'insufficient-validation-space');
  const dir=mkdtempSync(join(dirname(root),'orbit-verification-'));
  try{
    // Keep independent products on their actual destination revisions.
    requireState(nativeTarget===undefined||(stage==='dev'&&nativeTarget==='hom')||
      (stage==='hom'&&nativeTarget==='prod'),'invalid-native-transition');
    const source=nativeTarget?before.filter(row=>row.component==='supervisor'||
      row.stage===(nativeComponents.includes(row.component)?stage:nativeTarget))
      .map(row=>row.component==='supervisor'?row:{...row,stage}):before;
    const receipt=assemble(dir,root,storage,composition,source,stage);
    if(nativeTarget)Object.assign(receipt,{scope:'orbita',target:nativeTarget,
      extraction:prepareExtractionSources(dir,receipt,baseline)});
    console.log(JSON.stringify(receipt));
    if(registry)execFileSync(process.execPath,['tools/orbit/architecture/generate-diagrams.mjs','--check-projection'],
      {cwd:dir,env:{...env,HOME:dir,TMPDIR:dir},stdio:'inherit',timeout:30000});
    runCompatibilityGate(dir,{extraction:receipt.extraction});
    requireState(!git(dir,'status','--porcelain','--untracked-files=no'),'modified-validation-source');
    requireState(JSON.stringify(before)===JSON.stringify(repositoryMatrix(root)),'changed-references');
    return {...receipt,verification:'passed',activated:false};
  }finally{rmSync(dir,{recursive:true,force:true});}
}
if(process.argv[1]===import.meta.filename){
  const registry=process.argv[3]==='--registry';
  requireState(process.argv.length===(registry?4:3),'select-stage-and-optional-registry');
  console.log(JSON.stringify(verifyComposition(process.argv[2],{registry})));
}
