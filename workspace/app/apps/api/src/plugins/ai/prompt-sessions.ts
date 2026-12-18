import {newOperationalMemorySelection,operationalMemorySelection,retrieveOperationalMemory} from '../../execution/operational-memory';
import {cardChecklistPrompt,cardConversationPrompt,cardExecutionGuidance,cardImagesPrompt,cardSummaryInstruction,cardDelegationGuidance,buildCardPrompt} from '../prompts/card-prompt-material';
import {discoveryConfiguration} from '../../execution/discovery-journal';
import {captureExecutionDiscoveries} from '../../execution/discovery-journal-host';
import {knowledgePolicyFromHost,knowledgePolicyForManifest,prepareProjectKnowledge,semanticSelectionForManifest} from '../../execution/knowledge-host';
import {knowledgeRetrievalMetadata,type KnowledgeRetrievalPolicy} from '../../execution/knowledge-retrieval';
import {contextBridgePolicyFromHost,contextBridgePolicyForManifest,bridgeConfiguration,openContextBridge,type ContextBridgeHostPolicy} from '../../execution/context-bridge-host';
import {compileContext,compilationMetadata,type ContextCompilationDecision,type ContextCompileBlock,type ContextCompilerPolicy} from '../../execution/context-compiler';
import {contextCompilerPolicyFromHost,compilerPolicyForManifest} from '../../execution/context-compiler-host';
import {ContextManifestRepository,ContextSource,StoredContextManifest,compareContextManifest,hashContextValue,hashContextText} from '../../execution/context-manifest';
import {contextTechnicalState} from '../../execution/context-technical-state';
import {executionContextIdentity,manifestForExecution,observedContextSource,relevantPluginSources,currentContext,verifyRunContext,finalRunContext,contextJson} from '../../execution/context-runtime';
import {PluginRegistry} from '../../execution/registries';
import {promptRunMultipleAgents} from '../../execution/prompt-run-mode';
export {promptRunMultipleAgents} from '../../execution/prompt-run-mode';
import {orbitArchitecturePrompt,orbitContextRuntime} from '../../orbit-architecture';
import {relative as relativeContextPath} from 'node:path';
import {captureIsolationRequest,validateIsolationRequest,withIsolatedCheckout,IsolatedCheckoutRequest} from '../../execution/isolated-checkout';
import {withIsolatedExecution} from '../../execution/isolated-execution-policy';
import type {WorkspaceWriteLease} from '../../execution/workspace-coordinator';
import {withWorkspaceWriteLease} from '../../execution/workspace-coordinator';
import {cardRevisionFreshnessSql} from '../../card-versions';
import {CardLayoutsService} from '../../plugins/card-layouts';
import { orbitDevelopmentGuidance } from '../../execution/development-policy';
import { assertOrbitFields, orbitArchitecture } from '../../orbit-architecture';
import { extractPromptQuestion, questionGuidance } from '../../prompt-question';
import {validateProjectChecks} from '../../execution/project-checks';
import {redact,redactContext,redactFileChanges} from '../../execution/security';
import { enforceCodexQuota } from '../../codex-limits';
import { HttpException, Inject, Injectable, OnModuleDestroy, OnModuleInit, Optional } from '@nestjs/common';
import { access, lstat, mkdir, readFile, realpath, stat, readdir } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { constants } from 'node:fs';
import { randomUUID,createHash } from 'node:crypto';
import { basename, dirname, isAbsolute, parse, relative as relativeProjectPath, resolve } from 'node:path';
import { homedir } from 'node:os';
import { PoolClient } from 'pg';
import { CodexAiService, CodexPromptImage } from '../../codex-ai';
import { Db } from '../../db';
import { cardContextsPrompt, linkedCardContexts } from '../../card-contexts';
import { resolvePromptAgentSelection } from '../prompts/agent-selection';
import { FeaturesService } from '../../features';
import { OrbitEvents } from '../../orbit-events';
import { extractPromptSummary } from '../../prompt-result';
import { diagnoseToolFailures, ToolCommandActivity } from '../../tool-diagnostics';
import { ProjectRegistry } from '../../execution/project-registry';

type Payload = Record<string, unknown>;
type Effort = 'low'|'medium'|'high'|'xhigh';
type CardContext = { workspace_id?:string; archived_at:Date|null; list_archived_at:Date|null; card_revision:number; id:string; title:string; description:string; ai_project_id:string|null; ai_model:string|null; ai_effort:Effort|null; ai_execution_mode:'planning'|'bypass'|'question'; ai_default_project_id:string|null; ai_default_model:string|null; ai_default_effort:Effort|null; project_ai_default_model:string|null; project_ai_default_effort:Effort|null; user_ai_default_model:string|null; user_ai_default_effort:Effort|null };
type CommentSettings = {projectId:string;model:string;effort:Effort};
type CommentJob = {comment_id:string;card_id:string;user_id:string;project_id:string;model:string;effort:Effort};
type CommentReply = CommentJob & {authorLabel:string};
const fail=(message:string,status=400):never=>{throw new HttpException({message},status)};
const errorMessage=(error:unknown)=>{
  if(error instanceof HttpException){const response=error.getResponse();if(typeof response==='string')return response;if(response&&typeof response==='object'&&'message'in response)return String((response as {message:unknown}).message);}
  return error instanceof Error?error.message:'O GPT não conseguiu concluir a solicitação.';
};
const uuid=(value:unknown,label:string):string=>{if(typeof value!=='string'||!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(value))fail(`${label} inválido.`);return value as string;};
const selectedModel=(value:unknown):string=>{if(typeof value!=='string'||!/^[A-Za-z0-9][A-Za-z0-9._:/-]{0,159}$/.test(value))fail('Modelo inválido.');return value as string;};
const selectedEffort=(value:unknown):Effort=>{if(value!=='low'&&value!=='medium'&&value!=='high'&&value!=='xhigh')fail('Esforço inválido.');return value as Effort;};
const has=(body:Payload,key:string)=>Object.prototype.hasOwnProperty.call(body,key);
// Heartbeats run every five seconds. Two minutes tolerate temporary process or
// database stalls without leaving genuinely abandoned runs stuck indefinitely.
const staleRunAfter='2 minutes';

