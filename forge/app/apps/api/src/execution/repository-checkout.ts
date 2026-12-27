import {readFile,realpath} from 'node:fs/promises';
import {isAbsolute,join,resolve} from 'node:path';
import {isDevRepositoryTarget,type ForgeRunDispatch} from './forge-run-contract';
import {runManagedProcess} from './managed-process';

type Target=NonNullable<ForgeRunDispatch['repositoryTarget']>;
export async function verifiedRepositoryCheckout(target:Target,authorizedRoot:string,configuredRoot=process.env.ORBIT_REPOSITORY_ROOT){
  if(!configuredRoot||!isAbsolute(configuredRoot)||!isDevRepositoryTarget(target))throw new Error('Destino DEV inválido.');
  const root=await realpath(configuredRoot);
  const manifest=JSON.parse(await readFile(join(root,'orbit.composition.json'),'utf8'));
  const matches=manifest.components.filter((c:Record<string,unknown>)=>c.id===target.componentId||c.projectEnvironmentId===target.projectEnvironmentId);
  const component=matches[0];
  if(manifest.schemaVersion!==1||manifest.dispatch?.executor!=='forge'||manifest.dispatch?.targetStage!=='dev'||
    matches.length!==1||component.id!==target.componentId||component.repository!==target.componentId||
    component.projectEnvironmentId!==target.projectEnvironmentId||component.devCheckout!==target.checkoutPath||
    [component.branches.prod,component.branches.hom].includes(target.branch))throw new Error('Destino DEV diverge da composição.');
  const checkout=resolve(root,target.checkoutPath);
  if(checkout!==authorizedRoot||await realpath(checkout)!==checkout)throw new Error('Raiz DEV não autorizada para este projeto.');
  const git=async(...args:string[])=>{
    const result=await runManagedProcess('/usr/bin/git',['-c','core.fsmonitor=false','-c','core.hooksPath=/dev/null',...args],{
      cwd:checkout,timeoutMs:5000,maxOutputBytes:4096,
      env:{PATH:'/usr/bin:/bin',GIT_CONFIG_NOSYSTEM:'1',GIT_CONFIG_GLOBAL:'/dev/null',GIT_NO_REPLACE_OBJECTS:'1',GIT_OPTIONAL_LOCKS:'0'}});
    if(result.code!==0)throw new Error('Checkout DEV sem referência verificável.');
    return result.stdout.trim();
  };
  const [top,common,head]= (await git('rev-parse','--show-toplevel','--path-format=absolute','--git-common-dir','HEAD')).split('\n');
  const expectedCommon=resolve(root,'../orbit-repositories',target.componentId+'.git');
  if(top!==checkout||common!==expectedCommon||await realpath(common)!==common||!/^[a-f0-9]{40,64}$/.test(head)||
     await git('symbolic-ref','HEAD')!=='refs/heads/'+target.branch)throw new Error('Checkout ou branch DEV divergente.');
  return head;
}

export function repositoryDispatchHost(){
  const mode=process.env.ORBIT_PRODUCT_REPOSITORY_DISPATCH;
  if(mode===undefined||mode==='disabled')return {};
  if(mode!=='enabled')throw new Error('Modo de despacho de repositórios inválido.');
  return {verifyRepository:verifiedRepositoryCheckout};
}
