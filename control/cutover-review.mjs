// Compare files, modes and removals across the extraction point, current main
// and each candidate. This is a read-only review, never promotion authority.
import {execFileSync} from 'node:child_process';
import {createHash} from 'node:crypto';
import {lstatSync} from 'node:fs';
import {join,resolve} from 'node:path';
import {isDeepStrictEqual} from 'node:util';
import {layout,repositoryMatrix,verifyInitialComposition,verifyDispatchInputs} from './inventory.mjs';
import {originalRoots,readStableRoots} from '../tools/orbit/stable-sources.mjs';

const check=(ok,code)=>{if(!ok)throw Error(code);};
const supervisor=resolve(import.meta.dirname,'..');
const git=(cwd,...args)=>execFileSync('/usr/bin/git',['-c','core.hooksPath=/dev/null','-c','core.fsmonitor=false',
  '-c','gc.auto=0',...args],{cwd,timeout:15000,maxBuffer:8388608,encoding:'utf8',stdio:'pipe',
    env:{PATH:'/usr/bin:/bin',GIT_CONFIG_GLOBAL:'/dev/null',GIT_CONFIG_NOSYSTEM:'1',GIT_NO_LAZY_FETCH:'1',
      GIT_NO_REPLACE_OBJECTS:'1',GIT_OPTIONAL_LOCKS:'0',GIT_ALLOW_PROTOCOL:''}}).trimEnd();
const digest=value=>createHash('sha256').update(JSON.stringify(value)).digest('hex');

function files(cwd,tree){
  const entries=new Map();
  for(const entry of git(cwd,'ls-tree','-rz',tree).split('\0').filter(Boolean)){
    const at=entry.indexOf('\t'),identity=entry.slice(0,at),path=entry.slice(at+1);
    check(/^100(644|755) blob [a-f0-9]{40}$/.test(identity)&&path&&!path.includes('\uFFFD')&&!entries.has(path),
      'unsupported-cutover-entry');
    entries.set(path,identity);
  }
  return entries;
}

export function compareFiles(base,main,product){
  const paths=[...new Set([...base.keys(),...main.keys(),...product.keys()])].sort();
  const counts={carried:0,missing:0,conflicts:0,added:0,modified:0,removed:0};
  const differences=[];
  for(const path of paths){
    const original=base.get(path),stable=main.get(path),candidate=product.get(path);
    if(candidate===stable){
      if(original!==stable)counts.carried++;
      continue;
    }
    const action=original!==stable?(original===candidate?'missing':'conflicts'):
      stable===undefined?'added':candidate===undefined?'removed':'modified';
    counts[action]++;
    differences.push({path,action,original,stable,candidate});
  }
  return {...counts,exact:!differences.length,delta:digest(differences),differences};
}

// Reconstruct the pre-existing Workspace overlap report from Git, without
// accepting paths, revisions or a replacement digest from the command line.
export function matchesWorkspaceReview(previous,baseline,workspaceDev,differences,expected){
  const overlaps=differences.filter(d=>d.action==='conflicts');
  if(!overlaps.length||!expected||baseline===workspaceDev)return false;
  const files=[];
  for(const {path,stable,candidate} of overlaps){
    if(!/^100644 blob [a-f0-9]{40}$/.test(stable)||!/^100644 blob [a-f0-9]{40}$/.test(candidate)||
      previous.get(path)!==stable)return false;
    const blob=stable.slice(12);
    files.push({path,stable:blob,previous:blob,dev:candidate.slice(12)});
  }
  const bytes=JSON.stringify({baseline,workspaceDev,files},null,2)+'\n';
  return createHash('sha256').update(bytes).digest('hex')===expected;
}

// The same stable files may be edited across several DEV releases. Every
// distinct intermediate tree needs its own complete, pinned overlap report.
export function matchesWorkspaceChain(current,history){
  const pending=[current];
  for(const prior of history){
    if(!prior)return false;
    const latest=pending.at(-1);
    if(prior.commit===latest.commit)continue;
    const anchor=pending.every(entry=>entry.differences.every(d=>
      d.action!=='conflicts'||prior.files.get(d.path)===d.stable));
    if(anchor)return pending.every(entry=>matchesWorkspaceReview(
      prior.files,prior.commit,entry.commit,entry.differences,entry.expected));
    if(!prior.expected||!prior.differences.some(d=>d.action==='conflicts')||
      prior.differences.some(d=>d.action==='removed'||d.action==='missing'))return false;
    pending.push(prior);
  }
  return false;
}

