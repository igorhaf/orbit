import {execFileSync} from 'node:child_process';
import {lstatSync,mkdirSync,readFileSync,realpathSync,writeFileSync} from 'node:fs';
import {join,resolve} from 'node:path';
import {parseArgs} from 'node:util';
import {loadComposition} from './composition-manifest.mjs';
import {verifyExtraction} from './repository-extraction.mjs';

const root=resolve(import.meta.dirname,'../..');
const storage=resolve(root,'../orbit-repositories');
const git=(cwd,...args)=>execFileSync('/usr/bin/git',['-c','core.hooksPath=/dev/null','-c','core.fsmonitor=false','-C',cwd,...args],{
  env:{PATH:'/usr/bin:/bin',GIT_CONFIG_NOSYSTEM:'1',GIT_CONFIG_GLOBAL:'/dev/null',GIT_NO_REPLACE_OBJECTS:'1'},
  encoding:'utf8',stdio:'pipe',timeout:60000,maxBuffer:8388608}).trim();

function assertFolder(path,privateMode=false){
  const info=lstatSync(path);
  if(!info.isDirectory()||realpathSync(path)!==path||info.uid!==process.getuid()||(privateMode&&(info.mode&0o077)))
    throw Error('Diretório inesperado ou sem isolamento físico: '+path);
}

function assertAbsent(path){
  try{lstatSync(path)}catch(error){if(error.code==='ENOENT')return;throw error}
  throw Error('Destino ocupado, preservado: '+path);
}

function verifyRefs(row,repo){
  assertFolder(repo,true);
  if(git(repo,'rev-parse','--is-bare-repository')!=='true'||git(repo,'remote')||
     git(repo,'for-each-ref','--format=%(refname)','refs/heads').split('\n').sort().join()!==
     Object.values(row.branches).map(branch=>'refs/heads/'+branch).sort().join())throw Error('Inventário Git divergente: '+row.id);
  for(const branch of Object.values(row.branches)){
    if(git(repo,'rev-parse','refs/heads/'+branch)!==row.commit||
       git(repo,'rev-parse','refs/heads/'+branch+'^{tree}')!==row.sourceTree)throw Error('Ref divergente: '+branch);
  }
}

export function mountRepositories({directory,apply=false,verify=false}={}){
  if(!directory||apply&&verify)throw Error('Informe --directory e no máximo uma opção --apply ou --verify.');
  const candidate=verifyExtraction(directory);
  if(new Set(candidate.components.map(item=>item.repository)).size!==5)throw Error('Repositórios duplicados.');
  const composition=loadComposition(root);
  if(git(root,'branch','--show-current')!=='main')throw Error('Supervisor fora de main.');
  const components=composition.components.map(c=>{
    const row=candidate.components.find(item=>item.id===c.id);
    assertFolder(row.repository,true);
    const source=c.sourceRoots[0];
    if(row.projectEnvironmentId!==c.projectEnvironmentId||git(root,'rev-parse','HEAD:'+source)!==row.sourceTree||
      git(root,'status','--porcelain','--',source)||git(row.repository,'log','--format=%an%x00%ae%x00%at%x00%s',row.commit)!==
      git(root,'log','--format=%an%x00%ae%x00%at%x00%s','HEAD','--',source))
      throw Error('O histórico ou a árvore mudou: '+c.id);
    const mounts=['dev','hom'].map(stage=>({stage,path:c[stage+'Checkout'],branch:c.branches[stage]}));
    for(const {path} of mounts){
      if(git(root,'ls-files','--',path)||git(root,'check-ignore','--',path+'/')!==path+'/')throw Error('Destino sem isolamento do supervisor: '+path);
      if(!verify)assertAbsent(join(root,path));
    }
    return {id:c.id,branches:c.branches,remote:null,commit:row.commit,sourceTree:row.sourceTree,historyCommits:row.historyCommits,mounts};
  });
  assertFolder(join(root,'products'));
  const dirs=[storage,join(root,'products/dev'),join(root,'products/hom')];
  for(const dir of dirs)if(!verify)assertAbsent(dir);
  const receipt={schemaVersion:1,baseline:candidate.baseline,components};
  if(!apply&&!verify)return {mode:'plan',...receipt};
  if(apply)for(const dir of dirs)mkdirSync(dir,{mode:0o700});
  for(const dir of dirs)assertFolder(dir,true);
  for(const row of components){
    const repo=join(storage,row.id+'.git');
    if(apply){
      const from=candidate.components.find(item=>item.id===row.id).repository;
      mkdirSync(repo,{mode:0o700});
      git(root,'clone','--bare','--no-local','--quiet',from,repo);
      git(repo,'remote','remove','origin');
      // The monorepo's ignore rules no longer protect independent product checkouts.
      writeFileSync(join(repo,'info/exclude'),readFileSync(join(root,'.gitignore')));
    }
    verifyRefs(row,repo);
    for(const mount of row.mounts){
      const path=join(root,mount.path);
      if(apply)git(repo,'worktree','add','--quiet',path,mount.branch);
      assertFolder(path);
      if(git(path,'rev-parse','--show-toplevel')!==path||git(path,'rev-parse','--git-common-dir')!==repo||
        git(path,'symbolic-ref','HEAD')!=='refs/heads/'+mount.branch||git(path,'rev-parse','HEAD')!==row.commit||
        git(path,'status','--porcelain'))throw Error('Checkout divergente: '+mount.path);
    }
  }
  const file=join(storage,'initial-composition.json');
  if(apply)writeFileSync(file,JSON.stringify(receipt,null,2)+'\n',{flag:'wx',mode:0o600});
  if(JSON.stringify(JSON.parse(readFileSync(file)))!==JSON.stringify(receipt))throw Error('Recibo inicial divergente.');
  return {mode:'verified-initial-mount',...receipt};
}

export function execute(_command,args){
  return mountRepositories(parseArgs({args,options:{directory:{type:'string'},apply:{type:'boolean'},verify:{type:'boolean'}}}).values);
}
