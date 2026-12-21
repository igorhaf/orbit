import {isValidationSummary,type ValidationSummary} from '../domain/validation-summary';
import {createHash} from 'node:crypto';
import {createReadStream,existsSync} from 'node:fs';
import {lstat,realpath} from 'node:fs/promises';
import {dirname,relative,resolve} from 'node:path';
import type {PluginExecutionContext,PluginOutput} from '../plugins/contract';
import {isResponsibilityPreviewLayer,isRemoteReadPath,isValidationPathSelection,LocalToolExecutionError,type LocalToolResult} from './local-tool-contract';
import {assertIsolatedExecutionRoot,currentIsolatedExecution,isolatedProcessEnvironment} from './isolated-execution-policy';
import type {ProcessResourceReceipt} from './process-resource-contract';
import {runManagedProcess} from './managed-process';
import {redact,redactContext,safePath,isReservedExecutionPath} from './security';
import {assertLocalCodeExecutionAllowed} from './runtime-code-policy';
import {orbitContextRuntime} from '../orbit-architecture';
import {currentWorkspaceWriteLease} from './workspace-coordinator';

const cliOutputLimit=1024*1024;
const resultLimit=32_000;

function authorizedToolContext(input:PluginExecutionContext|undefined,required:string[]){
  if(!input)throw new Error('Contexto de execução ausente.');
  assertLocalCodeExecutionAllowed(orbitContextRuntime);
  if(!required.every(permission=>input.permissions.includes(permission)))throw new Error('Permissão da ferramenta local insuficiente.');
  if(input.signal.aborted)throw new Error('A execução foi cancelada.');
  return input;
}

function sanitizeToolData(value:unknown):unknown{
  if(typeof value==='string')return redactContext(value);
  if(Array.isArray(value))return value.map(sanitizeToolData);
  if(value&&typeof value==='object')return Object.fromEntries(Object.entries(value).map(([key,entry])=>[key,/(?:password|secret|credential|api[_-]?key|authorization|private[_-]?key|access[_-]?token|refresh[_-]?token)/i.test(key)?'[REDACTED]':sanitizeToolData(entry)]));
  return value;
}

/** Conceal body contents; persist a bounded, redacted result and measured duration. */
type ToolExitObserver=(code:number|null,resources?:ProcessResourceReceipt)=>void;
async function observedTool(tool:string,args:Record<string,unknown>,operation:(onExit:ToolExitObserver,onValidation:(summary:ValidationSummary)=>void)=>Promise<unknown>):Promise<PluginOutput>{
  const start=performance.now();let exitCode:number|null=null;let resources:ProcessResourceReceipt|undefined;let validation:ValidationSummary|undefined;
  const inputBytes=Buffer.byteLength(JSON.stringify(args));
  const duration=()=>Math.max(0,Math.round(performance.now()-start));
  try{
    const data=await operation((code,measurement)=>{exitCode=code;resources=measurement},summary=>{validation=summary});
    const raw=JSON.stringify(sanitizeToolData(data));
    if(Buffer.byteLength(raw)>resultLimit)throw new Error('O resultado excede o limite estruturado da ferramenta.');
    const value:LocalToolResult={schemaVersion:1,tool,status:'completed',durationMs:duration(),inputBytes,resultBytes:Buffer.byteLength(raw),exitCode,...(resources?{resources}:{}),...(validation?{validation}:{}),data:JSON.parse(raw)};
    return {type:'local-tool',label:tool,value};
  }catch(error){
    throw new LocalToolExecutionError(redact((error as Error).message),{schemaVersion:1,tool,status:'failed',durationMs:duration(),inputBytes,resultBytes:0,exitCode,...(resources?{resources}:{}),...(validation?{validation}:{}),data:null});
  }
}

async function projectFile(input:PluginExecutionContext,path:unknown,maxFileBytes=64000){
  if(typeof path!=='string'||!path||path.length>1000)throw new Error('Caminho da ferramenta inválido.');
  return safePath(input.projectRoot,path,'file',maxFileBytes);
}

