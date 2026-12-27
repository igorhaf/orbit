import {execFileSync} from 'node:child_process';
import {join,resolve} from 'node:path';
import {lstatSync,realpathSync,readFileSync} from 'node:fs';
import {isDeepStrictEqual} from 'node:util';
import {loadComposition} from '../tools/orbit/composition-manifest.mjs';

function requireState(condition,message){if(!condition)throw Error(message)}
function git(cwd,...args){
  return execFileSync('/usr/bin/git',['-c','core.fsmonitor=false','-c','core.hooksPath=/dev/null',...args],{
    cwd,encoding:'utf8',timeout:5000,maxBuffer:65536,stdio:'pipe',
    env:{PATH:'/usr/bin:/bin',GIT_CONFIG_NOSYSTEM:'1',GIT_CONFIG_GLOBAL:'/dev/null',GIT_NO_REPLACE_OBJECTS:'1',GIT_OPTIONAL_LOCKS:'0'}
  }).trimEnd();
}
const head=cwd=>git(cwd,'rev-parse','--verify','HEAD^{commit}');
const supervisorRoot=resolve(import.meta.dirname,'..');
const ref=branch=>'refs/heads/'+branch;
export const promotionJournal=root=>join(root,'.git','orbit-promotion-set.pending');
export function pendingSet(root){
  return Boolean(lstatSync(promotionJournal(root),{throwIfNoEntry:false}));
}
export function layout(root){
  const storage=resolve(root,'../orbit-repositories');
  const info=lstatSync(storage);
  requireState(realpathSync(root)===root&&git(root,'rev-parse','--show-toplevel')===root&&
    realpathSync(storage)===storage&&info.isDirectory()&&info.uid===process.getuid()&&!(info.mode&0o077),'untrusted-storage');
  const composition=loadComposition(root);
  requireState(git(root,'symbolic-ref','HEAD')===ref('main'),'supervisor-outside-main');
  return {storage,composition};
}
function inspectProduct(storage,component){
  const repo=join(storage,component.id+'.git');
  requireState(realpathSync(repo)===repo&&git(repo,'rev-parse','--is-bare-repository')==='true','invalid-repository');
  const refs=git(repo,'for-each-ref','--format=%(refname) %(objectname) %(tree) %(symref)','refs/heads').split('\n').map(line=>line.trim().split(' '));
  return Object.entries(component.branches).map(([stage,branch])=>{
    const match=refs.find(row=>row[0]===ref(branch));
    requireState(match?.length===3&&match[1]&&match[2],'invalid-branch');
    return {component:component.id,repository:component.repository,branch,stage,commit:match[1],tree:match[2],status:'local'};
  });
}

export function repositoryMatrix(root=supervisorRoot){
  const {storage,composition}=layout(root);
  const commit=head(root);
  return [{component:'supervisor',repository:'orbit',branch:'main',stage:'main',commit,
    tree:git(root,'rev-parse',commit+'^{tree}'),status:'local'},
    ...composition.components.flatMap(c=>inspectProduct(storage,c))];
}

// A compatibility result belongs to the entire DEV composition. An old
// receipt for a single component is insufficient after another ref advances.
export function verifiedDev(approved,matrix){
  const rows=matrix.filter(r=>r.stage==='dev');
  return approved.schemaVersion===1&&approved.stage==='dev'&&approved.compatibility?.status==='passed'&&
    rows.length===5&&approved.components.length===rows.length&&rows.every(row=>approved.components.some(pin=>
      pin.id===row.component&&pin.commit===row.commit&&pin.tree===row.tree&&pin.branch===row.branch));
}

// Project registration and dispatch may use only the tested composition
// and clean DEV worktrees. Reject a locally substituted receipt or manifest.
export function verifyDispatchInputs(root=supervisorRoot,expected=repositoryMatrix(root)){
  const {composition}=layout(root);
  for(const file of ['orbit.composition.json','control/verified-dev.json']){
    requireState(git(root,'rev-parse','HEAD:'+file)===git(root,'hash-object','--no-filters',file),'uncommitted-dispatch-input');
  }
  const receipt=JSON.parse(readFileSync(join(root,'control/verified-dev.json')));
  requireState(verifiedDev(receipt,expected),'unverified-dev-composition');
  for(const c of composition.components){
    const path=join(root,c.devCheckout);
    requireState(git(path,'symbolic-ref','HEAD')===ref(c.branches.dev)&&
      !git(path,'status','--porcelain','--untracked-files=normal'),'unexpected-dev-checkout-'+c.id);
  }
  requireState(isDeepStrictEqual(expected,repositoryMatrix(root)),'ref-drift');
  return true;
}

// Verify immutable extraction evidence separately from the evolving branch tips.
export function verifyInitialComposition(root=supervisorRoot){
  const {storage,composition}=layout(root);
  const lock=JSON.parse(readFileSync(join(root,'orbit.composition.lock.json'),'utf8'));
  requireState(lock.schemaVersion===1&&isDeepStrictEqual(lock,JSON.parse(readFileSync(join(storage,'initial-composition.json'),'utf8')))&&
    /^[a-f0-9]{40}$/.test(lock.baseline)&&git(root,'merge-base',lock.baseline,'HEAD')===lock.baseline&&
    lock.components.length===composition.components.length,'invalid-extraction-receipt');
  const matrix=repositoryMatrix(root);
  const components=composition.components.map(c=>{
    const entry=lock.components.find(row=>row.id===c.id);
    const repo=join(storage,c.id+'.git');
    const mounts=['dev','hom'].map(stage=>({stage,path:c[stage+'Checkout'],branch:c.branches[stage]}));
    requireState(entry&&entry.remote===null&&isDeepStrictEqual(entry.branches,c.branches)&&isDeepStrictEqual(entry.mounts,mounts)&&
      /^[a-f0-9]{40}$/.test(entry.commit)&&git(repo,'rev-parse',entry.commit+'^{tree}')===entry.sourceTree&&
      git(root,'rev-parse',lock.baseline+':'+c.sourceRoots[0])===entry.sourceTree&&
      Number(git(repo,'rev-list','--count',entry.commit))===entry.historyCommits,'extraction-mismatch-'+c.id);
    const refs=matrix.filter(row=>row.component===c.id);
    requireState(refs.length===3&&refs.every(row=>git(repo,'merge-base',entry.commit,row.commit)===entry.commit),'history-diverged-'+c.id);
    for(const mount of mounts){
      const path=join(root,mount.path);
      requireState(realpathSync(path)===path&&git(path,'rev-parse','--show-toplevel')===path&&
        git(path,'rev-parse','--git-common-dir')===repo&&git(path,'symbolic-ref','HEAD')===ref(mount.branch)&&
        head(path)===refs.find(row=>row.stage===mount.stage).commit,'invalid-mount-'+c.id);
    }
    return {id:c.id,historyCommits:entry.historyCommits,advanced:refs.filter(row=>row.commit!==entry.commit).map(row=>row.stage)};
  });
  return {baseline:lock.baseline,components};
}

if(process.argv[1]===import.meta.filename)console.log(JSON.stringify(verifyInitialComposition(),null,2));
