import {execFileSync} from 'node:child_process';
import {existsSync,mkdirSync,readFileSync,realpathSync,statSync,writeFileSync} from 'node:fs';
import {basename,dirname,join,resolve} from 'node:path';
import {parseArgs} from 'node:util';
import {loadComposition} from './composition-manifest.mjs';

const root=resolve(import.meta.dirname,'../..');
const git=(cwd,...args)=>execFileSync('git',['-C',cwd,...args],{encoding:'utf8',stdio:['ignore','pipe','pipe'],maxBuffer:8*1024*1024}).trim();
const safeStage=/^orbit-repository-split-stage-[a-zA-Z0-9_-]+$/;
function directoryFor(value){
  const base=resolve(value);
  if(dirname(base)!==dirname(root)||realpathSync(dirname(base))!==dirname(root)||!safeStage.test(basename(base)))
    throw new Error('Use um diretório irmão privado orbit-repository-split-stage-<id>.');
  if(existsSync(base))throw new Error('O destino já existe; use um diretório novo e preserve o candidato anterior.');
  return base;
}
function existingDirectory(value){
  const base=resolve(value);
  if(dirname(base)!==dirname(root)||realpathSync(dirname(base))!==dirname(root)||!safeStage.test(basename(base))||!existsSync(base))
    throw new Error('Candidato externo não encontrado no local esperado.');
  if(realpathSync(base)!==base||(statSync(base).mode&0o077)||statSync(base).uid!==process.getuid())
    throw new Error('Candidato deve permanecer privado e sem symlinks.');
  return base;
}
function assertSource(commit,component){
  for(const path of component.sourceRoots){
    if(git(root,'cat-file','-t',`${commit}:${path}`)!=='tree')throw new Error(`Fonte ausente em ${component.id}: ${path}`);
    if(git(root,'status','--porcelain','--',path))throw new Error(`Fonte com alterações locais em ${component.id}: ${path}`);
  }
  if(component.sourceRoots.length!==1)throw new Error(`Extração exige uma raiz contínua por checkout: ${component.id}`);
}
function splitSource(commit,component){
  const path=component.sourceRoots[0];
  const split=git(root,'subtree','split','--quiet','--prefix='+path,commit);
  const sourceTree=git(root,'rev-parse',`${commit}:${path}`);
  if(git(root,'rev-parse',`${split}^{tree}`)!==sourceTree)throw new Error(`Árvore de extração divergente em ${component.id}`);
  const history=git(root,'log','--format=%an%x00%ae%x00%at%x00%s',commit,'--',path);
  return {commit:split,sourceTree,history};
}
function prepareBare(path,component,split){
  mkdirSync(path,{mode:0o700});
  const dev=component.branches.dev;
  git(path,'init','--quiet','--bare','--initial-branch='+dev);
  git(path,'fetch','--quiet','--no-tags',root,split.commit);
  for(const branch of [component.branches.dev,component.branches.hom,component.branches.prod])
    git(path,'update-ref','refs/heads/'+branch,split.commit,'');
  if(git(path,'remote'))throw new Error(`Remote inesperado em ${component.id}`);
  for(const branch of Object.values(component.branches)){
    if(git(path,'rev-parse',branch)!==split.commit||git(path,'rev-parse',`${branch}^{tree}`)!==split.sourceTree)
      throw new Error(`Branch ou árvore divergente em ${component.id}/${branch}`);
  }
  if(git(path,'log','--format=%an%x00%ae%x00%at%x00%s',component.branches.dev)!==split.history)
    throw new Error(`Histórico extraído divergente em ${component.id}`);
}