export async function inspectLocalFile(input:PluginExecutionContext|undefined,path:unknown){
  const scope=authorizedToolContext(input,['filesystem.read']);
  return observedTool('inspect-file',{path},async()=>{
    await assertIsolatedExecutionRoot(scope.projectRoot);
    const file=await projectFile(scope,path,10_000_000);const hash=createHash('sha256');let bytes=0;
    for await(const chunk of createReadStream(file,{signal:scope.signal})){bytes+=chunk.length;if(bytes>10_000_000)throw new Error('O arquivo mudou ou excedeu o limite de inspeção.');hash.update(chunk);}
    return {path:relative(await realpath(scope.projectRoot),file).replaceAll('\\','/'),bytes,sha256:hash.digest('hex')};
  });
}

async function gitRead(input:PluginExecutionContext,args:string[],onExit:ToolExitObserver){
  await assertIsolatedExecutionRoot(input.projectRoot);
  const root=await realpath(input.projectRoot);
  const result=await runManagedProcess('/usr/bin/git',['--no-optional-locks','--no-pager','-c','core.hooksPath=/dev/null','-c','core.fsmonitor=false','-c','core.untrackedCache=false','-c','diff.external=','-c','core.attributesFile=/dev/null','-C',root,...args],{cwd:currentWorkspaceWriteLease()?.resource||root,env:{...isolatedProcessEnvironment(),GIT_ATTR_NOSYSTEM:'1',GIT_LFS_SKIP_SMUDGE:'1'},signal:input.signal,timeoutMs:10000,maxOutputBytes:cliOutputLimit,measureResources:true});
  onExit(result.code,result.resources);
  if(Buffer.byteLength(result.stdout)>=cliOutputLimit)throw new Error('A saída Git excedeu o limite de captura.');
  if(result.code!==0)throw new Error('A inspeção Git falhou: '+redact(result.stderr).slice(-1000));
  return result.stdout;
}
export async function inspectGitStatus(input:PluginExecutionContext|undefined){
  const scope=authorizedToolContext(input,['filesystem.read','process.execute']);
  return observedTool('git-status',{},async onExit=>{
    const raw=await gitRead(scope,['status','--porcelain=v1','--untracked-files=normal','--ignore-submodules=all','--','.'],onExit);
    const lines=raw.split('\n').filter(Boolean);
    return {changes:lines.length,clean:lines.length===0,entries:lines.slice(0,80).map(line=>redact(line).slice(0,240)),omitted:Math.max(0,lines.length-80)};
  });
}
export async function inspectGitDiff(input:PluginExecutionContext|undefined,staged:boolean){
  const scope=authorizedToolContext(input,['filesystem.read','process.execute']);
  return observedTool('git-diff-summary',{staged},async onExit=>{
    const raw=await gitRead(scope,['diff','--no-ext-diff','--no-textconv','--stat','--ignore-submodules=all',...(staged?['--cached']:[]),'--','.'],onExit);
    const lines=raw.split('\n').filter(Boolean);
    return {staged,lines:lines.slice(0,80).map(line=>redact(line).slice(0,240)),omitted:Math.max(0,lines.length-80)};
  });
}

/** The CLI is trusted host code. A registered arbitrary project cannot choose its executable. */
async function orbitCliRoot(input:PluginExecutionContext){
  if(currentIsolatedExecution())throw new Error('O CLI do monorepo exige a raiz autorizada compartilhada.');
  const project=await realpath(input.projectRoot);
  for(let directory=__dirname;;directory=dirname(directory)){
    if(existsSync(resolve(directory,'orbit.workspace.json'))&&existsSync(resolve(directory,'tools/orbit/cli.mjs'))){
      const host=await realpath(directory);
      if(host!==project)throw new Error('Esta ferramenta é restrita ao projeto monorepo autorizado.');
      return {root:host,cli:await safePath(host,'tools/orbit/cli.mjs')};
    }
    if(directory===dirname(directory))throw new Error('CLI do Órbita indisponível no host.');
  }
}
async function cliPath(input:PluginExecutionContext,path:unknown){
  const file=await projectFile(input,path,1_000_000);
  return relative(await realpath(input.projectRoot),file).replaceAll('\\','/');
}
/** A deleted source can still be analyzed against Git HEAD. Existing ancestors
 * must be canonical and the path must pass the same reserved-resource policy. */