@Injectable()
export class PromptSessionsService implements OnModuleInit,OnModuleDestroy {
  private commentQueueWorkers=new Map<string,Promise<void>>();
  private staleRunTimer:ReturnType<typeof setInterval>|null=null;
  private readonly workerId=`${process.env.ORBIT_ENV||'main'}:${process.pid}:${randomUUID()}`;
  constructor(@Inject(Db) private db:Db,@Inject(FeaturesService) private features:FeaturesService,@Inject(CodexAiService) private codex:CodexAiService,@Inject(OrbitEvents) private events:OrbitEvents,@Optional() @Inject(ProjectRegistry) private projectRegistry?:ProjectRegistry,@Optional() @Inject(CardLayoutsService) private layouts?:CardLayoutsService,@Optional() @Inject(PluginRegistry) private pluginRegistry?:PluginRegistry){}
  private traceContextAvailable(){if(!this.projectRegistry||!this.pluginRegistry)fail('O host precisa fornecer os registries de projeto e plugins para capturar o contexto.',409);return true;}
  private async quota(){return enforceCodexQuota(this.db)}
  private async member(boardId:string,userId:string){if(!await this.db.one('SELECT board_id FROM board_members WHERE board_id=$1 AND user_id=$2',[boardId,userId]))fail('Quadro não encontrado.',404);}
  private assertLocalCardAiUnavailable(): never {
    throw new HttpException({code:'forge_card_ai_dispatch_unavailable',message:'A execução de IA de cartões e comentários ainda está indisponível no Workspace.'},503);
  }
  async onModuleInit(){
    if(String(orbitContextRuntime)==='prod')return;
    this.staleRunTimer=setInterval(()=>void this.maintainAiQueues().catch(error=>console.error('Não foi possível atualizar as filas de IA.',error)),5_000);
    this.staleRunTimer.unref();
    if(!this.codex.isAvailable())return;
    await this.db.query("UPDATE card_ai_comment_jobs SET status='queued',started_at=NULL,error=NULL WHERE status='running' AND answer_comment_id IS NULL");
    await this.maintainAiQueues();
  }
  private async maintainAiQueues(){
    if(String(orbitContextRuntime)==='prod')return;
    if(!this.codex.isAvailable())return;
    await this.quota();
    await this.recoverStaleRuns();
    const queued=await this.db.query<{card_id:string}>('SELECT DISTINCT card_id FROM card_ai_comment_jobs WHERE status=$1',['queued']);
    for(const job of queued)void this.drainCommentQueue(job.card_id).catch((error:unknown)=>console.error('Não foi possível retomar a fila de comentários do GPT.',error));
  }
  async onModuleDestroy(){
    if(this.staleRunTimer)clearInterval(this.staleRunTimer);
    if(!this.codex.isAvailable())return;
    await this.db.query("UPDATE card_ai_runs SET status='error',error='A execução foi interrompida porque o servidor foi reiniciado.',finished_at=now() WHERE worker_id=$1 AND status IN ('queued','running')",[this.workerId]).catch(()=>undefined);
  }
  private async recoverStaleRuns(){
    const stale=await this.db.query<{id:string;card_id:string;user_id:string;board_id:string;title:string}>(`WITH expired AS (
      UPDATE card_ai_runs SET status='error',error='A execução foi interrompida porque o processo responsável deixou de responder.',finished_at=now()
      WHERE status IN ('queued','running') AND heartbeat_at < now()-$1::interval
      RETURNING id,card_id,user_id
    )
    SELECT expired.id,expired.card_id,expired.user_id,l.board_id,c.title
    FROM expired JOIN cards c ON c.id=expired.card_id JOIN lists l ON l.id=c.list_id`,[staleRunAfter]);
    for(const run of stale){
      const message='A execução foi interrompida porque o processo responsável deixou de responder.';
      try{await this.features.notify(run.user_id,run.board_id,run.card_id,'prompt_execution','Falha no prompt',message)}catch(error){console.error('Não foi possível notificar sobre uma execução de prompt interrompida.',error)}
      this.events.promptProgress(run.board_id,run.card_id,{runId:run.id,status:'error',message});
    }
  }
  models(){return this.codex.models();}
  async updateGlobal(userId:string,body:Payload){
    const current=await this.db.one<{ai_default_model:string|null;ai_default_effort:Effort|null}>('SELECT ai_default_model,ai_default_effort FROM users WHERE id=$1',[userId]);
    if(!current)fail('Conta não encontrada.',404);
    const existing=current as {ai_default_model:string|null;ai_default_effort:Effort|null};
    const model=!has(body,'ai_default_model')?existing.ai_default_model:body.ai_default_model===null||body.ai_default_model===''?null:selectedModel(body.ai_default_model);
    const effort=!has(body,'ai_default_effort')?existing.ai_default_effort:body.ai_default_effort===null||body.ai_default_effort===''?null:selectedEffort(body.ai_default_effort);
    return this.db.one('UPDATE users SET ai_default_model=$2,ai_default_effort=$3 WHERE id=$1 RETURNING ai_default_model,ai_default_effort',[userId,model,effort]);
  }
  async globalSettings(userId:string){return this.db.one<{ai_default_model:string|null;ai_default_effort:Effort|null}>('SELECT ai_default_model,ai_default_effort FROM users WHERE id=$1',[userId]);}
  async updateProject(userId:string,id:string,body:Payload){
    const projectId=uuid(id,'Projeto');
    const current=await this.db.one<{name:string;local_path:string;ai_default_model:string|null;ai_default_effort:Effort|null;is_internal_orbit:boolean}>('SELECT name,local_path,ai_default_model,ai_default_effort,is_internal_orbit FROM ai_projects WHERE id=$1 AND owner_id=$2',[projectId,userId]);
    if(!current)fail('Projeto não encontrado.',404);
    const existing=current as {name:string;local_path:string;ai_default_model:string|null;ai_default_effort:Effort|null;is_internal_orbit:boolean};
    const systemProject=await this.systemProjectForPath(existing.local_path);
    const rawName=body.name;const name=rawName===undefined?existing.name:typeof rawName==='string'&&rawName.trim()&&rawName.trim().length<=120?rawName.trim():fail('Nome inválido.');
    if(systemProject&&body.local_path!==undefined&&resolve(String(body.local_path))!==resolve(existing.local_path))fail(`${systemProject} é parte fixa do pacote Orbit e não pode ser movido daqui.`,409);
    const localPath=body.local_path===undefined?existing.local_path:await this.localPath(body.local_path);
    if(body.local_path!==undefined&&localPath!==existing.local_path&&await this.db.one('SELECT id FROM ai_projects WHERE owner_id=$1 AND local_path=$2 AND id<>$3',[userId,localPath,projectId]))fail('Esta pasta já está cadastrada como projeto.',409);
    const isRoot=Boolean(await this.features.access?.isRootForAuthorization(userId));
    if(has(body,'is_internal_orbit')&&!isRoot)fail('Somente o usuário root pode classificar um projeto como Orbita interno.',403);
    const isInternalOrbit=has(body,'is_internal_orbit')?body.is_internal_orbit===true:existing.is_internal_orbit;
    const model=!has(body,'ai_default_model')?existing.ai_default_model:body.ai_default_model===null||body.ai_default_model===''?null:selectedModel(body.ai_default_model);
    const effort=!has(body,'ai_default_effort')?existing.ai_default_effort:body.ai_default_effort===null||body.ai_default_effort===''?null:selectedEffort(body.ai_default_effort);
    const updated=await this.db.one<{local_path:string}>('UPDATE ai_projects SET name=$3,local_path=$4,ai_default_model=$5,ai_default_effort=$6,is_internal_orbit=$7,updated_at=now() WHERE id=$1 AND owner_id=$2 RETURNING id,name,local_path,ai_default_model,ai_default_effort,created_at,updated_at,is_internal_orbit',[projectId,userId,name,localPath,model,effort,isInternalOrbit]);
    return updated?this.exposeProjectPath(updated):updated;
  }
  private async systemProjectForPath(localPath:string):Promise<'Core'|'Forge'|'Workspace'|null>{
    const configuredRoot=resolve(process.env.ORBIT_ROOT_DIR||resolve(process.cwd(),'../../../..'));
    const root=await realpath(configuredRoot).catch(()=>configuredRoot);
    const path=await realpath(localPath).catch(()=>resolve(localPath));
    const protectedPaths:[string,'Core'|'Forge'|'Workspace'][]=[
      [resolve(root,'packages/orbit-core'),'Core'],
      [resolve(root,'packages/orbit-core/scaffold'),'Core'],
      [resolve(root,'forge'),'Forge'],
      [resolve(root,'forge/app'),'Forge'],
      [resolve(root,'workspace'),'Workspace'],
      [resolve(root,'workspace/app'),'Workspace'],
    ];
    return protectedPaths.find(([candidate])=>candidate===path)?.[1]??null;
  }
  private async activeProjectPath(localPath:string):Promise<boolean>{
    if(await this.systemProjectForPath(localPath))return true;
    try{
      const configuredRoot=resolve(process.env.ORBIT_ROOT_DIR||resolve(process.cwd(),'../../../..'));
      const root=await realpath(configuredRoot),productsRoot=resolve(root,'products'),path=await realpath(localPath);
      const productPath=relativeProjectPath(productsRoot,path).split(/[\\/]/);
      if(productPath.length!==2||productPath[1]!=='app'||!/^([a-z][a-z0-9]*(?:-[a-z0-9]+)*)$/.test(productPath[0]))return false;
      const productRoot=resolve(productsRoot,productPath[0]),appRoot=resolve(productRoot,'app'),profilePath=resolve(productRoot,'product.profile.json');
      const [productInfo,appInfo,profileInfo]=await Promise.all([lstat(productRoot),lstat(appRoot),lstat(profilePath)]);
      if(productInfo.isSymbolicLink()||!productInfo.isDirectory()||appInfo.isSymbolicLink()||!appInfo.isDirectory()||profileInfo.isSymbolicLink()||!profileInfo.isFile()||profileInfo.size>100_000)return false;
      const profile=JSON.parse(await readFile(profilePath,'utf8')) as {id?:string;app?:string};
      if(profile.id!==productPath[0]||profile.app!==`products/${productPath[0]}/app`)return false;
      const instanceFiles=[
        resolve(appRoot,'package.json'),resolve(appRoot,'.orbit/orbit.yaml'),
        resolve(appRoot,'apps/api/package.json'),resolve(appRoot,'apps/api/src/main.ts'),
        resolve(appRoot,'apps/web/package.json'),resolve(appRoot,'apps/web/app/page.tsx'),
      ];
      const instanceInfo=await Promise.all(instanceFiles.map(file=>lstat(file)));
      if(instanceInfo.some(info=>info.isSymbolicLink()||!info.isFile()))return false;
      const [rootPackage,apiPackage,webPackage]=await Promise.all(instanceFiles.filter(file=>file.endsWith('package.json')).map(file=>readFile(file,'utf8').then(JSON.parse))) as Array<{workspaces?:string[];scripts?:Record<string,unknown>;dependencies?:Record<string,unknown>;devDependencies?:Record<string,unknown>}>;
      return rootPackage.workspaces?.some(workspace=>workspace==='apps/*'||workspace==='apps/api'||workspace==='apps/web')===true
        &&Boolean(apiPackage.scripts?.build||apiPackage.scripts?.start||apiPackage.scripts?.dev)
        &&Boolean(webPackage.dependencies?.next||webPackage.devDependencies?.next);
    }catch{return false;}
  }
  private exposeProjectPath<T extends {local_path:string}>(project:T):T{return {...project};}
  async projects(userId:string){
    const root=Boolean(await this.features.access?.isRootForAuthorization(userId));const shared=await this.features.access?.sharedResources(userId,'projects')||[];
    const projects=await this.db.query<{local_path:string}>('SELECT id,name,local_path,ai_default_model,ai_default_effort,created_at,updated_at,is_internal_orbit FROM ai_projects WHERE (owner_id=$1 OR id=ANY($2::uuid[]) OR $3) ORDER BY is_internal_orbit DESC,name',[userId,shared,root]);
    const available=await Promise.all(projects.map(async project=>{
      try{if(!(await stat(project.local_path)).isDirectory()||!await this.activeProjectPath(project.local_path))return null;}catch{return null;}
      return {...this.exposeProjectPath(project),system_project:await this.systemProjectForPath(project.local_path)};
    }));
    return available.filter((project):project is NonNullable<typeof project>=>project!==null);
  }
  async executionProjects(userId:string){return this.projects(userId);}
  private async descriptionImages(cardId:string):Promise<CodexPromptImage[]>{
    const rows=await this.db.query<{name:string;mime_type:string;data:Buffer}>("SELECT name,mime_type,data FROM attachments WHERE card_id=$1 AND kind='file' AND mime_type IN ('image/png','image/jpeg','image/webp','image/gif','image/avif') AND data IS NOT NULL ORDER BY position,id LIMIT 10",[cardId]);
    return rows.map(row=>({name:row.name,mimeType:row.mime_type,data:row.data}));
  }
  async projectDirectories(input?:string){
    const directory=resolve(typeof input==='string'&&input.trim()?input:homedir());
    const entries=await readdir(directory,{withFileTypes:true}).catch(error=>{const code=(error as NodeJS.ErrnoException).code;if(code==='EACCES'||code==='EPERM')fail('A Orbita não tem permissão para listar esta pasta.',403);if(code==='ENOTDIR')fail('O caminho informado não é uma pasta.');if(code==='ENOENT')fail('Esta pasta não existe.',404);return fail('Não foi possível listar esta pasta.',400);});
    const folders=entries.filter(entry=>entry.isDirectory()).map(entry=>({name:entry.name,path:resolve(directory,entry.name)})).sort((a,b)=>a.name.localeCompare(b.name));
    const parentDirectory=dirname(directory)===directory?null:dirname(directory);
    return {path:directory,parent:parentDirectory,name:basename(directory)||directory,folders};
  }
  async createProjectDirectory(input:Payload){
    const parent=resolve(typeof input.path==='string'&&input.path.trim()?input.path:homedir());
    const name=typeof input.name==='string'?input.name.trim():'';
    if(!name||name==='.'||name==='..'||name.includes('/')||name.includes('\\')||name.length>120)fail('Informe um nome de pasta válido.');
    try { await stat(parent); } catch(error) { if((error as NodeJS.ErrnoException).code==='ENOENT')fail('A pasta atual não existe.',404); throw error; }
    const target=resolve(parent,name);
    try { await mkdir(target); } catch(error){const code=(error as NodeJS.ErrnoException).code;if(code==='EEXIST')fail('Já existe uma pasta com esse nome.',409);if(code==='EACCES'||code==='EPERM')fail('A Orbita não tem permissão para criar essa pasta.');fail('Não foi possível criar a pasta.');}
    return {path:target};
  }
  private async localPath(value:unknown,createIfMissing=false):Promise<string>{
    if(typeof value!=='string'||!value.trim()||value.length>2000||!isAbsolute(value))fail('Informe uma pasta local absoluta.');
    const requested=resolve(value as string);
    if(requested===parse(requested).root)fail('Não é permitido usar a raiz do sistema como projeto.');
    const supplied=requested;
    if(supplied===parse(supplied).root)fail('Não é permitido usar a raiz do sistema como projeto.');
    if(createIfMissing){
      try { await mkdir(supplied,{recursive:true}); }
      catch(error){const code=(error as NodeJS.ErrnoException).code;if(code==='EACCES'||code==='EPERM')fail('A Orbita não tem permissão para criar essa pasta.');if(code==='ENOTDIR'||code==='EEXIST')fail('O caminho informado contém um item que não é pasta.');fail('Não foi possível criar a pasta neste caminho.');}
    }
    let canonical='';
    try {
      canonical=await realpath(supplied);
      const info=await stat(canonical);
      if(!info.isDirectory())fail('O caminho informado não é uma pasta.');
      await access(canonical,constants.R_OK|constants.W_OK|constants.X_OK);
    } catch(error){
      if(error instanceof HttpException)throw error;
      const code=(error as NodeJS.ErrnoException).code;
      if(code==='ENOENT'&&!createIfMissing){
        throw new HttpException({code:'PROJECT_DIRECTORY_MISSING',message:`A pasta “${supplied}” não existe. Deseja criá-la?`},409);
      }
      if(code==='EACCES'||code==='EPERM')fail('A Orbita não tem permissão para acessar ou gravar nessa pasta.');
      if(code==='ENOTDIR')fail('O caminho informado contém um item que não é pasta.');
      fail('A pasta local não existe ou não está acessível.');
    }
    if(canonical===parse(canonical).root)fail('Não é permitido usar a raiz do sistema como projeto.');
    return canonical;
  }
  private async generatedProductPath(id:string,name:string){
    if(!/^[a-z][a-z0-9]*(?:-[a-z0-9]+)*$/.test(id))fail('Identificador do produto inválido.');
    const root=resolve(process.env.ORBIT_ROOT_DIR||resolve(process.cwd(),'../../../..'));
    const productsRoot=resolve(root,'products'),productRoot=resolve(productsRoot,id),profilePath=resolve(productRoot,'product.profile.json');
    if(!productRoot.startsWith(`${productsRoot}/`))fail('Destino do produto inválido.',400);
    try{
      const [productsDirectory,directory,profileFile]=await Promise.all([lstat(productsRoot),lstat(productRoot),lstat(profilePath)]);
      if(productsDirectory.isSymbolicLink()||!productsDirectory.isDirectory()||directory.isSymbolicLink()||!directory.isDirectory()||profileFile.isSymbolicLink()||!profileFile.isFile()||profileFile.size>100_000)fail('O produto não corresponde a um scaffold local válido.',409);
      const profile=JSON.parse(await readFile(profilePath,'utf8')) as {id?:string;name?:string;app?:string;basedOn?:string;coreValidationEnvironment?:string};
      if(profile.id!==id||profile.name!==name||profile.app!==`products/${id}/app`||profile.basedOn!=='core'||profile.coreValidationEnvironment!=='core')fail('O produto precisa ter sido criado a partir do scaffold limpo do Core.',409);
      const app=profile.app;
      if(typeof app!=='string')fail('O manifesto não informa a pasta de aplicação do produto.',409);
      const appPath=resolve(root,app as string),appDirectory=await lstat(appPath);
      if(appDirectory.isSymbolicLink()||!appDirectory.isDirectory())fail('A pasta de aplicação do produto não é uma pasta física válida.',409);
      return await this.localPath(appPath);
    }catch(error){
      if(error instanceof HttpException)throw error;
      if((error as NodeJS.ErrnoException).code==='ENOENT')fail('O scaffold Core deste produto não existe em products/. Crie-o pelo fluxo de provisionamento.',409);
      fail('Não foi possível validar o scaffold do produto.',409);
    }
  }
  async createProject(userId:string,body:Payload){
    const productId=body.product_id;
    if(typeof productId!=='string'||Object.keys(body).some(key=>!['product_id','name'].includes(key)))fail('Todo projeto novo precisa ser criado a partir de um produto Core em products/.');
    const projectProductId=productId as string,rawName=body.name;
    if(typeof rawName!=='string'||!rawName.trim()||rawName.trim().length>120)fail('Nome inválido.');
    const name=(rawName as string).trim(),localPath=await this.generatedProductPath(projectProductId,name);
    const isInternalOrbit=false;
    const project=await this.db.one<{id:string;name:string;local_path:string;ai_default_model:string|null;ai_default_effort:Effort|null;created_at:Date;updated_at:Date;is_internal_orbit:boolean}>('INSERT INTO ai_projects(owner_id,name,local_path,is_internal_orbit) VALUES($1,$2,$3,$4) ON CONFLICT(owner_id,local_path) DO NOTHING RETURNING id,name,local_path,ai_default_model,ai_default_effort,created_at,updated_at,is_internal_orbit',[userId,name,localPath,isInternalOrbit]);
    if(!project){
      const existing=await this.db.one<{id:string;name:string;local_path:string;ai_default_model:string|null;ai_default_effort:Effort|null;created_at:Date;updated_at:Date;is_internal_orbit:boolean}>('SELECT id,name,local_path,ai_default_model,ai_default_effort,created_at,updated_at,is_internal_orbit FROM ai_projects WHERE owner_id=$1 AND local_path=$2',[userId,localPath]);
      if(existing&&existing.name===name)return this.exposeProjectPath(existing);
      throw new HttpException({message:'Esta pasta já está cadastrada como projeto.'},409);
    }
    return this.exposeProjectPath(project);
  }
  async deleteProject(userId:string,id:string){
    const projectId=uuid(id,'Projeto');
    const current=await this.db.one<{local_path:string}>('SELECT local_path FROM ai_projects WHERE id=$1 AND owner_id=$2',[projectId,userId]);
    if(!current)fail('Projeto não encontrado.',404);
    const systemProject=await this.systemProjectForPath((current as {local_path:string}).local_path);
    if(systemProject)fail(`${systemProject} é parte fixa do pacote Orbit e não pode ser removido.`,409);
    const project=await this.db.one('DELETE FROM ai_projects WHERE id=$1 AND owner_id=$2 RETURNING id',[projectId,userId]);
    if(!project)fail('Projeto não encontrado.',404);
    return {ok:true};
  }
  async updateBoard(boardId:string,userId:string,body:Payload){
    await this.features.member(boardId,userId);const member=await this.db.one<{role:string}>('SELECT role FROM board_members WHERE board_id=$1 AND user_id=$2',[boardId,userId]);if(!member||member.role!=='owner')fail('Apenas o proprietário pode configurar a IA do quadro.',403);
    const board=await this.db.one<{ai_default_project_id:string|null;ai_default_model:string|null;ai_default_effort:Effort|null}>('SELECT ai_default_project_id,ai_default_model,ai_default_effort FROM boards WHERE id=$1',[boardId]);
    if(!board)fail('Quadro não encontrado.',404);const current=board as {ai_default_project_id:string|null;ai_default_model:string|null;ai_default_effort:Effort|null};
    const rawProject=body.ai_default_project_id;
    const projectId=rawProject===undefined?current.ai_default_project_id:rawProject===null||rawProject===''?null:uuid(rawProject,'Projeto');
    if(projectId&&!await this.db.one('SELECT id FROM ai_projects WHERE id=$1 AND owner_id=$2',[projectId,userId]))fail('Projeto não encontrado.',404);
    const model=!has(body,'ai_default_model')?current.ai_default_model:body.ai_default_model===null||body.ai_default_model===''?null:selectedModel(body.ai_default_model);
    const effort=!has(body,'ai_default_effort')?current.ai_default_effort:body.ai_default_effort===null||body.ai_default_effort===''?null:selectedEffort(body.ai_default_effort);
    const client=await this.db.pool.connect();
    try{
      await client.query('BEGIN');
      const updated=(await client.query('UPDATE boards SET ai_default_project_id=$2,ai_default_model=$3,ai_default_effort=$4 WHERE id=$1 RETURNING ai_default_project_id,ai_default_model,ai_default_effort',[boardId,projectId,model,effort])).rows[0];
      await client.query(`DELETE FROM card_labels cl USING cards c,lists l,labels label
        WHERE cl.card_id=c.id AND c.list_id=l.id AND cl.label_id=label.id AND l.board_id=$1 AND c.ai_project_id IS NULL
          AND EXISTS(SELECT 1 FROM ai_projects project WHERE project.owner_id=$2 AND project.name=label.name)`,[boardId,userId]);
      if(projectId){
        const project=(await client.query<{name:string}>('SELECT name FROM ai_projects WHERE id=$1',[projectId])).rows[0];
        const existing=(await client.query<{id:string}>('SELECT id FROM labels WHERE board_id=$1 AND name=$2 LIMIT 1',[boardId,project.name])).rows[0];
        const labelId=existing?.id||(await client.query<{id:string}>('INSERT INTO labels(board_id,name,color) VALUES($1,$2,$3) RETURNING id',[boardId,project.name,'green_dark'])).rows[0].id;
        await client.query('INSERT INTO card_labels(card_id,label_id) SELECT c.id,$2 FROM cards c JOIN lists l ON l.id=c.list_id WHERE l.board_id=$1 AND c.ai_project_id IS NULL AND c.archived_at IS NULL ON CONFLICT DO NOTHING',[boardId,labelId]);
      }
      await client.query('COMMIT');
      return updated;
    }catch(error){await client.query('ROLLBACK');throw error}finally{client.release()}
  }
  private async card(cardId:string,userId:string):Promise<{boardId:string;card:CardContext}>{
    const boardId=await this.features.cardBoard(cardId,userId);
    const card=await this.db.one<CardContext>('SELECT c.id,b.workspace_id,c.archived_at,l.archived_at AS list_archived_at,c.card_revision,c.title,c.description,c.ai_project_id,c.ai_model,c.ai_effort,c.ai_execution_mode,b.ai_default_project_id,b.ai_default_model,b.ai_default_effort,p.ai_default_model AS project_ai_default_model,p.ai_default_effort AS project_ai_default_effort,u.ai_default_model AS user_ai_default_model,u.ai_default_effort AS user_ai_default_effort FROM cards c JOIN lists l ON l.id=c.list_id JOIN boards b ON b.id=l.board_id JOIN users u ON u.id=$2 LEFT JOIN ai_projects p ON p.id=COALESCE(c.ai_project_id,b.ai_default_project_id) WHERE c.id=$1',[cardId,userId]);
    if(!card)fail('Cartão não encontrado.',404);return {boardId,card:card as CardContext};
  }
  private assertCardActive(card:CardContext){if(card.archived_at||card.list_archived_at)fail('Cartões arquivados não podem iniciar ou continuar execuções de IA. Reative e reconcilie a demanda antes de executar.',409)}
  async settingsForCard(cardId:string,userId:string){const {card}=await this.card(cardId,userId);return {projectId:card.ai_project_id||card.ai_default_project_id||null,model:card.ai_model||card.ai_default_model||card.project_ai_default_model||card.user_ai_default_model||null,effort:card.ai_effort||card.ai_default_effort||card.project_ai_default_effort||card.user_ai_default_effort||null};}
  async skillInstructions(projectId:string,userId:string,cardId?:string){
    if(!this.projectRegistry||!projectId)return '';
    const configured=cardId?await this.db.one<{skills:string[];agent:string|null}>('SELECT skills,agent FROM card_execution_configs WHERE card_id=$1',[cardId]):null;
    const resolved=await this.projectRegistry.skillPrompt(projectId,userId,Array.isArray(configured?.skills)?configured.skills:[],configured?.agent);
    return resolved.text?`\n\nINSTRUÇÕES DE SKILLS DO PROJETO (aplique as instruções pertinentes a esta solicitação):\n${resolved.text}`:'';
  }
  async skillInstructionsForCard(cardId:string,userId:string){
    const settings=await this.settingsForCard(cardId,userId);
    return settings.projectId?this.skillInstructions(settings.projectId,userId,cardId):'';
  }
  async commentSettings(cardId:string,userId:string):Promise<CommentSettings>{
    if(String(orbitContextRuntime)==='prod')this.assertLocalCardAiUnavailable();
    const settings=await this.settingsForCard(cardId,userId);
    if(!settings.projectId)fail('Selecione o projeto do cartão ou configure o projeto padrão do quadro antes de comentar.',409);
    if(!settings.model)fail('Selecione o modelo do cartão ou configure o modelo padrão do quadro antes de comentar.',409);
    if(!settings.effort)fail('Selecione o esforço no cartão, quadro, projeto ou configuração global antes de comentar.',409);
    return {projectId:settings.projectId as string,model:settings.model as string,effort:settings.effort as Effort};
  }
  async enqueueComment(commentId:string,cardId:string,userId:string,settings:CommentSettings,client?:PoolClient){
    if(String(orbitContextRuntime)==='prod')this.assertLocalCardAiUnavailable();
    this.assertCardActive((await this.card(cardId,userId)).card);
    await this.layouts?.assertExecutionAllowed(cardId,userId);
    const sql='INSERT INTO card_ai_comment_jobs(comment_id,card_id,user_id,project_id,model,effort) VALUES($1,$2,$3,$4,$5,$6)';
    if(client)await client.query(sql,[commentId,cardId,userId,settings.projectId,settings.model,settings.effort]);
    else await this.db.query(sql,[commentId,cardId,userId,settings.projectId,settings.model,settings.effort]);
  }
  async executeSavedComment(commentId:string,userId:string){
    const comment=await this.db.one<{card_id:string;author_id:string;author_label:string|null;job_status:string|null}>(`SELECT c.card_id,c.author_id,c.author_label,j.status AS job_status
      FROM comments c LEFT JOIN card_ai_comment_jobs j ON j.comment_id=c.id WHERE c.id=$1`,[commentId]);
    if(!comment){fail('Comentário não encontrado.',404);return {queued:false};}
    if(comment.author_id!==userId)fail('Você só pode executar seus comentários.',403);
    if(comment.author_label)fail('Comentários do GPT não podem ser executados.',409);
    if(comment.job_status)fail('Este comentário já foi executado ou está na fila.',409);
    const settings=await this.commentSettings(comment.card_id,userId);
    await this.enqueueComment(commentId,comment.card_id,userId,settings);
    await this.startCommentQueue(comment.card_id,userId);
    return {queued:true};
  }
  async startCommentQueue(cardId:string,userId:string){
    if(String(orbitContextRuntime)==='prod')this.assertLocalCardAiUnavailable();
    const {boardId}=await this.card(cardId,userId);
    this.events.commentChanged(boardId,cardId);
    void this.drainCommentQueue(cardId).catch((error:unknown)=>console.error('Não foi possível processar a fila de comentários do GPT.',error));
  }
  private async drainCommentQueue(cardId:string):Promise<void>{
    const current=this.commentQueueWorkers.get(cardId);
    if(current)return current.then(()=>this.drainCommentQueue(cardId));
    const worker=this.runCommentQueue(cardId).finally(()=>this.commentQueueWorkers.delete(cardId));
    this.commentQueueWorkers.set(cardId,worker);
    return worker;
  }
  private async queuePaused(userId:string){
    if(!this.codex.isAvailable())return true;
    await this.quota();
    const row=await this.db.one<{paused:boolean}>("SELECT COALESCE(preferences->>'codexQueuePaused','false')='true' AS paused FROM users WHERE id=$1",[userId]);
    return row?.paused||false;
  }
  private async runCommentQueue(cardId:string){
    if(String(orbitContextRuntime)==='prod')return;
    const lock=this.db.pool.connect();
    const client=await lock;const lockName=`orbit-comment-queue:${cardId}`;let locked=false;
    try{
      await client.query('SELECT pg_advisory_lock(hashtext($1)::bigint)',[lockName]);locked=true;
      while(true){
        if(!this.codex.isAvailable())break;
        const active=await this.db.one<{active:boolean}>('SELECT EXISTS(SELECT 1 FROM card_runs WHERE card_id=$1 AND status IN (\'queued\',\'running\')) OR EXISTS(SELECT 1 FROM card_ai_runs WHERE card_id=$1 AND status=\'running\') AS active',[cardId]);
        if(active?.active){await new Promise(resolveDelay=>setTimeout(resolveDelay,750));continue;}
        await this.quota();
        const job=await this.db.one<CommentJob>(`WITH next_job AS (
          SELECT comment_id FROM card_ai_comment_jobs WHERE card_id=$1 AND status='queued' AND NOT EXISTS (SELECT 1 FROM users WHERE id=card_ai_comment_jobs.user_id AND preferences->>'codexQueuePaused'='true')
          ORDER BY created_at,comment_id FOR UPDATE SKIP LOCKED LIMIT 1
        ) UPDATE card_ai_comment_jobs jobs SET status='running',started_at=now(),error=NULL
          FROM next_job WHERE jobs.comment_id=next_job.comment_id RETURNING jobs.comment_id,jobs.card_id,jobs.user_id,jobs.project_id,jobs.model,jobs.effort`,[cardId]);
        if(!job){
          const pending=await this.db.one("SELECT 1 FROM card_ai_comment_jobs WHERE card_id=$1 AND status='queued' LIMIT 1",[cardId]);
          if(!pending)break;
          await new Promise(resolveDelay=>setTimeout(resolveDelay,750));continue;
        }
        try{
          this.events.commentChanged((await this.card(cardId,job.user_id)).boardId,cardId);
          const comment=await this.db.one<{body:string}>('SELECT body FROM comments WHERE id=$1',[job.comment_id]);
          if(!comment)throw new Error('O comentário que iniciou esta resposta não existe mais.');
          const replyLabel=this.replyAuthorLabel(job.model,job.effort);
          await this.execute(job.card_id,job.user_id,{instruction:comment.body},{...job,authorLabel:replyLabel});
          while(true){
            const state=await this.db.one<{status:string}>('SELECT status FROM card_ai_comment_jobs WHERE comment_id=$1',[job.comment_id]);
            if(!state||state.status==='success'||state.status==='error')break;
            await new Promise(resolveDelay=>setTimeout(resolveDelay,750));
          }
        }catch(error){
          const message=errorMessage(error);
          const active=await this.db.one<{active:boolean}>('SELECT EXISTS(SELECT 1 FROM card_runs WHERE card_id=$1 AND status IN (\'queued\',\'running\')) OR EXISTS(SELECT 1 FROM card_ai_runs WHERE card_id=$1 AND status=\'running\') AS active',[cardId]);
          if(active?.active){
            await this.db.query("UPDATE card_ai_comment_jobs SET status='queued',started_at=NULL,error=NULL WHERE comment_id=$1 AND status<>'success'",[job.comment_id]);
            await new Promise(resolveDelay=>setTimeout(resolveDelay,750));
            continue;
          }
          await this.db.query("UPDATE card_ai_comment_jobs SET status='error',error=$2,finished_at=now() WHERE comment_id=$1 AND status<>'success'",[job.comment_id,message]);
          const {boardId}=await this.card(cardId,job.user_id).catch(()=>({boardId:''}));
          if(boardId)this.events.commentChanged(boardId,cardId);
        }
      }
    }finally{
      if(locked)await client.query('SELECT pg_advisory_unlock(hashtext($1)::bigint)',[lockName]);
      client.release();
    }
  }
  private replyAuthorLabel(model:string,effort:Effort){
    const version=/^gpt-([0-9]+(?:\.[0-9]+)?)-/.exec(model)?.[1]||'GPT';
    const name=model.split(/[-_:/.]/).filter(Boolean).at(-1)?.replace(/^[a-z]/,letter=>letter.toUpperCase())||model;
    const efforts:Record<Effort,string>={low:'Baixo',medium:'Médio',high:'Alto',xhigh:'Muito alto'};
    return `[GPT] [${name}] [v${version}] [${efforts[effort]}]`;
  }
  async updateCard(cardId:string,userId:string,body:Payload){
    const context=await this.card(cardId,userId);const card=context.card;this.assertCardActive(card);
    const rawProject=body.ai_project_id;const projectId=rawProject===undefined?card.ai_project_id:rawProject===null||rawProject===''?null:uuid(rawProject,'Projeto');
    if(projectId&&!await this.db.one('SELECT id FROM ai_projects WHERE id=$1 AND owner_id=$2',[projectId,userId]))fail('Projeto não encontrado.',404);
    const rawModel=body.ai_model;const model=rawModel===undefined?card.ai_model:rawModel===null||rawModel===''?null:selectedModel(rawModel);
    const rawEffort=body.ai_effort;const effort=rawEffort===undefined?card.ai_effort:rawEffort===null||rawEffort===''?null:selectedEffort(rawEffort);
    const rawExecutionMode=body.ai_execution_mode;const executionMode=rawExecutionMode===undefined?card.ai_execution_mode:rawExecutionMode==='planning'||rawExecutionMode==='bypass'||rawExecutionMode==='question'?rawExecutionMode:fail('Modo de execução da IA inválido.');
    const client=await this.db.pool.connect();let updated;
    try{
      await client.query('BEGIN');
      updated=(await client.query('UPDATE cards SET ai_project_id=$2,ai_model=$3,ai_effort=$4,ai_execution_mode=$5,updated_at=now() WHERE id=$1 RETURNING ai_project_id,ai_model,ai_effort,ai_execution_mode',[cardId,projectId,model,effort,executionMode])).rows[0];
      await client.query(`DELETE FROM card_labels cl USING labels label
        WHERE cl.card_id=$1 AND cl.label_id=label.id
          AND EXISTS(SELECT 1 FROM ai_projects project WHERE project.owner_id=$2 AND project.name=label.name)`,[cardId,userId]);
      const effectiveProjectId=projectId||card.ai_default_project_id;
      if(effectiveProjectId){
        const project=(await client.query<{name:string}>('SELECT name FROM ai_projects WHERE id=$1',[effectiveProjectId])).rows[0];
        const existing=(await client.query<{id:string}>('SELECT id FROM labels WHERE board_id=$1 AND name=$2 LIMIT 1',[context.boardId,project.name])).rows[0];
        const labelId=existing?.id||(await client.query<{id:string}>('INSERT INTO labels(board_id,name,color) VALUES($1,$2,$3) RETURNING id',[context.boardId,project.name,'green_dark'])).rows[0].id;
        await client.query('INSERT INTO card_labels(card_id,label_id) VALUES($1,$2) ON CONFLICT DO NOTHING',[cardId,labelId]);
      }
      await client.query('COMMIT');
    }catch(error){await client.query('ROLLBACK');throw error}finally{client.release()}
    await this.features.record(userId,context.boardId,cardId,'prompt_session','configurou a sessão de prompt');return updated;
  }
  async runs(cardId:string,userId:string){await this.card(cardId,userId);return this.db.query(`SELECT r.id,r.project_id,r.model,r.effort,r.source,r.multiple_agents,r.summary,r.file_changes,r.activities,r.status,r.prompt,r.output,r.error,r.codex_session_id,COALESCE(r.started_at,r.created_at) AS started_at,r.finished_at,r.write_coordination,r.card_revision,r.finished_card_revision,c.card_revision AS current_card_revision,${cardRevisionFreshnessSql('r','c')} AS freshness FROM card_ai_runs r JOIN cards c ON c.id=r.card_id WHERE r.card_id=$1 ORDER BY r.created_at DESC LIMIT 20`,[cardId]);}
  async toolDiagnostics(userId:string){
    const [latest,failures]=await Promise.all([
      this.db.one<{status:string;error:string|null;activities:ToolCommandActivity[]|null}>('SELECT status,error,activities FROM card_ai_runs WHERE user_id=$1 ORDER BY created_at DESC,id DESC LIMIT 1',[userId]),
      this.db.query<{id:string;card_id:string;board_id:string;card_title:string;board_title:string;status:string;error:string|null;activities:ToolCommandActivity[]|null;created_at:string}>(`SELECT r.id,r.card_id,l.board_id,c.title AS card_title,b.title AS board_title,r.status,r.error,r.activities,r.created_at
        FROM card_ai_runs r JOIN cards c ON c.id=r.card_id JOIN lists l ON l.id=c.list_id JOIN boards b ON b.id=l.board_id
        WHERE r.user_id=$1 AND r.status='error' ORDER BY r.created_at DESC,r.id DESC`,[userId]),
    ]);
    const issues=failures.flatMap(run=>diagnoseToolFailures(run).map(problem=>({run_id:run.id,card_id:run.card_id,board_id:run.board_id,card_title:run.card_title,board_title:run.board_title,created_at:run.created_at,...problem})));
    const status=latest&&['queued','running'].includes(latest.status)?'running':latest&&diagnoseToolFailures(latest).length?'error':'success';
    return {status,issues};
  }
  async cancelRun(cardId:string,runId:string,userId:string){
    const context=await this.card(cardId,userId);const id=uuid(runId,'Execução');
    const cancelled=await this.db.one<{id:string}>("UPDATE card_ai_runs SET status='cancelled',error='Cancelado pelo usuário.',finished_at=now() WHERE id=$1 AND card_id=$2 AND status IN ('queued','waiting_answer') RETURNING id",[id,cardId]);
    if(!cancelled){const run=await this.db.one('SELECT status FROM card_ai_runs WHERE id=$1 AND card_id=$2',[id,cardId]);if(!run)fail('Execução não encontrada.',404);fail('Somente execuções ainda na fila podem ser canceladas.',409);}
    this.events.promptProgress(context.boardId,cardId,{runId:id,status:'cancelled',message:'Execução cancelada.'});
    return {ok:true,status:'cancelled' as const};
  }
  async answerRun(cardId:string,runId:string,userId:string,body:Payload){
    if(String(orbitContextRuntime)==='prod')this.assertLocalCardAiUnavailable();
    await this.card(cardId,userId);
    assertOrbitFields(body,orbitArchitecture.promptRunAnswer);
    const id=uuid(runId,'Execução');
    if(typeof body.answer!=='string'||!body.answer.trim()||body.answer.trim().length>4000)return fail('Informe uma resposta de até 4000 caracteres.');
    const run=await this.db.one<{id:string;user_id:string;project_id:string;model:string;effort:Effort;codex_session_id:string|null;output:string;multiple_agents:boolean;checkout_request?:IsolatedCheckoutRequest|null}>("SELECT id,user_id,project_id,model,effort,codex_session_id,output,multiple_agents,checkout_request FROM card_ai_runs WHERE id=$1 AND card_id=$2 AND status='waiting_answer'",[id,cardId]);
    if(!run)return fail('A execução não está aguardando resposta.',409);
    if(run.user_id!==userId)fail('Somente o autor da execução pode responder.',403);
    return this.execute(cardId,userId,{instruction:body.answer.trim()},undefined,run);
  }
  async waitingAnswers(userId:string){
    return this.db.query(`SELECT r.id,r.card_id,l.board_id,c.title AS card_title,r.output,r.created_at
      FROM card_ai_runs r JOIN cards c ON c.id=r.card_id JOIN lists l ON l.id=c.list_id
      JOIN board_members bm ON bm.board_id=l.board_id AND bm.user_id=$1
      WHERE r.user_id=$1 AND r.status='waiting_answer' ORDER BY r.created_at,r.id`,[userId]);
  }
  async execute(cardId:string,userId:string,body:Payload={},commentReply?:CommentReply,resume?:{id:string;project_id:string;model:string;effort:Effort;codex_session_id:string|null;output:string;multiple_agents?:boolean;checkout_request?:IsolatedCheckoutRequest|null}){
    if(String(orbitContextRuntime)==='prod')this.assertLocalCardAiUnavailable();
    assertOrbitFields(body,orbitArchitecture.promptRunExecute);
    if(body.multiple_agents!==undefined&&typeof body.multiple_agents!=='boolean')fail('A opção de múltiplos agentes precisa ser booleana.');
    const multipleAgents=promptRunMultipleAgents(body,commentReply,resume);
    const context=await this.card(cardId,userId);const card=context.card;
    const requestKey=body.request_key;
    if(requestKey!==undefined&&(typeof requestKey!=='string'||!requestKey||requestKey.length>150))fail('Chave de execução inválida.');
    if(requestKey&&!resume){const previous=await this.db.one('SELECT id,project_id,model,effort,status FROM card_ai_runs WHERE card_id=$1 AND request_key=$2',[cardId,requestKey]);if(previous)return previous;}
    if(!this.codex.isAvailable())fail('O plugin de IA está desativado.',409);
    await this.layouts?.assertExecutionAllowed(cardId,userId);
    const selection=resolvePromptAgentSelection([
      {source:'resume',model:resume?.model,effort:resume?.effort,projectId:resume?.project_id},
      {source:'comment',model:commentReply?.model,effort:commentReply?.effort,projectId:commentReply?.project_id},
      {source:'card',model:card.ai_model,effort:card.ai_effort,projectId:card.ai_project_id},
      {source:'card_default',model:card.ai_default_model,effort:card.ai_default_effort,projectId:card.ai_default_project_id},
      {source:'project_default',model:card.project_ai_default_model,effort:card.project_ai_default_effort},
      {source:'user_default',model:card.user_ai_default_model,effort:card.user_ai_default_effort},
    ]);
    const model=selection.model;const effort=selection.effort;const projectId=selection.projectId;
    if(!model)fail('Escolha um modelo no cartão, quadro, projeto ou configuração global.',409);if(!effort)fail('Escolha um esforço no cartão, quadro, projeto ou configuração global.',409);if(!projectId)fail('Selecione um projeto no cartão ou configure o padrão do quadro.',409);
    const project=await this.db.one<{id:string;name:string;local_path:string;is_internal_orbit:boolean}>('SELECT id,name,local_path,is_internal_orbit FROM ai_projects WHERE id=$1 AND owner_id=$2',[projectId,userId]);
    if(!project)fail('Projeto não encontrado.',404);const currentProject=project as {id:string;name:string;local_path:string;is_internal_orbit:boolean};
    const localPath=await this.localPath(currentProject.local_path);
    if(body.workspace_mode!==undefined&&body.workspace_mode!=='isolated')fail('Modo de workspace inválido.');
    const traceEnabled=this.traceContextAvailable();
    const contextRepository=new ContextManifestRepository(this.db);
    let contextRecord:StoredContextManifest|null=resume&&traceEnabled?await contextRepository.latest('card_ai_runs',resume.id):null;
    if(resume&&traceEnabled&&!contextRecord)fail('Esta pergunta não possui manifesto verificável. Preserve o histórico e prepare uma nova execução a partir do contexto vigente.',409);
    let compilerPolicy:ContextCompilerPolicy|null=null;
    try{compilerPolicy=resume?compilerPolicyForManifest(contextRecord?.manifest??null):contextCompilerPolicyFromHost();}
    catch(error){if(contextRecord)await contextRepository.observe(contextRecord.id,{phase:'resume_rejected',compatibility:{status:'changed',changes:['compilation:policy'],reasons:['A política de compilação do host está indisponível ou mudou.']}});fail(errorMessage(error),409);}

    if(compilerPolicy&&!traceEnabled)fail('A compilação exige rastreabilidade de contexto do host.',409);
    let knowledgePolicy:KnowledgeRetrievalPolicy|null;
    try{knowledgePolicy=resume?knowledgePolicyForManifest(contextRecord?.manifest??null):knowledgePolicyFromHost(compilerPolicy);}
    catch(error){if(contextRecord)await contextRepository.observe(contextRecord.id,{phase:'resume_rejected',compatibility:{status:'changed',changes:['knowledge:policy'],reasons:['A política capturada de recuperação mudou ou foi desativada.']}});fail(errorMessage(error),409);}
    let bridgePolicy:ContextBridgeHostPolicy|null|undefined;
    try{bridgePolicy=resume?contextBridgePolicyForManifest(contextRecord?.manifest??null):undefined;}
    catch(error){if(contextRecord)await contextRepository.observe(contextRecord.id,{phase:'resume_rejected',compatibility:{status:'changed',changes:['bridge:policy'],reasons:['A política capturada do Bridge mudou ou foi desativada.']}});fail(errorMessage(error),409);}
    const requestedIsolation=body.workspace_mode==='isolated'||Boolean(resume?.checkout_request);
    if(requestedIsolation&&!card.workspace_id)fail('Workspace organizacional não identificado para este card.',409);
    const checkoutRequest: IsolatedCheckoutRequest|undefined=resume?.checkout_request|| (requestedIsolation?await captureIsolationRequest({id:currentProject.id,root:localPath,workspace_id:card.workspace_id}):undefined);
    if(resume&&body.workspace_mode==='isolated'&&!resume.checkout_request)fail('Uma sessão legada não pode trocar de checkout ao responder.',409);
    let executionPath=localPath;
    let deferForAnswer:(()=>void)|undefined;
    const instructionLimit=commentReply?5000:4000;
    const additional=body.instruction===undefined?'':typeof body.instruction==='string'&&body.instruction.trim().length<=instructionLimit?body.instruction.trim():fail('A instrução adicional é inválida.');
    const technicalBefore=traceEnabled?await contextTechnicalState(localPath,checkoutRequest):null;
    const checklistRows=await this.db.query<{checklist_title:string;item_text:string|null;completed:boolean|null}>(
      `SELECT cl.title AS checklist_title,ci.text AS item_text,ci.completed
       FROM checklists cl LEFT JOIN checklist_items ci ON ci.checklist_id=cl.id
       WHERE cl.card_id=$1 ORDER BY cl.position,cl.id,ci.position,ci.id`,[cardId]);
    const checklistPrompt=cardChecklistPrompt(checklistRows);
    const conversationRows=commentReply?await this.db.query<{author_name:string;body:string}>(
      `SELECT COALESCE(c.author_label,u.name) AS author_name,c.body
       FROM comments c JOIN users u ON u.id=c.author_id
       WHERE c.card_id=$1 ORDER BY c.created_at ASC,c.id ASC`,[cardId]):[];
    const conversationPrompt=cardConversationPrompt(conversationRows,Boolean(commentReply));
    const initialCommentIsAlreadyInHistory=commentReply&&conversationRows.some(row=>row.body===additional);
    let previousSessionId:string|null=null;let continuing=Boolean(resume?.codex_session_id);
    const executionGuidance=cardExecutionGuidance;
    const selectedLinkedCards=await linkedCardContexts(this.db,cardId,userId);
    const contextsPrompt=cardContextsPrompt(selectedLinkedCards);
    const selectedSkillConfig=traceEnabled?await this.db.one<{skills:string[];agent:string|null}>('SELECT skills,agent FROM card_execution_configs WHERE card_id=$1',[cardId]):null;
    const selectedSkills=traceEnabled?await this.projectRegistry!.skillPrompt(projectId as string,userId,selectedSkillConfig?.skills??[],selectedSkillConfig?.agent,{workspaceId:card.workspace_id}):null;
    const skillsPrompt=selectedSkills?(selectedSkills.text?`\n\nINSTRUÇÕES DE SKILLS DO PROJETO (aplique as instruções pertinentes a esta solicitação):\n${selectedSkills.text}`:''):await this.skillInstructions(projectId as string,userId,cardId);
    const configuredScope=await this.db.one<{context:{write_scope?:string[]};permissions:string[]}>('SELECT context,permissions FROM card_execution_configs WHERE card_id=$1',[cardId]);
    const writeScope=configuredScope?.context.write_scope;
    let projectChecks:string[][]=[];if(this.projectRegistry){const registered=await this.projectRegistry.get(projectId as string,userId);if(registered.config.require_write_scope===true&&writeScope===undefined)fail('Este projeto exige um escopo de arquivos configurado para cada demanda.',409);projectChecks=validateProjectChecks(registered.config.post_execution_checks);if(projectChecks.length&&!configuredScope?.permissions.includes('process.execute'))fail('As verificações obrigatórias do projeto exigem permissão para executar processos.',409);}
    const promptImages=await this.descriptionImages(cardId);
    if(commentReply){
      const commentImages=await this.db.query<{name:string;mime_type:string;data:Buffer}>(
        "SELECT name,mime_type,data FROM comment_attachments WHERE comment_id=$1 AND kind='file' AND mime_type IN ('image/png','image/jpeg','image/webp','image/gif','image/avif') AND data IS NOT NULL ORDER BY created_at,id LIMIT 10",
        [commentReply.comment_id]);
      promptImages.push(...commentImages.map(row=>({name:row.name,mimeType:row.mime_type,data:row.data})));
    }
    const imagePrompt=cardImagesPrompt(promptImages.length);
    const summaryLineLimit=card.ai_execution_mode==='planning'?null:10;
    let impactSchemaAvailable=true;let currentImpact:{classification_source:'manual'|'ai'|'deterministic'}|null=null;try{currentImpact=await this.db.one('SELECT classification_source FROM card_change_impacts WHERE card_id=$1',[cardId])}catch(error){if(error&&typeof error==='object'&&'code'in error&&(error as {code?:unknown}).code==='42P01')impactSchemaAvailable=false;else throw error}
    const impactClassificationFields=impactSchemaAvailable&&currentImpact?.classification_source!=='manual'&&currentImpact?.classification_source!=='deterministic'?`\n[[ORBIT_COMPONENTS]]\n[IDs de componente deste ambiente quando houver catálogo de domínio; em outros ambientes, deixe vazio]
[[ORBIT_CORE_IMPACT]]
[yes ou no]
[[ORBIT_PLUGIN_IMPACTS]]
[IDs de plugins e subplugins registrados realmente afetados, separados por vírgula; subplugin identificado pelo parentPlugin; catálogo disponível: ${(this.pluginRegistry?.list()||[]).map(plugin=>plugin.id+': '+plugin.name+(plugin.parentPlugin?' (subplugin de '+plugin.parentPlugin+')':'')).join(', ')}]
[[ORBIT_IMPACT_RATIONALE]]
[justificativa técnica curta; classifique apenas alvos demonstravelmente afetados pelo trabalho desta execução]
`:'';
    const summaryInstruction=cardSummaryInstruction(summaryLineLimit,impactClassificationFields);
    const questionMode=Boolean(resume)||card.ai_execution_mode==='question';
    const initialQuestion=questionMode&&!resume;
    const modeGuidance=questionMode?`\n\n${questionGuidance(Boolean(resume))}${resume?`\n\nPERGUNTA ANTERIOR:\n${resume.output}`:''}`:'';
    const delegationGuidance=cardDelegationGuidance(multipleAgents);
    const developmentGuidance=orbitDevelopmentGuidance(Boolean(currentProject.is_internal_orbit||existsSync(resolve(localPath,'orbit.workspace.json'))||existsSync(resolve(localPath,'orbit.shared-lock.json'))),multipleAgents);
    const makePrompt=()=>buildCardPrompt({continuing,commentReply:Boolean(commentReply),card,executionGuidance,delegationGuidance,developmentGuidance,skillsPrompt,imagePrompt,contextsPrompt,checklistPrompt,conversationPrompt,additional,initialCommentIsAlreadyInHistory:Boolean(initialCommentIsAlreadyInHistory),summaryInstruction,modeGuidance});
    let prompt=redact(makePrompt());
    if(checkoutRequest){
      if(projectChecks.length)fail('Verificações requerem provisionamento seguro antes de executar em worktree isolada.',409);
      await validateIsolationRequest({id:currentProject.id,root:localPath,workspace_id:card.workspace_id},checkoutRequest);
    }
    let semanticSelection=resume?semanticSelectionForManifest(contextRecord?.manifest):undefined;
    const memorySelection=resume?operationalMemorySelection(contextRecord?.manifest):newOperationalMemorySelection();
    const identityFor=(id:string)=>executionContextIdentity('card_ai_runs',id,card,currentProject.id,userId,'codex',questionMode?'prompt_question':'prompt');
    const sessionBinding={mode:resume?'resume_same_run':'new_session',requestedSessionHash:resume?.codex_session_id?hashContextText(resume.codex_session_id):null,parentContextFingerprint:contextRecord?.manifest.fingerprint??null};
    const compilationTurn=contextRecord?contextRecord.turn+1:0;
    const promptConfiguration=()=>discoveryConfiguration(contextJson({model,effort,multipleAgents,questionMode,writeScope:writeScope??null,projectChecks,source:commentReply?'comment':'description',sessionBinding}),currentProject.id,contextRecord??undefined);
    const collectContext=async(captured=false,approvedRoot?:string):Promise<{sources:ContextSource[];configuration:ReturnType<typeof contextJson>;assemblyPolicy:string;prompt:string}>=>{
      if(!this.projectRegistry||!this.pluginRegistry)throw new Error('Registries de contexto indisponíveis.');
      const registered=await this.projectRegistry.get(currentProject.id,userId);
      if(registered.root!==localPath)throw new Error('A raiz autorizada do projeto mudou durante a preparação ou espera.');
      const selectedProject=approvedRoot?{...registered,authorizationRoot:registered.root,root:approvedRoot,resourcesRoot:resolve(approvedRoot,relativeContextPath(registered.root,registered.resourcesRoot))}:registered;
      const projectFlags=captured?currentProject:await this.db.one<{is_internal_orbit:boolean}>('SELECT is_internal_orbit FROM ai_projects WHERE id=$1 AND owner_id=$2',[currentProject.id,userId]);
      if(!projectFlags)throw new Error('A classificação do projeto não pôde ser reautorizada.');
      const observedDevelopmentGuidance=captured?developmentGuidance:orbitDevelopmentGuidance(Boolean(projectFlags.is_internal_orbit||existsSync(resolve(selectedProject.root,'orbit.workspace.json'))||existsSync(resolve(selectedProject.root,'orbit.shared-lock.json'))),multipleAgents);
      const scope=identityFor('pending');
      const activeCard=captured?card:(await this.card(cardId,userId)).card;
      const skillConfig=captured?selectedSkillConfig:await this.db.one<{skills:string[];agent:string|null}>('SELECT skills,agent FROM card_execution_configs WHERE card_id=$1',[cardId]);
      const skills=captured?selectedSkills:await this.projectRegistry.skillPrompt(currentProject.id,userId,skillConfig?.skills??[],skillConfig?.agent,{workspaceId:card.workspace_id},selectedProject);
      const checklists=captured?checklistRows:await this.db.query(`SELECT cl.title AS checklist_title,ci.text AS item_text,ci.completed FROM checklists cl LEFT JOIN checklist_items ci ON ci.checklist_id=cl.id WHERE cl.card_id=$1 ORDER BY cl.position,cl.id,ci.position,ci.id`,[cardId]);
      const linked=captured?selectedLinkedCards:await linkedCardContexts(this.db,cardId,userId);
      const configured=captured?configuredScope:await this.db.one<{context:{write_scope?:string[]};permissions:string[]}>('SELECT context,permissions FROM card_execution_configs WHERE card_id=$1',[cardId]);
      const conversation=captured?conversationRows:commentReply?await this.db.query(`SELECT COALESCE(c.author_label,u.name) AS author_name,c.body FROM comments c JOIN users u ON u.id=c.author_id WHERE c.card_id=$1 ORDER BY c.created_at ASC,c.id ASC`,[cardId]):[];
      const images=captured?promptImages:await this.descriptionImages(cardId);
      if(!captured&&commentReply){const extra=await this.db.query<{name:string;mime_type:string;data:Buffer}>("SELECT name,mime_type,data FROM comment_attachments WHERE comment_id=$1 AND kind='file' AND mime_type IN ('image/png','image/jpeg','image/webp','image/gif','image/avif') AND data IS NOT NULL ORDER BY created_at,id LIMIT 10",[commentReply.comment_id]);images.push(...extra.map(row=>({name:row.name,mimeType:row.mime_type,data:row.data})));}
      const {title,description,card_revision,...controls}=activeCard;
      if(linked.some(row=>row.workspace_id!==undefined&&row.workspace_id!==(card.workspace_id??null)))throw new Error('Contexto relacionado fora do workspace autorizado.');
      const sources:ContextSource[]=[
        observedContextSource(scope,'host:architecture','host_policy',orbitArchitecturePrompt,{origin:'host_architecture',trust:'host_policy',contentHash:hashContextText(orbitArchitecturePrompt)}),
        observedContextSource(scope,'host:prompt-policy','host_policy',{executionGuidance,delegationGuidance,summaryInstruction,developmentGuidance:observedDevelopmentGuidance},{trust:'host_policy'}),
        observedContextSource(scope,`card:${cardId}`,'demand',{title:redact(title),description:redact(description)},{origin:'card',resourceId:cardId,version:Number.isSafeInteger(card_revision)?String(card_revision):null,availability:Number.isSafeInteger(card_revision)?'available':'unverified',trust:'documental'}),
        observedContextSource(scope,'prompt:controls','configuration',{controls,skillConfig:skillConfig??null,scope:configured??null,projectInternal:projectFlags.is_internal_orbit??false}),
        observedContextSource(scope,'prompt:checklists','checklists',contextJson(checklists)),
        observedContextSource(scope,'prompt:related-selection','card_selection',linked.map(row=>row.id)),
        ...linked.map(row=>observedContextSource(scope,`card:${row.id}`,'related_card',{title:redact(row.title),description:redact(row.description)},{origin:'linked_card',resourceId:row.id,version:Number.isSafeInteger(row.card_revision)?String(row.card_revision):null,availability:Number.isSafeInteger(row.card_revision)?'available':'unverified',trust:'documental'})),
        ...(skills?.sources??[]),
        observedContextSource(scope,'prompt:images','attachments',images.map(image=>({name:image.name,mimeType:image.mimeType,hash:createHash('sha256').update(image.data).digest('hex')}))),
        observedContextSource(scope,'prompt:conversation','conversation',contextJson(conversation),{trust:'historical'}),
        observedContextSource(scope,'prompt:turn','instruction',{additional,previousQuestion:resume?.output??null},{trust:'documental'}),
        ...(compilerPolicy&&resume?.output?[observedContextSource(scope,'prompt:previous-question','previous_result',resume.output,{trust:'result'})]:[]),
        ...relevantPluginSources(scope,this.pluginRegistry,['ai']),
      ];
      if(compilerPolicy){
        const activePolicy=contextCompilerPolicyFromHost();
        if(!activePolicy||hashContextValue(activePolicy)!==hashContextValue(compilerPolicy))throw new Error('A política de compilação do host mudou; reconciliação necessária.');
        const blocks:ContextCompileBlock[]=[];
        const add=(id:string,section:ContextCompileBlock['section'],sourceIds:string[],text:string,required=true,priority:ContextCompileBlock['priority']='direct')=>{if(text)blocks.push({id,section,sourceIds,text:redactContext(text),required,priority,kind:'structured'});};
        add('host-architecture','rules',['host:architecture'],orbitArchitecturePrompt);
        add('host-execution','operations',['host:prompt-policy'],`${executionGuidance}${delegationGuidance}${observedDevelopmentGuidance}${summaryInstruction}`);
        add('task','task',[`card:${cardId}`],JSON.stringify({title,description:description||title}));
        add('controls','technical',['prompt:controls'],JSON.stringify({executor:'codex',model,effort,multipleAgents,writeScope:configured?.context.write_scope??null,permissions:configured?.permissions??[],checks:projectChecks}));
        add('turn','task',['prompt:turn'],JSON.stringify({instruction:additional||'Continue a implementação e informe o próximo resultado.'}));
        if(resume?.output)add('previous-question','history',['prompt:previous-question'],resume.output);
        add('question-continuity','operations',['prompt:turn'],questionMode?questionGuidance(Boolean(resume)):'');
        const skillSources=(skills?.sources??[]).filter(source=>source.type!=='configuration'&&source.provenance?.selectionOnly!==true);
        if(skills?.text)add('skills','dependencies',skillSources.map(source=>source.id),skills.text);
        add('checklists','task',['prompt:checklists'],checklists.length?JSON.stringify({checklists,instruction:'Execute os itens pendentes do cartão, um por vez; valide antes de concluir e registre bloqueios. Itens concluídos são somente referência.'}):'');
        for(const row of linked)add(`related-${row.id}`,'dependencies',[`card:${row.id}`],cardContextsPrompt([row]),false,'related');
        // Whole comment records are optional history. The current instruction is always mandatory above.
        conversation.forEach((row,index)=>add(`history-${index}`,'history',['prompt:conversation'],JSON.stringify(row),false,'historical'));
        add('images','dependencies',['prompt:images'],images.length?`${images.length} imagens anexadas são entregues separadamente. Seu custo de tokens não é conhecido; o orçamento limita apenas o texto controlado pelo Orbita.`:'');
        const retrieval=knowledgePolicy?await prepareProjectKnowledge({projects:this.projectRegistry,project:selectedProject,user:userId,scope,permissions:configured?.permissions??[],compilerPolicy,policy:knowledgePolicy,card:activeCard,db:this.db,semanticSelection}):null;
        semanticSelection=retrieval?.result.semantic??null;
        if(retrieval){for(const source of retrieval.sources){const existing=sources.find(s=>s.id===source.id);if(existing){if(existing.contentHash!==source.contentHash)throw new Error('Uma fonte recuperada divergiu do contexto explícito.');if(existing.version===null)existing.version=source.version;}else sources.push(source);}blocks.push(...retrieval.blocks);}
        const memory=await retrieveOperationalMemory(this.db,scope,memorySelection);
        if(memory){sources.push(...memory.sources);blocks.push(...memory.blocks);}
        const compilation=compileContext({identity:scope,turn:compilationTurn,sources,blocks,policy:compilerPolicy});
        if(compilation.status!=='ready')throw new Error('Compilação de contexto bloqueada: '+compilation.blockers.join('; '));
        const metadata=compilationMetadata(compilation);
        if(bridgePolicy===undefined)bridgePolicy=contextBridgePolicyFromHost(metadata,undefined,retrieval?{...retrieval.metadata,...knowledgeRetrievalMetadata(retrieval.result,compilation)}:undefined);
        if(bridgePolicy&&hashContextValue(contextBridgePolicyFromHost(metadata,bridgePolicy.knowledge?process.env:{...process.env,ORBIT_CONTEXT_BRIDGE_KNOWLEDGE_ENABLED:'0'},retrieval?{...retrieval.metadata,...knowledgeRetrievalMetadata(retrieval.result,compilation)}:undefined))!==hashContextValue(bridgePolicy))throw new Error('A política do Bridge mudou durante a execução.');
        return {sources,configuration:bridgeConfiguration({...promptConfiguration(),contextCompilation:metadata,...(memory?{operationalMemory:memory.metadata}:{}),...(retrieval?{knowledgeRetrieval:{...retrieval.metadata,...knowledgeRetrievalMetadata(retrieval.result,compilation)}}:{})},bridgePolicy),assemblyPolicy:compilerPolicy.id,prompt:compilation.text};
      }
      if(bridgePolicy===undefined)bridgePolicy=contextBridgePolicyFromHost(undefined);
      return {sources,configuration:promptConfiguration(),assemblyPolicy:'orbit-prompt-sessions/1',prompt};
    };
    let preparedContext:Awaited<ReturnType<typeof collectContext>>|undefined;
    if(traceEnabled){
      preparedContext=await collectContext(true);
      if(compilerPolicy)prompt=preparedContext.prompt;
      const captured=manifestForExecution(identityFor('pending'),preparedContext,technicalBefore!);
      const current=manifestForExecution(identityFor('pending'),await collectContext(),await contextTechnicalState(localPath,checkoutRequest));
      if(compareContextManifest(captured,currentContext(current)).status!=='compatible')fail('Uma fonte do contexto mudou durante a preparação. Reconcilie antes de executar.',409);
      if(contextRecord){
        // An answer is an explicit turn delta; all shared dependencies must remain compatible.
        const parentCurrent=currentContext(current);
        parentCurrent.sources=parentCurrent.sources.map(source=>['prompt:turn','prompt:previous-question'].includes(source.id)?contextRecord!.manifest.sources.find(old=>old.id===source.id)??source:source);
        delete parentCurrent.material;
        if(compilerPolicy){
          const previous=contextRecord.manifest.configuration.contextCompilation as unknown as {policy:ContextCompilerPolicy;decisions:ContextCompilationDecision[]};
          const next=current.configuration.contextCompilation as unknown as {policy:ContextCompilerPolicy;decisions:ContextCompilationDecision[]};
          const shared=(value:{decisions:ContextCompilationDecision[]})=>value.decisions.filter(decision=>!['turn','question-continuity','previous-question'].includes(decision.blockId));
          if(!previous||hashContextValue(previous.policy)!==hashContextValue(next.policy)||hashContextValue(shared(previous))!==hashContextValue(shared(next))){
            await contextRepository.observe(contextRecord.id,{phase:'resume_rejected',compatibility:{status:'changed',changes:['compilation:shared_material'],reasons:['A política ou o material compartilhado da compilação mudou.']}});
            fail('A compilação da pergunta mudou; prepare uma nova execução.',409);
          }
        }
        parentCurrent.configuration={...parentCurrent.configuration,sessionBinding:contextRecord.manifest.configuration.sessionBinding??null,...(compilerPolicy?{contextCompilation:contextRecord.manifest.configuration.contextCompilation}: {})};
        const resumeCompatibility=compareContextManifest(contextRecord.manifest,parentCurrent);
        if(resumeCompatibility.status!=='compatible'){await contextRepository.observe(contextRecord.id,{phase:'resume_rejected',compatibility:resumeCompatibility});fail('O contexto da pergunta mudou; a sessão não pode ser retomada silenciosamente.',409);}
      }
    }
    const client=await this.db.pool.connect();let run:{id:string};
    try{await client.query('BEGIN');await client.query('SELECT pg_advisory_xact_lock(hashtext($1))',[cardId]);
      if(requestKey&&!resume){const previous=(await client.query('SELECT id,project_id,model,effort,status FROM card_ai_runs WHERE card_id=$1 AND request_key=$2',[cardId,requestKey])).rows[0];if(previous){await client.query('COMMIT');return previous;}}
      const version=(await client.query<{card_revision:number}>('SELECT card_revision FROM cards WHERE id=$1 FOR SHARE',[cardId])).rows[0];
      if(!version||version.card_revision!==card.card_revision)fail('O cartão mudou durante a preparação. Atualize e execute novamente.',409);
      if(resume){
        const resumed=(await client.query<{id:string}>("UPDATE card_ai_runs SET status='queued',prompt=$4,worker_id=$3,heartbeat_at=now(),output=NULL,error=NULL,finished_at=NULL WHERE id=$1 AND card_id=$2 AND user_id=$5 AND status='waiting_answer' AND card_revision=$6 RETURNING id",[resume.id,cardId,this.workerId,prompt,userId,card.card_revision])).rows[0];
        if(!resumed)fail('A execução já foi respondida, cancelada ou pertence a uma revisão antiga. Atualize o cartão; cancele a pergunta antiga antes de executar novamente.',409);
        run=resumed;
      }else{
        const waiting=(await client.query("SELECT id FROM card_ai_runs WHERE card_id=$1 AND status='waiting_answer' LIMIT 1",[cardId])).rows[0];
        if(waiting)fail('Responda ou cancele a pergunta pendente na aba Execução.',409);
        if(checkoutRequest||requestKey){
          run=(await client.query<{id:string}>("INSERT INTO card_ai_runs(card_id,project_id,user_id,model,effort,prompt,source,worker_id,status,multiple_agents,card_revision,checkout_request,request_key) VALUES($1,$2,$3,$4,$5,$6,$7,$8,'queued',$9,$10,$11,$12) RETURNING id",[cardId,currentProject.id,userId,model,effort,prompt,commentReply?'comment':'description',this.workerId,multipleAgents,card.card_revision,checkoutRequest?JSON.stringify(checkoutRequest):null,requestKey??null])).rows[0];
        }else{
        run=(await client.query<{id:string}>("INSERT INTO card_ai_runs(card_id,project_id,user_id,model,effort,prompt,source,worker_id,status,multiple_agents,card_revision) VALUES($1,$2,$3,$4,$5,$6,$7,$8,'queued',$9,$10) RETURNING id",[cardId,currentProject.id,userId,model,effort,prompt,commentReply?'comment':'description',this.workerId,multipleAgents,card.card_revision])).rows[0];
        }
      }
      if(traceEnabled&&preparedContext){
        const manifest=manifestForExecution(identityFor(run!.id),preparedContext,technicalBefore!);
        contextRecord=await contextRepository.store(client,manifest,contextRecord?{parentId:contextRecord.id}:{});
      }
      await client.query('COMMIT');
    }catch(error){await client.query('ROLLBACK');throw error}finally{client.release()}
    let coordinationWrites:Promise<unknown>=Promise.resolve();
    const writeProtectionAbort=new AbortController();
    const ownershipTimer=setInterval(()=>void this.db.one<{status:string;worker_id:string}>('SELECT status,worker_id FROM card_ai_runs WHERE id=$1',[run!.id]).then(row=>{if(!row||row.worker_id!==this.workerId||!['queued','running'].includes(row.status))writeProtectionAbort.abort();}).catch(()=>writeProtectionAbort.abort()),1000);
    ownershipTimer.unref();
    const queuedHeartbeat=setInterval(()=>void this.db.query("UPDATE card_ai_runs SET heartbeat_at=now() WHERE id=$1 AND worker_id=$2 AND status='queued'",[run!.id,this.workerId]).catch(()=>undefined),5_000);
    queuedHeartbeat.unref();
    this.events.promptProgress(context.boardId,cardId,{runId:run!.id,status:'queued',message:'Execução adicionada à fila.'});
    void (async()=>{
      const cardProtectionLost=()=>writeProtectionAbort.abort();
      let cardClient:PoolClient|null=null;let cardLocked=false;const cardLockName=`orbit-ai-card:${cardId}`;
      try {
        while(true){
          if(await this.queuePaused(userId)){await new Promise(resolveDelay=>setTimeout(resolveDelay,750));continue;}
          const candidate=await this.db.pool.connect();candidate.on('error',cardProtectionLost);
          const state=(await candidate.query<{status:string}>("SELECT status FROM card_ai_runs WHERE id=$1 AND worker_id=$2",[run!.id,this.workerId])).rows[0];
          if(state?.status!=='queued'){candidate.removeListener('error',cardProtectionLost);candidate.release();return;}
          const acquired=(await candidate.query<{locked:boolean}>('SELECT pg_try_advisory_lock(hashtext($1)::bigint) AS locked',[cardLockName])).rows[0]?.locked;
          if(!acquired){candidate.removeListener('error',cardProtectionLost);candidate.release();await new Promise(resolveDelay=>setTimeout(resolveDelay,250));continue;}
          const first=(await candidate.query<{id:string}>("SELECT id FROM card_ai_runs WHERE card_id=$1 AND status IN ('queued','waiting_answer') ORDER BY created_at,id LIMIT 1",[cardId])).rows[0];
          if(first?.id===run!.id){cardClient=candidate;cardLocked=true;break;}
          await candidate.query('SELECT pg_advisory_unlock(hashtext($1)::bigint)',[cardLockName]);candidate.removeListener('error',cardProtectionLost);candidate.release();
          await new Promise(resolveDelay=>setTimeout(resolveDelay,250));
        }
        let finalizeWriteOutcome:(()=>Promise<void>)|undefined;
        const executeProtected=async(lease:WorkspaceWriteLease)=>{
        await coordinationWrites;await lease.assertActive();this.assertCardActive((await this.card(cardId,userId)).card);
        if(checkoutRequest){const activeCard=await this.card(cardId,userId);if(activeCard.card.card_revision!==card.card_revision||activeCard.card.workspace_id!==card.workspace_id)throw new Error('A revisão ou workspace mudou durante a espera; reconciliação necessária antes de executar.');}
        await this.db.query('UPDATE card_ai_runs SET write_coordination=write_coordination||$2::jsonb WHERE id=$1 AND worker_id=$3',[run!.id,JSON.stringify({phase:'active_workspace',owner:lease.owner,resource:lease.resource}),this.workerId]);

        const previous=await this.db.one<{codex_session_id:string}>('SELECT codex_session_id FROM card_ai_runs WHERE card_id=$1 AND project_id=$2 AND id<>$3 AND codex_session_id IS NOT NULL AND checkout_request IS NULL AND card_revision=$4 ORDER BY started_at DESC,id DESC LIMIT 1',[cardId,currentProject.id,run!.id,card.card_revision]);
        if(traceEnabled&&contextRecord&&!resume&&previous?.codex_session_id)await contextRepository.observe(contextRecord.id,{phase:'session_selection',compatibility:{status:'captured',changes:[],reasons:['Nova execução usa sessão nova: compatibilidade do histórico de outra execução não foi comprovada.']}});
        previousSessionId=traceEnabled?(resume?.codex_session_id||null):checkoutRequest?(resume?.codex_session_id||null):(resume?.codex_session_id||previous?.codex_session_id||null);continuing=Boolean(previousSessionId);prompt=compilerPolicy?preparedContext!.prompt:redact(makePrompt());
        while(await this.queuePaused(userId)){
          const pending=await this.db.one<{status:string}>('SELECT status FROM card_ai_runs WHERE id=$1',[run!.id]);
          if(pending?.status!=='queued'){if(checkoutRequest){writeProtectionAbort.abort();throw new Error('Execução isolada cancelada ou sem ownership antes de iniciar.');}return;}
          await new Promise(resolveDelay=>setTimeout(resolveDelay,750));
        }
        const claimed=await this.db.one("UPDATE card_ai_runs SET status='running',prompt=$2,started_at=now(),heartbeat_at=now() WHERE id=$1 AND worker_id=$3 AND status='queued' RETURNING id",[run!.id,prompt,this.workerId]);
        if(!claimed){
          const state=await this.db.one<{status:string}>('SELECT status FROM card_ai_runs WHERE id=$1 AND worker_id=$2',[run!.id,this.workerId]);
          if(!state||state.status==='cancelled'){if(checkoutRequest){writeProtectionAbort.abort();throw new Error('Execução isolada cancelada ou sem ownership antes de iniciar.');}return;}
          throw new Error('A execução deixou de estar disponível na fila.');
        }
        let streamedOutput='';let outputWrite:Promise<unknown>=Promise.resolve();const fileChanges=new Map<string,{path:string;kind:'add'|'delete'|'update';additions:number;deletions:number;diff:string}>();const activities=new Map<string,{id:string;kind:'command';command:string;output:string;status:'running'|'completed'|'failed';exitCode?:number}>();
        const progress=(message:string,output=false,replace=false,details?:{fileChanges?:Array<{path:string;kind:'add'|'delete'|'update'}>;activity?:{id:string;kind:'command';command:string;output:string;status:'running'|'completed'|'failed';exitCode?:number}})=>{
          const safeMessage=redact(message);const safeActivity=details?.activity?{...details.activity,command:redact(details.activity.command),output:redact(details.activity.output)}:undefined;
          if(output){streamedOutput=replace?safeMessage:streamedOutput+safeMessage;outputWrite=outputWrite.then(()=>this.db.query('UPDATE card_ai_runs SET output=$2 WHERE id=$1',[run!.id,streamedOutput])).catch(()=>undefined);}
          if(details?.fileChanges){for(const change of details.fileChanges)fileChanges.set(change.path,{...change,additions:0,deletions:0,diff:''});outputWrite=outputWrite.then(()=>this.db.query('UPDATE card_ai_runs SET file_changes=$2 WHERE id=$1',[run!.id,JSON.stringify([...fileChanges.values()])])).catch(()=>undefined);}
          if(safeActivity){activities.set(safeActivity.id,safeActivity);outputWrite=outputWrite.then(()=>this.db.query('UPDATE card_ai_runs SET activities=$2 WHERE id=$1',[run!.id,JSON.stringify([...activities.values()])])).catch(()=>undefined);}
          void this.db.query("UPDATE card_ai_runs SET heartbeat_at=now() WHERE id=$1 AND worker_id=$2 AND status='running'",[run!.id,this.workerId]).catch(()=>undefined);
          this.events.promptProgress(context.boardId,cardId,{runId:run!.id,status:'running',message:safeMessage,output,replace,files:details?.fileChanges?[...fileChanges.values()].map(({path,kind})=>({path,kind})):undefined,activity:safeActivity});
        };
        progress(`Iniciando ${model} com esforço ${effort}.`);
        if(contextRecord){
          const delivered=await collectContext(false,checkoutRequest?executionPath:undefined);
          const observed=manifestForExecution(identityFor(run!.id),delivered,await contextTechnicalState(executionPath,checkoutRequest));
          const verified=await verifyRunContext(contextRepository,contextRecord,observed,'started',{boundary:'codex_provider_execute_input',contextHash:observed.material.contextHash,promptHash:observed.material.promptHash,checkoutOwner:lease.owner});
          if(verified.status!=='compatible')throw new Error('O contexto capturado mudou durante a espera; reconciliação necessária antes de executar.');
          if(compilerPolicy){prompt=delivered.prompt;await this.db.query('UPDATE card_ai_runs SET prompt=$2 WHERE id=$1',[run!.id,prompt]);}
        }
        let activeBridge:Awaited<ReturnType<typeof openContextBridge>>|undefined;
        if(contextRecord&&bridgePolicy){
          const registeredBridgeProject=await this.projectRegistry!.get(currentProject.id,userId);
          const bridgeProject=checkoutRequest?{...registeredBridgeProject,authorizationRoot:registeredBridgeProject.root,root:executionPath,resourcesRoot:resolve(executionPath,relativeContextPath(registeredBridgeProject.root,registeredBridgeProject.resourcesRoot))}:registeredBridgeProject;
          activeBridge=await openContextBridge({db:this.db,projects:this.projectRegistry!,plugins:this.pluginRegistry!,record:contextRecord,project:bridgeProject,lease,workerId:this.workerId,signal:writeProtectionAbort.signal,card:async()=>(await this.card(cardId,userId)).card});
        }
        const result=await (async()=>{try{return await this.codex.execute(prompt,executionPath,model as string,effort as string,progress,previousSessionId,sessionId=>this.db.query('UPDATE card_ai_runs SET codex_session_id=$2 WHERE id=$1',[run!.id,sessionId]).then(()=>undefined),async()=>{
          const active=await this.db.query<{id:string}>("UPDATE card_ai_runs SET heartbeat_at=now() WHERE id=$1 AND worker_id=$2 AND status='running' RETURNING id",[run!.id,this.workerId]);
          return active.length>0;
        },initialQuestion?'planning':questionMode?'bypass':card.ai_execution_mode==='planning'?'planning':'bypass',promptImages,initialQuestion?[]:writeScope,initialQuestion?[]:projectChecks,questionMode,multipleAgents,compilerPolicy&&contextRecord?{compiledHash:contextRecord.manifest.material.promptHash,policy:compilerPolicy,...(bridgePolicy?{dynamicContextBudgetBytes:bridgePolicy.limits.maxTotalBytes}:{}),onDelivery:receipt=>contextRepository.observe(contextRecord!.id,{phase:'delivered',compatibility:{status:'compatible',changes:[],reasons:['Material compilado verificado na fronteira do adaptador.']},delivery:receipt}).then(()=>undefined)}:undefined,activeBridge?.handle);
        }finally{if(activeBridge)await activeBridge.close().catch(()=>console.error('Context Bridge close audit unavailable.'));}})();
        if(contextRecord)await finalRunContext(contextRepository,contextRecord,async()=>manifestForExecution(identityFor(run!.id),await collectContext(false,checkoutRequest?executionPath:undefined),await contextTechnicalState(executionPath,checkoutRequest)),{boundary:'codex_provider_result',requestedSessionHash:previousSessionId?hashContextText(previousSessionId):null,resultSessionHash:result.sessionId?hashContextText(result.sessionId):null});
        await this.quota();
        for(const change of redactFileChanges(result.fileChanges))fileChanges.set(change.path,change);
        for(const activity of result.activities)activities.set(activity.id,{...activity,command:redact(activity.command),output:redact(activity.output)});
        await outputWrite;
        const safeResultOutput=redact(result.output);
        if(contextRecord?.manifest.configuration.discoveryJournal){try{
          const registeredDiscoveryProject=await this.projectRegistry!.get(currentProject.id,userId);
          const discoveryProject=checkoutRequest?{...registeredDiscoveryProject,authorizationRoot:registeredDiscoveryProject.root,root:executionPath,resourcesRoot:resolve(executionPath,relativeContextPath(registeredDiscoveryProject.root,registeredDiscoveryProject.resourcesRoot))}:registeredDiscoveryProject;
          const captures=await captureExecutionDiscoveries({db:this.db,projects:this.projectRegistry!,record:contextRecord,project:discoveryProject,lease,workerId:this.workerId,signal:writeProtectionAbort.signal,output:result.output,authorizeCard:async()=>{await this.features.cardBoard(cardId,userId);return (await this.card(cardId,userId)).card;}});
          this.events.promptProgress(context.boardId,cardId,{runId:run!.id,status:'running',message:'Discovery Journal: '+captures.map(c=>c.state).join(', ')});
        }catch{console.error('Discovery capture unavailable; technical output preserved.');}}
        await lease.assertActive();
        if(questionMode&&extractPromptQuestion(safeResultOutput))deferForAnswer?.();
        finalizeWriteOutcome=async()=>{
        const question=questionMode?extractPromptQuestion(safeResultOutput):null;
        if(initialQuestion&&!question)throw new Error('O modo Questionar não retornou uma pergunta válida. Tente novamente.');
        if(question){
          const waiting=await this.db.one("UPDATE card_ai_runs SET status='waiting_answer',output=$2,summary=NULL,codex_session_id=$3,file_changes=$4,activities=$5 WHERE id=$1 AND worker_id=$6 AND status='running' RETURNING id",[run!.id,question,result.sessionId,JSON.stringify([...fileChanges.values()]),JSON.stringify([...activities.values()]),this.workerId]);
          if(waiting){
            if(commentReply)await this.db.query("UPDATE card_ai_comment_jobs SET status='success',finished_at=now() WHERE comment_id=$1",[commentReply.comment_id]);
            await this.features.notify(userId,context.boardId,cardId,'prompt_execution','Resposta necessária',question);
            this.events.promptProgress(context.boardId,cardId,{runId:run!.id,status:'waiting_answer',message:'Aguardando resposta na fila de perguntas.'});
          }
          return;
        }
        const stillOwned=await this.db.one("SELECT 1 FROM card_ai_runs WHERE id=$1 AND worker_id=$2 AND status='running'",[run!.id,this.workerId]);
        if(!stillOwned)return;
        const promptResult=extractPromptSummary(safeResultOutput,summaryLineLimit);
        if(commentReply){
          const replyClient=await this.db.pool.connect();
          try{
            await replyClient.query('BEGIN');
            const publishedSummary=promptResult.summary||'A execução foi concluída; consulte a aba Execução para ver os detalhes.';
            const answer=(await replyClient.query<{id:string}>('INSERT INTO comments(card_id,author_id,author_label,body) VALUES($1,$2,$3,$4) RETURNING id',[cardId,userId,commentReply.authorLabel,publishedSummary])).rows[0];
            const completed=(await replyClient.query("UPDATE card_ai_runs SET status=$2,output=$3,summary=$4,file_changes=$5,activities=$6,error=$7,codex_session_id=$8,suggested_commit_type=$9,suggested_commit_name=$10,suggested_commit_summary=$11,finished_at=now() WHERE id=$1 AND worker_id=$12 AND status='running' RETURNING id",[run!.id,'success',promptResult.output,promptResult.summary,JSON.stringify([...fileChanges.values()]),JSON.stringify([...activities.values()]),null,result.sessionId,promptResult.commit.type,promptResult.commit.name,promptResult.commit.summary,this.workerId])).rows;
            if(!completed.length)throw new Error("A execução deixou de pertencer a este worker.");
            await replyClient.query("UPDATE card_ai_comment_jobs SET status='success',answer_comment_id=$2,error=NULL,finished_at=now() WHERE comment_id=$1",[commentReply.comment_id,answer.id]);
            await replyClient.query('COMMIT');
          }catch(error){await replyClient.query('ROLLBACK');throw error}finally{replyClient.release()}
          this.events.commentChanged(context.boardId,cardId);
        }else{
          const completed=await this.db.query("UPDATE card_ai_runs SET status=$2,output=$3,summary=$4,file_changes=$5,activities=$6,error=$7,codex_session_id=$8,suggested_commit_type=$9,suggested_commit_name=$10,suggested_commit_summary=$11,finished_at=now() WHERE id=$1 AND worker_id=$12 AND status='running' RETURNING id",[run!.id,'success',promptResult.output,promptResult.summary,JSON.stringify([...fileChanges.values()]),JSON.stringify([...activities.values()]),null,result.sessionId,promptResult.commit.type,promptResult.commit.name,promptResult.commit.summary,this.workerId]);
          if(!completed.length)throw new Error("A execução deixou de pertencer a este worker.");
          await this.features.record(userId,context.boardId,cardId,'prompt_execution',`${continuing?'continuou':'iniciou'} a conversa com ${model} em ${currentProject.name}`);
        }
        if(promptResult.impact&&this.layouts)await this.layouts.suggestAiImpact(cardId,userId,context.boardId,promptResult.impact);
        await this.features.notify(userId,context.boardId,cardId,'prompt_execution','Prompt concluído',`O cartão “${card.title}” terminou de processar o prompt.`);
        this.events.promptProgress(context.boardId,cardId,{runId:run!.id,status:'success',message:'Execução concluída.'});
        };
        };
        if(checkoutRequest){
          // Recheck authorization and organizational scope after waiting in the card FIFO.
          const authorized=await this.db.one<{local_path:string}>('SELECT local_path FROM ai_projects WHERE id=$1 AND owner_id=$2',[currentProject.id,userId]);
          const currentCard=await this.card(cardId,userId);
          if(!authorized||await this.localPath(authorized.local_path)!==localPath||currentCard.card.workspace_id!==card.workspace_id)throw new Error('A autorização do projeto ou workspace mudou durante a espera.');
          await withIsolatedCheckout(this.db,{queue:'card_ai_runs',authorizedProjectRoot:localPath,runId:run!.id,cardId,cardRevision:card.card_revision,projectId:currentProject.id,workspaceId:card.workspace_id,request:checkoutRequest,continuation:Boolean(resume),signal:writeProtectionAbort.signal,onState:phase=>{
            coordinationWrites=coordinationWrites.then(()=>this.db.query('UPDATE card_ai_runs SET write_coordination=write_coordination||$2::jsonb WHERE id=$1 AND worker_id=$3',[run!.id,JSON.stringify({phase,mode:'isolated'}),this.workerId])).catch(()=>writeProtectionAbort.abort());
            if(phase==='waiting_workspace')this.events.promptProgress(context.boardId,cardId,{runId:run!.id,status:'queued',message:'Aguardando preparação ou exclusividade da worktree isolada.'});
          }},async(checkout,lease)=>{
            executionPath=checkout.root;deferForAnswer=checkout.deferForAnswer;
            await withIsolatedExecution({runId:run!.id,queue:'card_ai_runs',root:checkout.root,baseCommit:checkoutRequest.baseCommit,cardRevision:card.card_revision},()=>executeProtected(lease));
          });
        }else{
        await withWorkspaceWriteLease(this.db,{queue:'card_ai_runs',runId:run!.id,cardId,projectId:currentProject.id,projectRoot:localPath,signal:writeProtectionAbort.signal,onState:phase=>{
          coordinationWrites=coordinationWrites.then(()=>this.db.query('UPDATE card_ai_runs SET write_coordination=write_coordination||$2::jsonb WHERE id=$1 AND worker_id=$3',[run!.id,JSON.stringify({phase,projectRoot:localPath}),this.workerId])).catch(()=>writeProtectionAbort.abort());
          if(phase==='waiting_workspace')this.events.promptProgress(context.boardId,cardId,{runId:run!.id,status:'queued',message:'Aguardando exclusividade física do workspace.'});
        }},executeProtected);
        }
        await coordinationWrites;await finalizeWriteOutcome?.();
      }
      catch(error){
        if(contextRecord)await finalRunContext(contextRepository,contextRecord,async()=>manifestForExecution(identityFor(run!.id),await collectContext(),await contextTechnicalState(localPath,checkoutRequest)));
        const message=redact(errorMessage(error));
        console.error('[PromptSessions] Execução falhou.',run!.id,message);
        const failed=await this.db.one<{id:string}>("UPDATE card_ai_runs SET status='error',error=$2,finished_at=now() WHERE id=$1 AND worker_id=$3 AND status IN ('queued','running') RETURNING id",[run!.id,message,this.workerId]);
        if(!failed)return;
        if(commentReply){await this.db.query("UPDATE card_ai_comment_jobs SET status='error',error=$2,finished_at=now() WHERE comment_id=$1 AND answer_comment_id IS NULL",[commentReply.comment_id,message]);this.events.commentChanged(context.boardId,cardId);}
        await this.features.notify(userId,context.boardId,cardId,'prompt_execution','Falha no prompt',message);
        this.events.promptProgress(context.boardId,cardId,{runId:run!.id,status:'error',message});
      }finally{
        clearInterval(queuedHeartbeat);clearInterval(ownershipTimer);await coordinationWrites;
        if(cardClient){
          try{if(cardLocked)await cardClient.query('SELECT pg_advisory_unlock(hashtext($1)::bigint)',[cardLockName]);}
          finally{cardClient.removeListener('error',cardProtectionLost);cardClient.release(true);}
        }
      }
    })().catch(error=>console.error('Não foi possível finalizar a execução de prompt.',error));
    return {id:run!.id,project_id:currentProject.id,model,effort,multiple_agents:multipleAgents,status:'queued' as const};
  }
  async autorunCardRevision(cardId:string,userId:string,revision:number){
    if(!Number.isSafeInteger(revision)||revision<1)return {queued:false,reason:'invalid_revision'};
    const rows=await this.db.query<{id:string}>(`WITH eligible AS MATERIALIZED (
      SELECT c.id,c.card_revision,development_facet.revision AS development_facet_revision FROM cards c
      JOIN lists l ON l.id=c.list_id JOIN boards b ON b.id=l.board_id
      JOIN codex_autorun_preferences pref ON pref.user_id=$2 AND pref.enabled
      JOIN card_facets development_facet ON development_facet.card_id=c.id AND development_facet.facet='development'
      WHERE c.id=$1 AND c.card_revision=$3 AND c.archived_at IS NULL AND l.archived_at IS NULL
        AND b.closed_at IS NULL AND b.project_environment_id IS NOT NULL AND c.kind IN ('normal','template')
        AND NOT EXISTS(SELECT 1 FROM vault_items v WHERE v.card_id=c.id)
      FOR UPDATE OF c FOR SHARE OF development_facet
    ) INSERT INTO codex_autorun_queue(user_id,card_id,card_revision,development_facet_revision,development_facet_captured_at)
      SELECT $2,id,card_revision,development_facet_revision,now() FROM eligible ON CONFLICT(user_id,card_id,card_revision) DO NOTHING RETURNING id`,[cardId,userId,revision]);
    return {queued:rows.length>0,reason:rows.length?'queued':'ineligible_or_existing'};
  }
}
