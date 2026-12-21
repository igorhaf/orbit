import {composeExecutionHostOperations} from '../../execution/host-adapters';
import {EXECUTION_HOST_OPERATIONS,type ExecutionHostOperations} from '../../execution/host-operations';
import {CardPromptRunRepository} from '../prompts/card-prompt-run-repository';
import {observeContextResolution} from '../../infrastructure/context-operation-observations';
import {knowledgeRuntime} from '../../execution/knowledge-runtime';
import {CardPromptConfiguration,effectiveCardPromptSettings,requireCommentPromptSettings,promptProjectName,promptUuid} from '../prompts/card-prompt-configuration';
import {listPromptProjectDirectories,createPromptProjectDirectory,resolvePromptLocalPath} from '../prompts/prompt-project-directories';
import {cardPromptSources,compileCardPromptContext,sharedPromptCompilationMatches} from '../prompts/card-prompt-context';
import {runCardPromptExecution} from '../prompts/card-prompt-execution';
import {admitCardPrompt,cancelCardPrompt,pendingCardPromptAnswer,cardPromptRequestKey,replayCardPrompt,cardPromptImages,cardPromptHistory,cardPromptToolDiagnostics,waitingCardPromptAnswers,recoverStaleCardPrompts,staleCardPromptMessage} from '../prompts/card-prompt-store';
import {CardPromptQueue,type CommentReply} from '../prompts/card-prompt-queue';
import {newOperationalMemorySelection,operationalMemorySelection,retrieveOperationalMemory} from '../../execution/operational-memory';
import {cardChecklistPrompt,cardConversationPrompt,cardExecutionGuidance,cardImagesPrompt,cardSummaryInstruction,cardDelegationGuidance,buildCardPrompt,type PromptChecklistRow,type PromptConversationRow} from '../prompts/card-prompt-material';
import {discoveryConfiguration} from '../../execution/discovery-journal';
import {knowledgePolicyFromHost,knowledgePolicyForManifest,prepareProjectKnowledge,semanticSelectionForManifest} from '../../execution/knowledge-host';
import {type KnowledgeRetrievalPolicy} from '../../execution/knowledge-retrieval';
import {readPromptBridgePolicy,contextBridgePolicyFromHost,contextBridgePolicyForManifest,bridgeConfiguration,type ContextBridgeHostPolicy} from '../../execution/context-bridge-host';
import {type ContextCompilerPolicy} from '../../execution/context-compiler';
import {contextCompilerPolicyFromHost,compilerPolicyForManifest} from '../../execution/context-compiler-host';
import {ContextManifestRepository,ContextSource,StoredContextManifest,compareContextManifest,hashContextText} from '../../execution/context-manifest';
import {contextTechnicalState} from '../../execution/context-technical-state';
import {executionContextIdentity,manifestForExecution,currentContext,contextJson} from '../../execution/context-runtime';
import {PluginRegistry} from '../../execution/registries';
import {promptRunMultipleAgents} from '../../execution/prompt-run-mode';
export {promptRunMultipleAgents} from '../../execution/prompt-run-mode';
import {orbitArchitecturePrompt,orbitContextRuntime} from '../../orbit-architecture';
import {relative as relativeContextPath} from 'node:path';
import {captureIsolationRequest,validateIsolationRequest,IsolatedCheckoutRequest} from '../../execution/isolated-checkout';
import {CardLayoutsService} from '../../plugins/card-layouts';
import { orbitDevelopmentGuidance } from '../../execution/development-policy';
import { assertOrbitFields, orbitArchitecture } from '../../orbit-architecture';
import { questionGuidance } from '../../prompt-question';
import {validateProjectChecks} from '../../execution/project-checks';
import {redact,redactContext} from '../../execution/security';
import { enforceCodexQuota } from '../../codex-limits';
import { HttpException, Inject, Injectable, OnModuleDestroy, OnModuleInit, Optional } from '@nestjs/common';
import {lstat,readFile,realpath,stat} from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { randomUUID } from 'node:crypto';
import {resolve,relative as relativeProjectPath} from 'node:path';
import { PoolClient } from 'pg';
import { CodexAiService, CodexPromptImage } from '../../codex-ai';
import { Db } from '../../db';
import { cardContextsPrompt, linkedCardContexts } from '../../card-contexts';
import { resolvePromptAgentSelection } from '../prompts/agent-selection';
import { FeaturesService } from '../../features';
import { OrbitEvents } from '../../orbit-events';
import { ProjectRegistry } from '../../execution/project-registry';