async function cliValidationPath(input:PluginExecutionContext,path:unknown){
  try{return await cliPath(input,path);}
  catch(error){
    if((error as NodeJS.ErrnoException).code!=='ENOENT'||!isRemoteReadPath(path)||isReservedExecutionPath(path))throw error;
    const root=await realpath(input.projectRoot), target=resolve(root,path);
    // A dangling symlink is an existing unsafe source, not a deleted file.
    if(await lstat(target).then(()=>true,error=>{if(error.code!=='ENOENT')throw error;return false;}))throw error;
    let ancestor=dirname(target);
    while(ancestor!==root){
      try{
        if(await safePath(root,ancestor,'directory')!==ancestor)throw new Error('Caminho de validação não canônico.');
        break;
      }catch(error){
        if((error as NodeJS.ErrnoException).code!=='ENOENT')throw error;
        if(await lstat(ancestor).then(()=>true,error=>{if(error.code!=='ENOENT')throw error;return false;}))throw error;
        ancestor=dirname(ancestor);
      }
    }
    return relative(root,target).replaceAll('\\','/');
  }
}
async function runOrbitCli(input:PluginExecutionContext,args:string[],onExit:ToolExitObserver,timeoutMs=30000,onValidation?:(summary:ValidationSummary)=>void){
  const {root,cli}=await orbitCliRoot(input);
  const result=await runManagedProcess(process.execPath,[cli,...args],{cwd:root,env:{...isolatedProcessEnvironment(),PATH:`${dirname(process.execPath)}:/usr/bin:/bin`},signal:input.signal,timeoutMs,maxOutputBytes:cliOutputLimit,measureResources:true});
  onExit(result.code,result.resources);
  if(Buffer.byteLength(result.stdout)>=cliOutputLimit)throw new Error('A saída do CLI excedeu o limite de captura.');
  let data:Record<string,unknown>;
  try{data=JSON.parse(result.stdout)}catch{throw new Error('O CLI retornou uma resposta estruturada inválida.');}
  if(onValidation&&isValidationSummary(data.validation)&&data.ok===(result.code===0))onValidation(data.validation);
  const isValidationPlan=args[0]==='check'&&!args.includes('--run')&&data.verificationStatus==='planned';
  if(!isValidationPlan&&(result.code!==0||data.ok===false)){
    const failed=Array.isArray(data.checks)?data.checks.filter(check=>check?.status==='failed').map(check=>check.id).slice(0,20):[];
    throw new Error('A ferramenta local falhou: '+redact(failed.length?failed.join(', '):String(data.error??'verificação não aprovada')).slice(0,1000));
  }
  return data;
}
const sample=(value:unknown,limit=30)=>Array.isArray(value)?value.slice(0,limit):[];