export function extractRepositories({directory,baseline='HEAD',apply=false,reuse}={}){
  if(!directory){if(apply)throw new Error('Diretório externo obrigatório.');return {mode:'plan',manifest:'orbit.composition.json',components:loadComposition(root).components.map(({id,checkout,sourceRoots,projectEnvironmentId,branches,remote})=>({id,checkout,sourceRoots,projectEnvironmentId,branches,remote}))};}
  const base=directoryFor(directory),composition=loadComposition(root),previous=reuse?verifyExtraction(reuse):null;
  const commit=git(root,'rev-parse','--verify','--end-of-options',baseline+'^{commit}');
  if(git(root,'rev-parse','--is-shallow-repository')!=='false')throw new Error('Histórico principal incompleto.');
  for(const component of composition.components)assertSource(commit,component);
  if(!apply)return {mode:'preflight',baseline:commit,directory:base,components:composition.components.map(({id,sourceRoots,projectEnvironmentId,branches})=>({id,sourceRoots,projectEnvironmentId,branches}))};
  mkdirSync(base,{mode:0o700});
  if((statSync(base).mode&0o077)||statSync(base).uid!==process.getuid())throw new Error('Candidato deve ser privado do operador.');
  const result={schemaVersion:1,mode:'verified-local',baseline:commit,directory:base,supervisor:composition.repository,components:[]};
  for(const component of composition.components){
    const repository=join(base,'repositories',component.repository+'.git'),checkout=join(base,'checkouts',component.id);
    mkdirSync(dirname(repository),{recursive:true,mode:0o700});
    const old=previous?.components.find(item=>item.id===component.id);
    const sourceTree=git(root,'rev-parse',`${commit}:${component.sourceRoots[0]}`);
    const sourceHistory=git(root,'log','--format=%an%x00%ae%x00%at%x00%s',commit,'--',component.sourceRoots[0]);
    let split;
    if(old&&old.sourceTree===sourceTree&&
      git(old.repository,'log','--format=%an%x00%ae%x00%at%x00%s',component.branches.dev)===sourceHistory){
      git(root,'clone','--quiet','--bare',old.repository,repository);
      for(const remote of git(repository,'remote').split('\n').filter(Boolean))git(repository,'remote','remove',remote);
      split={commit:old.commit,sourceTree,history:sourceHistory};
    }else{
      split=splitSource(commit,component);
      prepareBare(repository,component,split);
    }
    for(const branch of Object.values(component.branches))
      if(git(repository,'rev-parse',branch)!==split.commit||git(repository,'rev-parse',`${branch}^{tree}`)!==split.sourceTree)
        throw new Error(`Branch ou árvore divergente em ${component.id}/${branch}`);
    mkdirSync(dirname(checkout),{recursive:true,mode:0o700});
    git(repository,'worktree','add','--quiet',checkout,component.branches.dev);
    if(git(checkout,'branch','--show-current')!==component.branches.dev||git(checkout,'rev-parse','HEAD')!==split.commit||
      git(checkout,'status','--porcelain')||realpathSync(git(checkout,'rev-parse','--git-common-dir'))!==realpathSync(repository))
      throw new Error(`Checkout DEV divergente em ${component.id}`);
    result.components.push({id:component.id,projectEnvironmentId:component.projectEnvironmentId,repository,checkout,sourceRoots:component.sourceRoots,branches:component.branches,
      remote:null,sourceTree:split.sourceTree,commit:split.commit,historyCommits:Number(git(repository,'rev-list','--count',split.commit))});
  }
  writeFileSync(join(base,'CHECKPOINT.json'),JSON.stringify(result,null,2)+'\n',{mode:0o600,flag:'wx'});
  return result;
}

export function verifyExtraction(directory){
  const base=existingDirectory(directory),composition=loadComposition(root);
  const checkpoint=JSON.parse(readFileSync(join(base,'CHECKPOINT.json'),'utf8'));
  if(checkpoint.schemaVersion!==1||checkpoint.mode!=='verified-local'||
    git(root,'rev-parse','--verify','--end-of-options',checkpoint.baseline+'^{commit}')!==checkpoint.baseline||
    checkpoint.components.length!==composition.components.length)throw new Error('Checkpoint incompleto ou baseline indisponível.');
  for(const component of composition.components){
    const row=checkpoint.components.find(item=>item.id===component.id);
    if(!row||(row.projectEnvironmentId!==undefined&&row.projectEnvironmentId!==component.projectEnvironmentId)||
      JSON.stringify(row.branches)!==JSON.stringify(component.branches)||row.remote!==null||
      row.repository!==join(base,'repositories',component.repository+'.git')||row.checkout!==join(base,'checkouts',component.id))
      throw new Error(`Checkpoint de composição divergente em ${component.id}.`);
    for(const source of component.sourceRoots)
      if(git(root,'rev-parse',`${checkpoint.baseline}:${source}`)!==row.sourceTree)throw new Error(`Fonte mudou em ${component.id}.`);
    if(git(row.repository,'rev-parse','--is-bare-repository')!=='true'||git(row.repository,'remote'))
      throw new Error(`Repositório bare ou remote divergente em ${component.id}.`);
    const refs=git(row.repository,'for-each-ref','--format=%(refname)','refs/heads').split('\n').sort();
    if(JSON.stringify(refs)!==JSON.stringify(Object.values(component.branches).map(branch=>'refs/heads/'+branch).sort()))
      throw new Error(`Inventário de branches divergente em ${component.id}.`);
    for(const branch of Object.values(component.branches))
      if(git(row.repository,'rev-parse',branch)!==row.commit||git(row.repository,'rev-parse',`${branch}^{tree}`)!==row.sourceTree)
        throw new Error(`Branch/árvore divergente em ${component.id}/${branch}.`);
    if(git(row.repository,'rev-list','--count',row.commit)!==String(row.historyCommits)||
      git(row.checkout,'branch','--show-current')!==component.branches.dev||git(row.checkout,'rev-parse','HEAD')!==row.commit||
      git(row.checkout,'status','--porcelain')||realpathSync(git(row.checkout,'rev-parse','--git-common-dir'))!==realpathSync(row.repository))
      throw new Error(`Checkout ou histórico divergente em ${component.id}.`);
  }
  return {...checkpoint,mode:'verified-local-current'};
}

export function execute(_command,args){
  const {values}=parseArgs({args,options:{directory:{type:'string'},baseline:{type:'string'},apply:{type:'boolean'},verify:{type:'boolean'},reuse:{type:'string'}}});
  if(values.verify){if(!values.directory)throw new Error('--verify exige --directory.');return verifyExtraction(values.directory)}
  return extractRepositories(values);
}