type Payload = Record<string, unknown>;
type Effort = 'low'|'medium'|'high'|'xhigh';
type CardContext = { workspace_id?:string; archived_at:Date|null; list_archived_at:Date|null; card_revision:number; id:string; title:string; description:string; ai_project_id:string|null; ai_model:string|null; ai_effort:Effort|null; ai_execution_mode:'planning'|'bypass'|'question'; ai_default_project_id:string|null; ai_default_model:string|null; ai_default_effort:Effort|null; project_ai_default_model:string|null; project_ai_default_effort:Effort|null; user_ai_default_model:string|null; user_ai_default_effort:Effort|null };
type CommentSettings = {projectId:string;model:string;effort:Effort};
const fail=(message:string,status=400):never=>{throw new HttpException({message},status)};
const errorMessage=(error:unknown)=>{
  if(error instanceof HttpException){const response=error.getResponse();if(typeof response==='string')return response;if(response&&typeof response==='object'&&'message'in response)return String((response as {message:unknown}).message);}
  return error instanceof Error?error.message:'O GPT não conseguiu concluir a solicitação.';
};

@Injectable()
export class PromptSessionsService implements OnModuleInit,OnModuleDestroy {
  private readonly executionHost:ExecutionHostOperations;
  private readonly configuration:CardPromptConfiguration;
  private readonly commentQueue:CardPromptQueue;
  private readonly workerId=`${process.env.ORBIT_ENV||'main'}:${process.pid}:${randomUUID()}`;
  constructor(@Inject(Db) private db:Db,@Inject(FeaturesService) private features:FeaturesService,@Inject(CodexAiService) private codex:CodexAiService,@Inject(OrbitEvents) private events:OrbitEvents,@Optional() @Inject(ProjectRegistry) private projectRegistry?:ProjectRegistry,@Optional() @Inject(CardLayoutsService) private layouts?:CardLayoutsService,@Optional() @Inject(PluginRegistry) private pluginRegistry?:PluginRegistry,@Optional() @Inject(EXECUTION_HOST_OPERATIONS) executionHost?:ExecutionHostOperations){
    this.executionHost=executionHost??composeExecutionHostOperations(this.db);
    this.configuration=new CardPromptConfiguration(this.db,fail);
    this.commentQueue=new CardPromptQueue(this.db,{
      available:()=>String(orbitContextRuntime)!=='prod'&&this.codex.isAvailable(),
      providerAvailable:()=>this.codex.isAvailable(),
      quota:()=>this.quota(),recoverStaleRuns:()=>this.recoverStaleRuns(),
      execute:(job,instruction)=>this.execute(job.card_id,job.user_id,{instruction},job),
      commentChanged:async(cardId,userId)=>this.events.commentChanged((await this.card(cardId,userId)).boardId,cardId),
      errorMessage,reportError:error=>console.error('Não foi possível atualizar a fila de comentários do GPT.',error),
    });
  }
  private traceContextAvailable(){if(!this.projectRegistry||!this.pluginRegistry)fail('O host precisa fornecer os registries de projeto e plugins para capturar o contexto.',409);return true;}
  private async quota(){return enforceCodexQuota(this.db)}
  private assertLocalCardAiUnavailable(): never {
    throw new HttpException({code:'forge_card_ai_dispatch_unavailable',message:'A execução de IA de cartões e comentários ainda está indisponível no Workspace.'},503);
  }
  async onModuleInit(){if(String(orbitContextRuntime)==='prod')return;await this.commentQueue.start();}
  async onModuleDestroy(){
    await this.commentQueue.stop();
    if(!this.codex.isAvailable())return;
    await this.db.query("UPDATE card_ai_runs SET status='error',error='A execução foi interrompida porque o servidor foi reiniciado.',finished_at=now() WHERE worker_id=$1 AND status IN ('queued','running')",[this.workerId]).catch(()=>undefined);
  }
  private async recoverStaleRuns(){
    for(const run of await recoverStaleCardPrompts(this.db)){
      try{await this.features.notify(run.user_id,run.board_id,run.card_id,'prompt_execution','Falha no prompt',staleCardPromptMessage);}
      catch(error){console.error('Não foi possível notificar sobre uma execução de prompt interrompida.',error);}
      this.events.promptProgress(run.board_id,run.card_id,{runId:run.id,status:'error',message:staleCardPromptMessage});
    }
  }
  models(){return this.codex.models();}
  updateGlobal(userId:string,body:Payload){return this.configuration.updateGlobal(userId,body);}
  globalSettings(userId:string){return this.configuration.globalSettings(userId);}
  async updateProject(userId:string,id:string,body:Payload){
    return this.configuration.updateProject(userId,id,body,{
      localPath:async(value,current)=>{
        const systemProject=await this.systemProjectForPath(current);
        if(systemProject&&resolve(String(value))!==resolve(current))fail(`${systemProject} é parte fixa do pacote Orbit e não pode ser movido daqui.`,409);
        return this.localPath(value);
      },
      isRoot:async()=>Boolean(await this.features.access?.isRootForAuthorization(userId)),
    });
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
  async projects(userId:string){
    const root=Boolean(await this.features.access?.isRootForAuthorization(userId));const shared=await this.features.access?.sharedResources(userId,'projects')||[];
    const projects=await this.configuration.projects(userId,shared,root);
    const available=await Promise.all(projects.map(async project=>{
      try{if(!(await stat(project.local_path)).isDirectory()||!await this.activeProjectPath(project.local_path))return null;}catch{return null;}
      return {...project,system_project:await this.systemProjectForPath(project.local_path)};
    }));
    return available.filter((project):project is NonNullable<typeof project>=>project!==null);
  }
  async executionProjects(userId:string){return this.projects(userId);}
  private descriptionImages(cardId:string):Promise<CodexPromptImage[]>{return cardPromptImages(this.db,cardId);}
  projectDirectories(input?:string){return listPromptProjectDirectories(input);}
  createProjectDirectory(body:Payload){return createPromptProjectDirectory(body);}
  private localPath(value:unknown,createIfMissing=false){return resolvePromptLocalPath(value,createIfMissing);}
  private async generatedProductPath(id:string,name:string):Promise<string>{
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
      return fail('Não foi possível validar o scaffold do produto.',409);
    }
  }
  async createProject(userId:string,body:Payload){
    const productId=body.product_id;
    if(typeof productId!=='string'||Object.keys(body).some(key=>!['product_id','name'].includes(key)))fail('Todo projeto novo precisa ser criado a partir de um produto Core em products/.');
    const name=promptProjectName(body.name,fail),localPath=await this.generatedProductPath(productId as string,name);
    return this.configuration.createProject(userId,{name,localPath,internal:false},true);
  }
  deleteProject(userId:string,id:string){
    return this.configuration.deleteProject(userId,id,async path=>{
      const systemProject=await this.systemProjectForPath(path);
      if(systemProject)fail(`${systemProject} é parte fixa do pacote Orbit e não pode ser removido.`,409);
    });
  }
  async updateBoard(boardId:string,userId:string,body:Payload){
    await this.features.member(boardId,userId);
    return this.configuration.updateBoard(boardId,userId,body);
  }
  private async card(cardId:string,userId:string):Promise<{boardId:string;card:CardContext}>{
    const boardId=await this.features.cardBoard(cardId,userId);
    const card=await this.db.one<CardContext>('SELECT c.id,b.workspace_id,c.archived_at,l.archived_at AS list_archived_at,c.card_revision,c.title,c.description,c.ai_project_id,c.ai_model,c.ai_effort,c.ai_execution_mode,b.ai_default_project_id,b.ai_default_model,b.ai_default_effort,p.ai_default_model AS project_ai_default_model,p.ai_default_effort AS project_ai_default_effort,u.ai_default_model AS user_ai_default_model,u.ai_default_effort AS user_ai_default_effort FROM cards c JOIN lists l ON l.id=c.list_id JOIN boards b ON b.id=l.board_id JOIN users u ON u.id=$2 LEFT JOIN ai_projects p ON p.id=COALESCE(c.ai_project_id,b.ai_default_project_id) WHERE c.id=$1',[cardId,userId]);
    if(!card)fail('Cartão não encontrado.',404);return {boardId,card:card as CardContext};
  }
  private assertCardActive(card:CardContext){if(card.archived_at||card.list_archived_at)fail('Cartões arquivados não podem iniciar ou continuar execuções de IA. Reative e reconcilie a demanda antes de executar.',409)}
  async settingsForCard(cardId:string,userId:string){return effectiveCardPromptSettings((await this.card(cardId,userId)).card);}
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
    return requireCommentPromptSettings(await this.settingsForCard(cardId,userId),fail);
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
    void this.commentQueue.drain(cardId).catch((error:unknown)=>console.error('Não foi possível processar a fila de comentários do GPT.',error));
  }
  private queuePaused(userId:string){return this.commentQueue.paused(userId);}
  async updateCard(cardId:string,userId:string,body:Payload){
    const {boardId,card}=await this.card(cardId,userId);
    this.assertCardActive(card);
    const updated=await this.configuration.updateCard(cardId,boardId,userId,body);
    await this.features.record(userId,boardId,cardId,'prompt_session','configurou a sessão de prompt');
    return updated;
  }
  async runs(cardId:string,userId:string){await this.card(cardId,userId);return cardPromptHistory(this.db,cardId);}
  toolDiagnostics(userId:string){return cardPromptToolDiagnostics(this.db,userId);}
  async cancelRun(cardId:string,runId:string,userId:string){
    const context=await this.card(cardId,userId);const id=promptUuid(runId,'Execução',fail);
    const cancelled=await cancelCardPrompt(this.db,cardId,id,fail);
    this.events.promptProgress(context.boardId,cardId,{runId:id,status:'cancelled',message:'Execução cancelada.'});
    return cancelled;
  }
  async answerRun(cardId:string,runId:string,userId:string,body:Payload){
    if(String(orbitContextRuntime)==='prod')this.assertLocalCardAiUnavailable();
    await this.card(cardId,userId);
    assertOrbitFields(body,orbitArchitecture.promptRunAnswer);
    const id=promptUuid(runId,'Execução',fail);
    const {instruction,run}=await pendingCardPromptAnswer(this.db,{cardId,runId:id,userId,answer:body.answer,reject:fail});
    return this.execute(cardId,userId,{instruction},undefined,run);
  }
  waitingAnswers(userId:string){return waitingCardPromptAnswers(this.db,userId);}
  async execute(cardId:string,userId:string,body:Payload={},commentReply?:CommentReply,resume?:{id:string;project_id:string;model:string;effort:Effort;codex_session_id:string|null;output:string;multiple_agents?:boolean;checkout_request?:IsolatedCheckoutRequest|null}){
    if(String(orbitContextRuntime)==='prod')this.assertLocalCardAiUnavailable();
    assertOrbitFields(body,orbitArchitecture.promptRunExecute);
    if(body.multiple_agents!==undefined&&typeof body.multiple_agents!=='boolean')fail('A opção de múltiplos agentes precisa ser booleana.');
    const multipleAgents=promptRunMultipleAgents(body,commentReply,resume);
    const context=await this.card(cardId,userId);const card=context.card;
    const requestKey=cardPromptRequestKey(body.request_key,commentReply?.comment_id,fail);
    const previous=await replayCardPrompt(this.db,cardId,userId,requestKey,Boolean(resume),fail);
    if(previous)return previous;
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
    let continuing=Boolean(resume?.codex_session_id);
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
    const collectContext=async(captured=false,approvedRoot?:string,observationRunId?:string):Promise<{sources:ContextSource[];configuration:ReturnType<typeof contextJson>;assemblyPolicy:string;prompt:string}>=>observeContextResolution(this.db,{projectId:currentProject.id,queue:'card_ai_runs',cardId,cardRevision:card.card_revision,runId:observationRunId},async()=>{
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
      const checklists=captured?checklistRows:await this.db.query<PromptChecklistRow>(`SELECT cl.title AS checklist_title,ci.text AS item_text,ci.completed FROM checklists cl LEFT JOIN checklist_items ci ON ci.checklist_id=cl.id WHERE cl.card_id=$1 ORDER BY cl.position,cl.id,ci.position,ci.id`,[cardId]);
      const linked=captured?selectedLinkedCards:await linkedCardContexts(this.db,cardId,userId);
      const configured=captured?configuredScope:await this.db.one<{context:{write_scope?:string[]};permissions:string[]}>('SELECT context,permissions FROM card_execution_configs WHERE card_id=$1',[cardId]);
      const conversation=captured?conversationRows:commentReply?await this.db.query<PromptConversationRow>(`SELECT COALESCE(c.author_label,u.name) AS author_name,c.body FROM comments c JOIN users u ON u.id=c.author_id WHERE c.card_id=$1 ORDER BY c.created_at ASC,c.id ASC`,[cardId]):[];
      const images=captured?promptImages:await this.descriptionImages(cardId);
      if(!captured&&commentReply){const extra=await this.db.query<{name:string;mime_type:string;data:Buffer}>("SELECT name,mime_type,data FROM comment_attachments WHERE comment_id=$1 AND kind='file' AND mime_type IN ('image/png','image/jpeg','image/webp','image/gif','image/avif') AND data IS NOT NULL ORDER BY created_at,id LIMIT 10",[commentReply.comment_id]);images.push(...extra.map(row=>({name:row.name,mimeType:row.mime_type,data:row.data})));}
      const material={scope,card:activeCard,workspaceId:card.workspace_id??null,architecture:orbitArchitecturePrompt,
        guidance:{executionGuidance,delegationGuidance,summaryInstruction,developmentGuidance:observedDevelopmentGuidance},
        configured:configured??null,skillConfig:skillConfig??null,skills:skills??null,projectInternal:projectFlags.is_internal_orbit??false,
        linked,checklists,conversation,images,additional,previousQuestion:resume?.output??null,resuming:Boolean(resume),
        questionMode,model,effort,multipleAgents,projectChecks};
      const sources=cardPromptSources(material,this.pluginRegistry,Boolean(compilerPolicy),{redact});
      if(compilerPolicy){
        const compiled=await compileCardPromptContext({material,resourceSecurity:{redactContext},sources,compilerPolicy,readCompilerPolicy:contextCompilerPolicyFromHost,readBridgePolicy:readPromptBridgePolicy,turn:compilationTurn,bridgePolicy,
          retrieve:async()=>knowledgePolicy?prepareProjectKnowledge({redactText:redactContext,knowledgeRuntime,projects:this.projectRegistry!,project:selectedProject,user:userId,scope:{...scope,runId:observationRunId??scope.runId},permissions:configured?.permissions??[],compilerPolicy,policy:knowledgePolicy,card:activeCard,db:this.db,semanticSelection}):null,
          memory:()=>retrieveOperationalMemory(this.db,scope,memorySelection)});
        semanticSelection=compiled.semanticSelection;bridgePolicy=compiled.bridgePolicy;
        return {sources:compiled.sources,configuration:bridgeConfiguration({...promptConfiguration(),...compiled.configuration},bridgePolicy),assemblyPolicy:compilerPolicy.id,prompt:compiled.prompt};
      }
      if(bridgePolicy===undefined)bridgePolicy=contextBridgePolicyFromHost(undefined);
      return {sources,configuration:promptConfiguration(),assemblyPolicy:'orbit-prompt-sessions/1',prompt};
    });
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
          if(!sharedPromptCompilationMatches(contextRecord.manifest.configuration.contextCompilation,current.configuration.contextCompilation)){
            await contextRepository.observe(contextRecord.id,{phase:'resume_rejected',compatibility:{status:'changed',changes:['compilation:shared_material'],reasons:['A política ou o material compartilhado da compilação mudou.']}});
            fail('A compilação da pergunta mudou; prepare uma nova execução.',409);
          }
        }
        parentCurrent.configuration={...parentCurrent.configuration,sessionBinding:contextRecord.manifest.configuration.sessionBinding??null,...(compilerPolicy?{contextCompilation:contextRecord.manifest.configuration.contextCompilation}: {})};
        const resumeCompatibility=compareContextManifest(contextRecord.manifest,parentCurrent);
        if(resumeCompatibility.status!=='compatible'){await contextRepository.observe(contextRecord.id,{phase:'resume_rejected',compatibility:resumeCompatibility});fail('O contexto da pergunta mudou; a sessão não pode ser retomada silenciosamente.',409);}
      }
    }
    const admission=await admitCardPrompt(this.db,{
      cardId,cardRevision:card.card_revision,projectId:currentProject.id,userId,workerId:this.workerId,
      model:model as string,effort:effort as string,prompt,source:commentReply?'comment':'description',multipleAgents,
      checkoutRequest,requestKey:typeof requestKey==='string'?requestKey:undefined,resume,reject:fail,
      capture:traceEnabled&&preparedContext?async(client,runId)=>{
        const manifest=manifestForExecution(identityFor(runId),preparedContext!,technicalBefore!);
        contextRecord=await contextRepository.store(client,manifest,contextRecord?{parentId:contextRecord.id}:{});
      }:undefined,
    });
    if(admission.kind==='replayed')return admission.run;
    const run={id:admission.id};
    void runCardPromptExecution({
      host:{db:this.db,workerId:this.workerId,codex:this.codex,events:this.events,features:this.features,operations:this.executionHost,runs:new CardPromptRunRepository(this.db,run.id,this.workerId),
        projectRegistry:this.projectRegistry,pluginRegistry:this.pluginRegistry,readCard:()=>this.card(cardId,userId),
        queuePaused:()=>this.queuePaused(userId),quota:()=>this.quota(),localPath:value=>this.localPath(value),errorMessage,
        assertCardActive:async()=>this.assertCardActive((await this.card(cardId,userId)).card),
        suggestImpact:impact=>this.layouts?.suggestAiImpact(cardId,userId,context.boardId,impact)??Promise.resolve(),},
      runId:run.id,userId,boardId:context.boardId,card,projectId:currentProject.id,projectName:currentProject.name,localPath,
      model:model as string,effort:effort as string,multipleAgents,initialQuestion,questionMode,promptImages,writeScope,projectChecks,summaryLineLimit,checkoutRequest,commentReply,resume,
      context:{traceEnabled,repository:contextRepository,record:contextRecord,compilerPolicy,bridgePolicy,collect:collectContext,identityFor,
        preparePrompt:continued=>{continuing=continued;prompt=compilerPolicy?preparedContext!.prompt:redact(makePrompt());return prompt;},
        setPrompt:value=>{prompt=value;}},
    }).catch(error=>console.error('Não foi possível finalizar a execução de prompt.',error));
    return {id:run.id,project_id:currentProject.id,model,effort,multiple_agents:multipleAgents,status:'queued' as const};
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