export async function localDependencyInventory(input:PluginExecutionContext|undefined,path:unknown,proposedLayer?:unknown){
  const scope=authorizedToolContext(input,['filesystem.read','process.execute']);
  if(proposedLayer!==undefined&&!isResponsibilityPreviewLayer(proposedLayer))throw new Error('Camada proposta inválida.');
  return observedTool('dependency-inventory',{path,...(proposedLayer?{proposedLayer}:{})},async onExit=>{
    const result=await runOrbitCli(scope,['catalog','--dependencies','--path',await cliPath(scope,path),...(proposedLayer?['--proposed-layer',proposedLayer]:[])],onExit);
    const neighborhood=result.neighborhood as Record<string,unknown>;
    const computed=neighborhood.computedModuleReview as {count:number;configuredSites?:number;unresolvedSites?:number;sites:unknown[];truncated:boolean}|undefined;
    const computedSites=computed?sample(computed.sites,20).map(site=>{
      const value=site as Record<string,unknown>,candidates=Array.isArray(value.candidates)?value.candidates:[];
      return {...value,candidates:sample(candidates,20),candidateCount:candidates.length,candidatesTruncated:candidates.length>20};
    }):[];
    return {sourceFingerprint:result.sourceFingerprint,scan:result.scan,node:neighborhood.node,outgoingCount:neighborhood.outgoingCount,incomingCount:neighborhood.incomingCount,outgoing:sample(neighborhood.outgoing,20),incoming:sample(neighborhood.incoming,20),publicDeclarations:sample(neighborhood.publicDeclarations,20),unresolved:sample(neighborhood.unresolved,20),computedModuleReview:computed?{count:computed.count,configuredSites:computed.configuredSites??null,unresolvedSites:computed.unresolvedSites??null,sites:computedSites,truncated:computed.truncated||computed.count>20}:null,duplicateCopies:sample(neighborhood.duplicateCopies,20),responsibilityReview:neighborhood.responsibilityReview??null,...(result.rolePreview?{rolePreview:result.rolePreview}:{})};
  });
}
export async function localCoveragePlan(input:PluginExecutionContext|undefined,matrix:unknown,classification:unknown,coverageScope?:unknown){
  const scope=authorizedToolContext(input,['filesystem.read','process.execute']);
  if(coverageScope!==undefined&&coverageScope!=='main'&&coverageScope!=='sub')throw new Error('Escopo de cobertura inválido.');
  return observedTool('coverage-plan',{matrix,classification,...(coverageScope?{scope:coverageScope}:{})},async onExit=>{
    const result=await runOrbitCli(scope,['plan','--coverage',await cliPath(scope,matrix),'--classification',await cliPath(scope,classification),...(coverageScope?['--scope',coverageScope]:[])],onExit);
    return {scope:result.scope,total:result.total,complete:result.complete,pending:result.pending,classifications:result.classifications,validatedPercent:result.validatedPercent,deterministicPendingPercent:result.deterministicPendingPercent,conditionalCoveragePercent:result.conditionalCoveragePercent,batches:sample(result.deterministicBatches,30),remaining:sample(result.pendingRequirements,40),reviewQueue:sample(result.reviewQueue,40)};
  });
}
export async function localEfficiency(input:PluginExecutionContext|undefined,path:unknown){
  const scope=authorizedToolContext(input,['filesystem.read','process.execute']);
  return observedTool('efficiency',{path},async onExit=>{
    const result=await runOrbitCli(scope,['metrics','efficiency','--spec',await cliPath(scope,path)],onExit);
    return {measurements:sample(result.measurements,50),measurementCount:Array.isArray(result.measurements)?result.measurements.length:0,observedTokenComparisons:result.observedTokenComparisons,note:result.note};
  });
}
export async function localKnowledgeReviewPlan(input:PluginExecutionContext|undefined,runtime:unknown,limit:unknown=10){
  const scope=authorizedToolContext(input,['filesystem.read','process.execute']);
  if(typeof runtime!=='string'||!/^[a-z][a-z0-9-]{0,79}$/.test(runtime)||typeof limit!=='number'||!Number.isSafeInteger(limit)||limit<1||limit>10)throw new Error('Escopo ou limite do plano de revisão inválido.');
  return observedTool('knowledge-review-plan',{runtime,limit},async onExit=>{
    const result=await runOrbitCli(scope,['knowledge','review-plan',...(runtime==='all'?['--all']:['--runtime',runtime]),'--limit',String(limit)],onExit);
    const groups=(result.groups as {id:string;path:string;records:string[];expectedHash:string;observedHash:string|null;status:string}[]).map(group=>({...group,recordCount:group.records.length,records:group.records.slice(0,8)}));
    const records=(result.records as {reference:string;revision:number;digest:string;path:string;groups:string[]}[]).map(record=>({...record,groupCount:record.groups.length,groups:record.groups.slice(0,8)}));
    return {scope:result.scope,summary:result.summary,observations:result.observations,groups,records,groupsTruncated:result.groupsTruncated,recordsTruncated:result.recordsTruncated,limitations:result.limitations};
  });
}
export async function localValidation(input:PluginExecutionContext|undefined,path:unknown,execute:boolean){
  const scope=authorizedToolContext(input,execute?['filesystem.read','filesystem.write','process.execute']:['filesystem.read','process.execute']);
  return observedTool(execute?'validation-run':'validation-plan',{path},async (onExit,onValidation)=>{
    if(Array.isArray(path)&&!isValidationPathSelection(path))throw new Error('Seleção de arquivos de validação inválida.');
    const files=[...new Set(await Promise.all((Array.isArray(path)?path:[path]).map(item=>cliValidationPath(scope,item))))];
    if(files.some(file=>file.includes(',')))throw new Error('Caminho inválido para seleção de validação.');
    if(execute&&!scope.writeScope?.length)throw new Error('Validação executável requer escopo de escrita autorizado.');
    const result=await runOrbitCli(scope,['check','--files',files.join(','),...(execute?['--run']:[])],onExit,execute?300000:30000,execute?onValidation:undefined);
    const checks=sample(result.checks,50).map((check:Record<string,unknown>)=>({id:check.id,cwd:check.cwd,status:check.status,evidence:check.evidence,evidenceHash:check.evidenceHash,elapsedMs:check.elapsedMs}));
    const review=result.semanticReview as {groups:number;reviewRequired:number;avoidedReviews:number;relocationGroups?:number;relocationReviewSites?:number;entries:unknown[];truncated:boolean}|null|undefined;
    const semantic=(result.structural as {semanticAnalysis?:unknown}|null|undefined)?.semanticAnalysis;
    return {ok:result.ok,verificationStatus:result.verificationStatus,checks,checkCount:Array.isArray(result.checks)?result.checks.length:0,...(semantic?{semanticAnalysis:semantic}:{}),...(review?{semanticReview:{groups:review.groups,reviewRequired:review.reviewRequired,avoidedReviews:review.avoidedReviews,relocationGroups:review.relocationGroups??null,relocationReviewSites:review.relocationReviewSites??null,entries:sample(review.entries,8),truncated:review.truncated||review.entries.length>8}}:{})};
  });
}
export async function localTemplatePlan(input:PluginExecutionContext|undefined,kind:unknown,id:unknown,model?:unknown){
  const scope=authorizedToolContext(input,['filesystem.read','process.execute']);
  if(kind!=='product'&&kind!=='plugin'||typeof id!=='string'||!/^[a-z][a-z0-9]*(?:[._-][a-z0-9]+)*$/.test(id)||id.length>80)throw new Error('Identidade de template inválida.');
  if(model!==undefined&&kind!=='plugin')throw new Error('Modelo de domínio exige template de plugin.');
  return observedTool('template-plan',{kind,id,...(model!==undefined?{model}:{})},async onExit=>{
    const modelArgs=model===undefined?[]:['--model',await cliPath(scope,model)];
    const result=await runOrbitCli(scope,['generate',kind,id,'--dry-run',...modelArgs],onExit);
    return {mode:result.mode,destination:result.destination,files:result.files,writePaths:sample(result.writePaths,20),writeCount:Array.isArray(result.writePaths)?result.writePaths.length:0,knowledge:result.knowledge,...(result.model?{model:result.model}:{})};
  });
}
