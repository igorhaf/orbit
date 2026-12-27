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
      return {commit,tree,...summary,...(details?{differences}:{})};
    }
    // Count ignored top-level entries without reading or publishing their names or contents.
    const ignored=git(root,'ls-files','-oz','--ignored','--exclude-standard','--directory','--',source);
    return {component:c.id,source,checkout:c.checkout,ignoredEntries:ignored.split('\0').filter(Boolean).length,
      dev:stage('dev'),hom:stage('hom'),prod:stage('prod')};
  });
  check(clean()&&isDeepStrictEqual(matrix,repositoryMatrix(root)),'cutover-review-drift');
  return {schema:'orbit.cutover-review/1',baseline,main,components,
    devPreservesMain:components.every(({dev})=>!dev.missing&&!dev.conflicts&&!dev.removed),
    productionExact:components.every(({prod})=>prod.exact),approved:false,activated:false};
}

if(process.argv[1]===import.meta.filename){
  check(process.argv.length===2||process.argv.length===3&&process.argv[2]==='--tracked','invalid-review-command');
  console.log(JSON.stringify(reviewCutover(supervisor,{details:process.argv.length===3}),null,2));
}