function reviewedWorkspace(root,repo,main,commit,differences,base,stable){
  const record='control/verified-dev.json';
  const receipt=revision=>JSON.parse(git(root,'show',revision+':'+record));
  const expected=receipt(main).evidence?.['review-overlap.json'];
  if(!expected)return false;
  function* history(){
    const revisions=git(root,'log','--first-parent','--format=%H',main,'--',record).split('\n');
    let descendant=commit;
    for(const revision of revisions.slice(1)){
      const old=receipt(revision),pin=old.components.find(row=>row.id==='workspace');
      if(old.stage!=='dev'||old.compatibility?.status!=='passed'||pin?.branch!=='workspace-dev'||
        !/^[a-f0-9]{40}$/.test(pin.commit)||git(repo,'merge-base',pin.commit,descendant)!==pin.commit||
        git(repo,'rev-parse',pin.commit+'^{tree}')!==pin.tree)return;
      if(pin.commit===descendant)continue;
      descendant=pin.commit;
      const previous=files(repo,pin.tree);
      yield {commit:pin.commit,files:previous,expected:old.evidence?.['review-overlap.json'],
        differences:compareFiles(base,stable,previous).differences};
    }
  }
  return matchesWorkspaceChain({commit,differences,expected},history());
}

export function reconciledForPreview(dev){
  return dev.missing===0&&dev.removed===0&&dev.conflicts===dev.reviewed;
}

export function reviewCutover(root=supervisor,{details=false}={}){
  const {baseline}=verifyInitialComposition(root);
  const {storage,composition}=layout(root);
  const matrix=repositoryMatrix(root);
  verifyDispatchInputs(root,matrix);
  const main=matrix[0].commit;
  check(readStableRoots(root)===originalRoots,'unexpected-source-layout');
  const clean=()=>!git(root,'status','--porcelain','--untracked-files=normal');
  check(clean(),'dirty-supervisor');
  const components=composition.components.map(c=>{
    const source=originalRoots[c.id],repo=join(storage,c.id+'.git');
    check(isDeepStrictEqual(c.sourceRoots,[source]),'unexpected-source');
    if(source!==c.checkout)check(!lstatSync(join(root,c.checkout),{throwIfNoEntry:false}),'occupied-cutover-destination');
    const base=files(root,baseline+':'+source);
    const stable=files(root,main+':'+source);
    const cache=new Map();
    function stage(name){
      const {tree,commit}=matrix.find(row=>row.component===c.id&&row.stage===name);
      if(!cache.has(tree))cache.set(tree,compareFiles(base,stable,files(repo,tree)));
      const {differences,...summary}=cache.get(tree);
      const reviewed=name==='dev'&&c.id==='workspace'&&summary.conflicts&&
        reviewedWorkspace(root,repo,main,commit,differences,base,stable)?summary.conflicts:0;
      return {commit,tree,...summary,reviewed,unresolved:summary.conflicts-reviewed,...(details?{differences}:{})};
    }
    // Count ignored top-level entries without reading or publishing their names or contents.
    const ignored=git(root,'ls-files','-oz','--ignored','--exclude-standard','--directory','--',source);
    return {component:c.id,source,checkout:c.checkout,ignoredEntries:ignored.split('\0').filter(Boolean).length,
      dev:stage('dev'),hom:stage('hom'),prod:stage('prod')};
  });
  check(clean()&&isDeepStrictEqual(matrix,repositoryMatrix(root)),'cutover-review-drift');
  return {schema:'orbit.cutover-review/1',baseline,main,components,
    devPreservesMain:components.every(({dev})=>!dev.missing&&!dev.conflicts&&!dev.removed),
    devReconciled:components.every(({dev})=>reconciledForPreview(dev)),
    productionExact:components.every(({prod})=>prod.exact),approved:false,activated:false};
}

if(process.argv[1]===import.meta.filename){
  check(process.argv.length===2||process.argv.length===3&&process.argv[2]==='--tracked','invalid-review-command');
  console.log(JSON.stringify(reviewCutover(supervisor,{details:process.argv.length===3}),null,2));
}
