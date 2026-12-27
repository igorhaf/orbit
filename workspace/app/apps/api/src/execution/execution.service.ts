import {KNOWLEDGE_SEMANTIC_ADVISER,type KnowledgeSemanticAdviser} from './knowledge-semantic-port';
import {newOperationalMemorySelection,operationalMemorySelection} from '../application/operational-memory';
import {discoveryCategories} from './discovery-journal-contract';
import {inspectKnowledgeGraph,KnowledgeGraphSourceUnavailable,knowledgePolicyForManifest,semanticSelectionForManifest,prepareKnowledgeCandidates,searchAuthorizedHistoricalKnowledge,reviewedAgentKnowledge,withAgentKnowledgeSource} from './knowledge-host';
import {HistoricalKnowledgeUnavailable} from '../ports/knowledge-record-access';
import {historicalKnowledgeRequest} from './knowledge-history-contract';
import {compareKnowledgeSelection,knowledgeComparisonBaselines,priorKnowledgeReview,reviewedKnowledgeProvenance} from './knowledge-consistency';
import {contextRetentionPolicy} from './context-retention';
import {contextCompactionForManifest} from '../application/context-compactor';
import type {KnowledgeRetrievalPolicy} from '../application/knowledge-retrieval';
import type {OpenedContextBridge} from '../ports/execution-context-host';
import type {ContextBridgeExecutorHandle} from './types';
import {ContextManifestRepository,compareContextManifest,ContextManifest,createContextManifest,hashContextText,hashContextValue,assertContextManifestIntegrity,type ContextObject} from './context-manifest';
import {assertExecutionDecision,executionDecision,revalidateExecutionConfiguration} from './execution-decision';
import {AGENT_SEMANTIC_SUGGESTER,principalAgentHistorySql,resolveExecutionAgent,authorizedRecoverySpecialist,specialistRecoveryResolution,type AgentHistory,type AgentResolutionReceipt,type AgentSemanticSuggester} from './agent-resolution';
import {agentResolutionPolicy} from './agent-resolution-policy';
import {applyRecoveryGuidance,capturedRecoveryAttempt,diagnoseRecoveryFailure,planExecutionRecovery,projectRecoveryPolicy,recoveryDiagnostic,type RecoveryAttempt,type RecoveryDiagnostic,type RecoveryPolicy} from './execution-recovery';
import {MODEL_CATALOG,modelRoutingPolicy,resolveExecutionModel,priorModelCapacityEvidence,type ModelCatalog,type ModelRoutingReceipt,type ModelHistory,type ModelCapacityAttempt} from './model-router';
import {capturedTokenBudget,planTokenBudget,recordedPromptBudgetHistorySql,revisionBudgetHistory,type TokenBudgetPlan,type ExecutionUsage} from './token-budget';
import {executionContextIdentity,manifestForExecution,relevantPluginSources,currentContext,verifyRunContext,finalRunContext,contextManifestDto,contextJson} from './context-runtime';
import type {IsolatedCheckoutRequest} from '../ports/execution-run-store';
import type {Project} from './project-registry';
import {orbitContextRuntime} from '../runtime-identity';
import {relative,resolve} from 'node:path';
import {createReadStream} from 'node:fs';
import {realpath} from 'node:fs/promises';
import {isIsolatedLocalTool,isRemoteLocalToolAction,verifyLocalToolReceipt,localToolFailureOutput} from './local-tool-contract';
import {isDeepStrictEqual} from 'node:util';
import type {PoolClient} from 'pg';
import type {WorkspaceWriteLease} from '../ports/workspace-write-lease';
import {developmentDemand,type DevelopmentFacetSnapshot} from '../domain/development-facet';
import {CARD_EXECUTION_GUARD,type CardExecutionGuard} from '../ports/card-layouts';
import {validateProjectChecks} from '../domain/project-check-policy';
import {validateWriteScope} from '../domain/write-scope';
import {HttpException,Inject,Injectable,OnModuleInit,OnModuleDestroy,Optional} from '@nestjs/common';
import {createHash,randomUUID} from 'node:crypto';
import {DATABASE_PORT,type DatabasePort} from '../database-port';
import {EXECUTION_FEATURES,type ExecutionFeaturePort} from '../ports/features';
import {isId} from '../domain/identifiers';
import {ProjectRegistry,stringList} from './project-registry';
import type {ContextCompilerPolicy} from './context-compiler';
import {ContextBuilder} from './context-builder';
import {PLUGIN_REGISTRY,type ExecutorRegistryPort,type PluginRegistryPort} from '../ports/plugin-registry';
import {BOARD_CHANGE_PUBLISHER,EXECUTION_HOST_OPERATIONS,EXECUTOR_COMPOSITION,type BoardChangePublisher,type ExecutorComposition,type ExecutionHostOperations,type TechnicalContextState} from './host-operations';
import {contextDeliveryDescriptor,prepareContextDelivery,codexExecutionEnvelope} from './context-delivery';
import {canExecuteCodeLocally} from '../domain/runtime-capabilities';
import type {Run,RunStore,WorkspaceRunStore,WorkspaceRun,WorkspaceRunInput} from '../ports/execution-run-store';
import {emptyConfig,ExecutionConfig,ExecutionInput,ExecutionResult,permissions} from './types';
import {validateConfig,ExecutionConfigurationFieldError} from '../domain/execution-configuration';
import {PLUGIN_NOTIFICATION_PUBLISHER,type PluginNotificationPublisher} from '../ports/notification-delivery';
import {assertForgeExecutor,forgeRunDispatchDigest,validateWorkspaceRunInput,ForgeRunDispatch} from './forge-run-contract';

function assertIsolatedChecksForEnqueue(value:unknown){if(validateProjectChecks(value).length)throw new Error('Verificações requerem provisionamento seguro antes de executar em worktree isolada.');}

function assertExecutionWriteScope(config:ExecutionConfig){
  try{
    const scope=validateWriteScope(config.context.write_scope);
    if(scope.length&&!scope.some(path=>path.includes('\0')))return;
  }catch{/* Report an invalid or missing scope consistently. */}
  throw new HttpException('Configure um escopo de escrita válido e não vazio antes de executar.',409);
}

type ForgeRemoteMetadata={dispatch_digest?:string;synced_log_count?:number;synced_log_id?:string;[key:string]:unknown};
type RunMetadata={forge_remote?:ForgeRemoteMetadata;[key:string]:unknown};
type ForgeRunStatus={id?:unknown;status?:unknown;stage?:unknown;logs?:unknown;logsCursor?:unknown;logsHasMore?:unknown;output?:unknown;error?:unknown;started_at?:unknown;finished_at?:unknown};
export function matchesAuthorizedCardSnapshot(snapshot:{id?:string;title?:string;card_revision?:number}|undefined, card:{id:string;title:string}, revision:unknown,redact:(value:string)=>string){
  return !!snapshot && snapshot.id===card.id && snapshot.card_revision===revision && typeof snapshot.title==='string' && snapshot.title===redact(card.title);
}
type AuthorizedCardRun={id:string;card_id:string;project_id:string;user_id:string;status:string;cancel_requested:boolean;card_revision:number;metadata:RunMetadata;input:{config:ExecutionConfig;context_manifest_id?:string;selected_model?:string|null;execution_decision?:unknown;card?:{id?:string;title?:string;card_revision?:number};development_facet?:DevelopmentFacetSnapshot;execution_snapshots?:Record<string,unknown>}};

/** Optional host contributions keep execution independent of particular plugins. */
export const EXECUTION_SNAPSHOT_CONTRIBUTORS='ORBIT_EXECUTION_SNAPSHOT_CONTRIBUTORS';
export type ExecutionSnapshotContributor={id:string;capture:(client:PoolClient,cardId:string)=>Promise<unknown>;verify:(cardId:string,snapshot:unknown)=>Promise<void>};

@Injectable()
export class CardExecutionService implements OnModuleInit,OnModuleDestroy {
  readonly contextManifests:ContextManifestRepository;readonly executors:ExecutorRegistryPort;readonly plugins:PluginRegistryPort;readonly runs:RunStore;readonly workspaceRuns:WorkspaceRunStore;readonly context:ContextBuilder;
  private timer?:ReturnType<typeof setInterval>;private active=false;private stopping=false;private nextRecoveryPollAt=0;
  private controllers=new Map<string,AbortController>();
  private workspaceRunControllers=new Map<string,AbortController>();
  private remoteContextBridges=new Map<string,{actorId:string;dispatchDigest:string;owner:string;bridge:OpenedContextBridge;controller:AbortController;expiry:ReturnType<typeof setTimeout>}>();
  private notifications:PluginNotificationPublisher;
  constructor(@Inject(DATABASE_PORT) private db:DatabasePort,@Inject(EXECUTION_FEATURES) private features:ExecutionFeaturePort,@Inject(ProjectRegistry) private projects:ProjectRegistry,@Inject(BOARD_CHANGE_PUBLISHER) private events:BoardChangePublisher,@Inject(PLUGIN_REGISTRY) plugins:PluginRegistryPort,@Inject(EXECUTION_HOST_OPERATIONS) private hostOperations:ExecutionHostOperations,@Optional() @Inject(PLUGIN_NOTIFICATION_PUBLISHER) notifications?:PluginNotificationPublisher,@Optional() @Inject(CARD_EXECUTION_GUARD) private layouts?:CardExecutionGuard,@Optional() @Inject(EXECUTION_SNAPSHOT_CONTRIBUTORS) private snapshotContributors?:ExecutionSnapshotContributor[],@Optional() @Inject(AGENT_SEMANTIC_SUGGESTER) private semanticAgentSuggester?:AgentSemanticSuggester,@Optional() @Inject(MODEL_CATALOG) private modelCatalog?:ModelCatalog,@Optional() @Inject(EXECUTOR_COMPOSITION) executorComposition?:ExecutorComposition,@Optional() @Inject(KNOWLEDGE_SEMANTIC_ADVISER) private knowledgeSemanticAdviser?:KnowledgeSemanticAdviser){
    this.plugins=plugins;this.contextManifests=new ContextManifestRepository(db);
    this.notifications=notifications||this.hostOperations.notificationPublisher;
    this.runs=this.hostOperations.runs;this.workspaceRuns=this.hostOperations.workspaceRuns;this.context=new ContextBuilder(db,projects,this.hostOperations.knowledgeRuntime,this.hostOperations.operationalMemory,this.hostOperations.cardContexts,this.hostOperations.currentCompilerPolicy,this.hostOperations.contextObservations,this.hostOperations.resourceSecurity);
    this.executors=(executorComposition??this.hostOperations.composeExecutors)(this.plugins,this.notifications);
    this.hostOperations.registerLocalTools(this.plugins);
  }
  private async captureExecutionSnapshots(client:PoolClient,runId:string,cardId:string){
    if(!this.snapshotContributors?.length)return;
    const snapshots:Record<string,unknown>={};
    for(const contributor of this.snapshotContributors){
      if(!/^[a-z][a-z0-9_-]{1,60}$/.test(contributor.id)||Object.hasOwn(snapshots,contributor.id))throw new Error('Contribuição de snapshot de execução inválida.');
      snapshots[contributor.id]=await contributor.capture(client,cardId);
    }
    await client.query("UPDATE card_runs SET input=input||jsonb_build_object('execution_snapshots',$2::jsonb) WHERE id=$1",[runId,JSON.stringify(snapshots)]);
  }
  private async verifyExecutionSnapshots(cardId:string,snapshots?:Record<string,unknown>){
    if(!snapshots)return;
    if(typeof snapshots!=='object'||Array.isArray(snapshots))throw new HttpException('Snapshots de execução inválidos.',409);
    const contributors=new Map((this.snapshotContributors??[]).map(item=>[item.id,item]));
    for(const [id,value] of Object.entries(snapshots)){
      const contributor=contributors.get(id);
      if(!contributor)throw new HttpException('Contribuição de snapshot indisponível para esta execução.',409);
      await contributor.verify(cardId,value);
    }
  }
  onModuleInit(){
    if(!canExecuteCodeLocally(orbitContextRuntime)&&String(orbitContextRuntime)!=='prod')return;
    this.timer=setInterval(()=>void this.tick(),2000);this.timer.unref();
  }
  onModuleDestroy(){this.stopping=true;if(this.timer)clearInterval(this.timer);for(const controller of this.controllers.values())controller.abort();for(const controller of this.workspaceRunControllers.values())controller.abort();for(const id of this.remoteContextBridges.keys())void this.closeRemoteContextBridge(id,'host_shutdown').catch(()=>undefined)}
  async card(id:string,user:string,requireActive=false,allowArchivedHistory=false){await this.features.cardBoard(id,user,{allowArchivedHistory});const row=await this.db.one<{archived_at:Date|null;list_archived_at:Date|null;id:string;title:string;description:string;board_id:string;workspace_id?:string;card_revision:number}>('SELECT c.*,l.board_id,l.archived_at AS list_archived_at,b.workspace_id FROM cards c JOIN lists l ON l.id=c.list_id JOIN boards b ON b.id=l.board_id WHERE c.id=$1 AND NOT EXISTS(SELECT 1 FROM vault_items WHERE card_id=c.id)',[id]);if(!row)throw new HttpException('Cartões no cofre não possuem execução.',409);if(requireActive&&(row.archived_at||row.list_archived_at))throw new HttpException('Cartões arquivados não podem ser executados. Reative e reconcilie a demanda antes de executar.',409);return row}
  async config(id:string,client?:PoolClient):Promise<ExecutionConfig>{const sql='SELECT * FROM card_execution_configs WHERE card_id=$1',row=client?(await client.query(sql,[id])).rows[0]:await this.db.one(sql,[id]);try{return row?validateConfig(Object.fromEntries(Object.keys(emptyConfig()).map(key=>[key,row[key]]))):emptyConfig()}catch(error){if(error instanceof ExecutionConfigurationFieldError)throw new HttpException(error.plain?error.message:{message:error.message},400);throw error}}
  async catalog(user:string,id?:string,boardId?:string,includeContext=false){
    if(id&&!isId(id))throw new HttpException('Projeto inválido.',400);
    if(boardId){if(!isId(boardId))throw new HttpException('Quadro inválido.',400);await this.features.member(boardId,user);}
    const project=id?await this.projects.get(id,user):null;
    const granted=new Set(await this.features.access?.effective(user)??[]);
    const validProject=!project||!(project.contextWarnings??project.warnings).length;
    const ceiling=project&&validProject?stringList(project.config.permissions,'permissions'):[];
    const allowed=new Set<string>(validProject?permissions.filter(permission=>(granted.has('*')||granted.has(permission))&&(!project||(ceiling.length?ceiling:['filesystem.read','process.execute']).includes(permission))):[]);
    const availablePlugins=validProject?this.plugins.discover([...allowed],project?stringList(project.config.plugins,'plugins'):undefined).map(plugin=>String(orbitContextRuntime)==='prod'&&plugin.id==='local-tools'?{...plugin,actions:plugin.actions.filter(action=>isRemoteLocalToolAction(action.id))}:plugin):[];
    const executors=this.executors.catalog()
      .filter(executor=>(executor.id!=='codex'||this.plugins.isEnabled('ai'))&&(executor.id!=='plugin'||availablePlugins.some(plugin=>plugin.actions.length)))
      .map(executor=>({...executor,actions:validProject?executor.actions.filter(action=>action.permissions.every(permission=>allowed.has(permission))):[]}))
      .filter(executor=>executor.actions.length);
    let contextRegistry:ReturnType<ProjectRegistry['contextCatalog']>|null=null;
    let knowledge:Awaited<ReturnType<typeof inspectKnowledgeGraph>>|null=null;
    if(project&&validProject){
      const workspaceId=includeContext&&boardId?(await this.db.one<{workspace_id:string}>('SELECT workspace_id FROM boards WHERE id=$1',[boardId]))?.workspace_id??null:null;
      if(includeContext&&!allowed.has('filesystem.read'))throw new HttpException('Sem permissão para consultar fontes do projeto.',403);
      const git=includeContext?(await this.hostOperations.contextTechnicalState(project.root)).git:undefined;
      const readCatalog=()=>this.projects.contextCatalog(project,user,[...allowed],{workspaceId},git);
      contextRegistry=allowed.has('filesystem.read')?await this.hostOperations.contextObservations.catalog({projectId:project.id},readCatalog):readCatalog();
      if(includeContext)knowledge=await inspectKnowledgeGraph({redactText:this.hostOperations.resourceSecurity.redactContext,projects:this.projects,project,user,workspaceId,permissions:[...allowed]});
    }else if(includeContext)throw new HttpException('Selecione um projeto com configuração válida.',409);
    const resources=contextRegistry?.resources.map(({resource})=>{
      const profile=resource.agentProfile;
      if(!profile)return resource;
      const authorizedActions=executors.filter(executor=>!profile.executor||executor.id===profile.executor).flatMap(executor=>executor.actions
        .filter(action=>(!profile.action||action.id===profile.action)&&action.permissions.every(permission=>profile.permissions.includes(permission)))
        .map(action=>({executor:executor.id,action:action.id,permissions:action.permissions})));
      return {...resource,authorizedActions};
    })??[];
    return {projects:await this.projects.list(user),project:project?{id:project.id,name:project.name,config:project.config,resources,warnings:project.warnings,...(includeContext?{contextRegistry,knowledge,retention:contextRetentionPolicy}: {})}:null,agentResolution:agentResolutionPolicy(project?.contextWarnings?.length?{}:project?.config??{},boardId),executors,plugins:availablePlugins,permissions:[...allowed]};
  }
  private async authorizedKnowledgeContext(id:string,user:string,allowArchivedHistory=false){
    const card=await this.card(id,user,false,allowArchivedHistory),config=await this.config(id);
    if(!config.project_id)throw new HttpException('Selecione um projeto.',409);
    const project=await this.projects.get(config.project_id,user);
    if((project.contextWarnings??project.warnings).length)throw new HttpException('Corrija a configuração do projeto antes de consultar o conhecimento.',409);
    const permitted=stringList(project.config.permissions,'permissions'),ceiling=permitted.length?permitted:['filesystem.read','process.execute'];
    const agent=config.agent?await this.projects.document(project,'agents',config.agent):null;
    const agentPermissions=stringList(agent?.metadata.permissions,'permissions');
    const granted=new Set(await this.features.access?.effective(user)??[]);
    if(config.permissions.some(permission=>!ceiling.includes(permission)||agentPermissions.length&&!agentPermissions.includes(permission)||!granted.has('*')&&!granted.has(permission)))throw new HttpException('As permissões da demanda requerem reconciliação.',409);
    return {card,config,project};
  }
  async knowledgeImpact(id:string,user:string,sourceId?:string){
    if(!isId(id)||sourceId!==undefined&&(typeof sourceId!=='string'||!sourceId.length||sourceId.length>2048))throw new HttpException('Consulta de conhecimento inválida.',400);
    const {card,config,project}=await this.authorizedKnowledgeContext(id,user);
    let result:Awaited<ReturnType<typeof inspectKnowledgeGraph>>;
    try{result=await inspectKnowledgeGraph({redactText:this.hostOperations.resourceSecurity.redactContext,projects:this.projects,project,user,workspaceId:card.workspace_id,permissions:config.permissions,demand:{cardId:card.id,cardRevision:card.card_revision}},sourceId)}
    catch(error){if(error instanceof KnowledgeGraphSourceUnavailable)throw new HttpException(error.message,404);throw error}
    const current=await this.card(id,user);
    if(current.workspace_id!==card.workspace_id||hashContextValue(await this.config(id))!==hashContextValue(config))throw new HttpException('A configuração da demanda mudou durante a consulta.',409);
    return result;
  }
  async knowledgeHistory(id:string,user:string,body:unknown){
    if(!isId(id)||!body||typeof body!=='object'||Array.isArray(body))throw new HttpException('Consulta histórica inválida.',400);
    const input=body as Record<string,unknown>;
    if(Object.keys(input).some(key=>!['reference','revision','digest','query','limit','run_id','queue'].includes(key))||
       input.run_id!==undefined&&(typeof input.run_id!=='string'||!isId(input.run_id)||input.revision!==undefined||input.digest!==undefined)||
       input.queue!==undefined&&(input.run_id===undefined||typeof input.queue!=='string'||!['card_runs','card_ai_runs'].includes(input.queue)))throw new HttpException('Consulta histórica inválida.',400);
    if(!this.features.access||!await this.features.access.has(user,'execution.read'))throw new HttpException('Sem permissão para consultar execuções.',403);
    const {card,config,project}=await this.authorizedKnowledgeContext(id,user,true);
    const {run_id:runId,queue:requestedQueue,...selector}=input;
    let execution: {queue:'card_runs'|'card_ai_runs';runId:string;manifestId:string;manifestHash:string;cardRevision:number;commit:string|null;recordHash:string}|undefined;
    if(typeof runId==='string'){
      const queue=requestedQueue==='card_ai_runs'?'card_ai_runs':'card_runs';
      const run=await this.db.one<{user_id:string;project_id:string;card_id:string;card_revision:number}>(`SELECT user_id,project_id,card_id,card_revision FROM ${queue} WHERE id=$1`,[runId]);
      if(!run||run.user_id!==user||run.project_id!==project.id||run.card_id!==id)throw new HttpException('Execução histórica indisponível.',404);
      const record=await this.contextManifests.latest(queue,runId);
      if(!record)throw new HttpException('Manifesto histórico indisponível.',404);
      const {manifest}=record,identity=manifest.identity;assertContextManifestIntegrity(manifest);
      if(identity.runtimeId!==orbitContextRuntime||identity.projectId!==project.id||identity.actorId!==user||identity.cardId!==id||identity.workspaceId!==(card.workspace_id??null)||identity.cardRevision!==run.card_revision)throw new HttpException('Contexto histórico fora do escopo autorizado.',403);
      const source=manifest.sources.find(item=>item.type==='knowledge_record'&&item.provenance?.knowledgeRecordReference===selector.reference);
      const digest=source?.provenance?.knowledgeRecordDigest,recordHash=source?.provenance?.rawHash;
      if(typeof digest!=='string'||typeof recordHash!=='string')throw new HttpException('A execução não capturou este registro de conhecimento.',404);
      selector.digest=digest;
      execution={queue,runId,manifestId:record.id,manifestHash:manifest.integrityHash,cardRevision:run.card_revision,commit:typeof manifest.git?.baseCommit==='string'?manifest.git.baseCommit:null,recordHash};
    }
    const request={...selector,limit:selector.limit??3};
    if(!historicalKnowledgeRequest(request))throw new HttpException('Informe uma revisão, digest ou execução histórica e os termos da consulta.',400);
    let result:Awaited<ReturnType<typeof searchAuthorizedHistoricalKnowledge>>;
    try{result=await searchAuthorizedHistoricalKnowledge({redactText:this.hostOperations.resourceSecurity.redactContext,projects:this.projects,project,user,workspaceId:card.workspace_id,permissions:config.permissions,demand:{cardId:id,cardRevision:card.card_revision}},request)}
    catch(error){if(error instanceof HistoricalKnowledgeUnavailable)throw new HttpException(error.message,404);throw error}
    const current=await this.authorizedKnowledgeContext(id,user,true);
    if(!await this.features.access.has(user,'execution.read'))throw new HttpException('Sem permissão para consultar execuções.',403);
    if(current.card.card_revision!==card.card_revision||current.card.workspace_id!==card.workspace_id||current.project.id!==project.id||hashContextValue(current.config)!==hashContextValue(config)||hashContextValue(current.project.config)!==hashContextValue(project.config))throw new HttpException('A demanda mudou durante a consulta.',409);
    if(execution){
      const captured=await this.contextManifests.latest(execution.queue,execution.runId);
      if(result.recordHash!==execution.recordHash||captured?.id!==execution.manifestId||captured.manifest.integrityHash!==execution.manifestHash)throw new HttpException('A evidência histórica da execução mudou.',409);
    }
    return {...result,execution:execution?{queue:execution.queue,runId:execution.runId,manifestId:execution.manifestId,cardRevision:execution.cardRevision,commit:execution.commit}:null};
  }
  /** Inspect exactly the reviewed records selected by the latest successful execution. */
  async knowledgeConsistency(id:string,user:string,runId?:string,includeAdvisory=true){
    if(!isId(id)||runId!==undefined&&!isId(runId))throw new HttpException('Consulta de consistência inválida.',400);
    const {card,config,project}=await this.authorizedKnowledgeContext(id,user);
    const run=await this.db.one<{id:string;project_id:string;user_id:string;card_revision:number;development_facet:DevelopmentFacetSnapshot}>(`SELECT id,project_id,user_id,card_revision,input->'development_facet' AS development_facet
      FROM card_runs WHERE card_id=$1 AND status='success' ORDER BY finished_at DESC NULLS LAST,created_at DESC,id DESC LIMIT 1`,[id]);
    if(!run||runId!==undefined&&run.id!==runId||run.project_id!==project.id||run.user_id!==user||run.card_revision!==card.card_revision)throw new HttpException('A execução não corresponde à demanda e ao projeto vigentes.',409);
    runId=run.id;
    const record=await this.contextManifests.latest('card_runs',runId);
    if(!record)throw new HttpException('A execução não possui manifesto verificável.',409);
    const manifest=record.manifest,identity=manifest.identity;
    if(identity.runtimeId!==orbitContextRuntime||identity.projectId!==project.id||identity.cardId!==id||identity.actorId!==user||identity.workspaceId!==(card.workspace_id??null)||identity.cardRevision!==card.card_revision)throw new HttpException('Contexto fora do escopo autorizado.',403);
    const facet=await this.hostOperations.readDevelopmentSnapshot(id),captured=run.development_facet;
    if(!facet||!captured||!Number.isSafeInteger(captured.revision)||captured.revision<1||facet.content_hash!==captured.content_hash)throw new HttpException('A faceta de Desenvolvimento não corresponde à execução.',409);
    const previous=priorKnowledgeReview(facet.provenance.knowledge_consistency);
    if(facet.revision!==captured.revision&&(!previous||previous.runId!==runId||previous.manifestId!==record.id||previous.manifestHash!==manifest.integrityHash||previous.cardRevision!==card.card_revision||previous.capturedFacetRevision!==captured.revision||previous.reviewedFacetRevision+1!==facet.revision||previous.developmentFacetHash!==facet.content_hash))throw new HttpException('A demanda foi revisada após esta execução.',409);
    const selected=manifest.sources.some(source=>source.type==='knowledge_record');
    const advisoryAllowed=includeAdvisory&&selected&&!!this.knowledgeSemanticAdviser&&process.env.ORBIT_KNOWLEDGE_SEMANTIC_ENABLED==='1'&&process.env.ORBIT_EMBEDDINGS_PROVIDER==='local'&&!!identity.workspaceId&&config.permissions.includes('ai.read')&&Boolean(this.features.access&&await this.features.access.has(user,'ai.read'));
    const current=selected?await prepareKnowledgeCandidates({redactText:this.hostOperations.resourceSecurity.redactContext,projects:this.projects,project,user,workspaceId:card.workspace_id,permissions:config.permissions,comparisonBaselines:knowledgeComparisonBaselines(manifest,previous),...(advisoryAllowed?{comparisonAdvisory:(candidates)=>this.knowledgeSemanticAdviser!(identity,candidates)}:{})}):null;
    const review=compareKnowledgeSelection({manifest,manifestId:record.id,cardRevision:card.card_revision,developmentFacetRevision:facet.revision,developmentFacetHash:facet.content_hash,currentSources:current?.candidates.map(item=>item.source)??[],previous,comparisons:current?.revisionComparisons});
    const latestCard=await this.card(id,user),latestFacet=await this.hostOperations.readDevelopmentSnapshot(id);
    if(latestCard.card_revision!==card.card_revision||latestCard.workspace_id!==card.workspace_id||latestFacet?.revision!==facet.revision||hashContextValue(await this.config(id))!==hashContextValue(config))throw new HttpException('A demanda mudou durante a consulta.',409);
    return {...review,...(current?.revisionAdvisories?.length?{semanticAdvisories:current.revisionAdvisories}:{}),canReconcile:review.status==='changed'&&Boolean(this.features.access&&await this.features.access.boardPermission(card.board_id,user,'boards.write'))};
  }
  /** A reviewed change advances only the technical facet, preserving its content and all historical revisions. */
  async reconcileKnowledgeConsistency(id:string,user:string,body:unknown){
    if(!body||typeof body!=='object'||Array.isArray(body))throw new HttpException('Revisão de conhecimento inválida.',400);
    const input=body as Record<string,unknown>;
    if(Object.keys(input).some(key=>!['run_id','observation_hash','expected_card_revision','expected_development_facet_revision'].includes(key))||typeof input.run_id!=='string'||!isId(input.run_id)||typeof input.observation_hash!=='string'||!/^[a-f0-9]{64}$/.test(input.observation_hash)||![input.expected_card_revision,input.expected_development_facet_revision].every(value=>Number.isSafeInteger(value)&&Number(value)>=1))throw new HttpException('Revisão de conhecimento inválida.',400);
    const card=await this.card(id,user,true);
    if(!this.features.access||!await this.features.access.boardPermission(card.board_id,user,'boards.write'))throw new HttpException('Sem permissão para revisar a demanda.',403);
    const client=await this.db.pool.connect(),key=`pce:${input.observation_hash}`;
    let result:{revision:number;replayed:boolean;changed:boolean};
    try{
      await client.query('BEGIN');
      await client.query('SELECT pg_advisory_xact_lock(hashtext($1))',[id]);
      const locked=(await client.query('SELECT card_revision FROM cards WHERE id=$1 FOR UPDATE',[id])).rows[0];
      if(!locked)throw new HttpException('Cartão não encontrado.',404);
      const existing=(await client.query("SELECT revision,actor_id,provenance FROM card_facet_revisions WHERE card_id=$1 AND facet='development' AND request_key=$2",[id,key])).rows[0];
      if(existing){
        const prior=priorKnowledgeReview(existing.provenance?.knowledge_consistency);
        if(existing.actor_id!==user||!prior||prior.runId!==input.run_id||prior.observationHash!==input.observation_hash||prior.cardRevision!==input.expected_card_revision||prior.reviewedFacetRevision!==input.expected_development_facet_revision)throw new HttpException('Chave de revisão já utilizada.',409);
        result={revision:Number(existing.revision),replayed:true,changed:false};
      }else{
        if(locked.card_revision!==input.expected_card_revision)throw new HttpException('A revisão do cartão mudou.',409);
        if((await client.query("SELECT 1 FROM card_runs WHERE card_id=$1 AND status IN ('queued','running') UNION ALL SELECT 1 FROM card_ai_runs WHERE card_id=$1 AND status IN ('queued','running','waiting_answer') LIMIT 1",[id])).rowCount)throw new HttpException('Aguarde a execução ativa antes de revisar a demanda.',409);
        const review=await this.knowledgeConsistency(id,user,input.run_id,false);
        if(review.observationHash!==input.observation_hash||review.developmentFacetRevision!==input.expected_development_facet_revision)throw new HttpException('A evidência de consistência mudou; atualize a consulta.',409);
        if(review.status==='unavailable')throw new HttpException('Existe conhecimento selecionado indisponível para revisão.',409);
        if(review.status==='current')result={revision:review.developmentFacetRevision,replayed:false,changed:false};
        else{
          if(!review.canReconcile)throw new HttpException('Sem permissão para revisar a demanda.',403);
          const run=(await client.query("SELECT input->'development_facet'->>'revision' AS revision FROM card_runs WHERE id=$1 AND card_id=$2",[input.run_id,id])).rows[0];
          const provenance=reviewedKnowledgeProvenance(review,Number(run.revision));
          const updated=(await client.query(`UPDATE card_facets SET provenance=provenance||$3::jsonb,actor_id=$4,request_key=$5
            WHERE card_id=$1 AND facet='development' AND revision=$2 RETURNING revision`,[id,review.developmentFacetRevision,JSON.stringify({knowledge_consistency:provenance}),user,key])).rows[0];
          if(!updated)throw new HttpException('A faceta de Desenvolvimento mudou.',409);
          result={revision:Number(updated.revision),replayed:false,changed:true};
        }
      }
      await client.query('COMMIT');
    }catch(error){await client.query('ROLLBACK').catch(()=>{});throw error;}finally{client.release();}
    if(result.changed){this.events.boardChanged(card.board_id,'card-knowledge-consistency');await this.features.access.audit(user,'card.knowledge.consistency',id);}
    return {cardId:id,runId:input.run_id,...result};
  }
  async details(id:string,user:string){
    await this.features.cardBoard(id,user,{allowArchivedHistory:true});await this.syncForgeRuns(id,user);
    const config=await this.config(id),runs=await this.hostOperations.runs.history(id);
    const outputs=await this.db.query('SELECT id,run_id,position,type,label,value,created_at FROM card_outputs WHERE card_id=$1 ORDER BY created_at DESC,position',[id]);
    return {execution:config,result:runs[0]?{status:runs[0].status,...runs[0].output,error:runs[0].error,card_revision:runs[0].card_revision,current_card_revision:runs[0].current_card_revision,freshness:runs[0].freshness}:{status:'idle'},runs,outputs};
  }
  async runDetail(id:string,user:string,afterLogId='0'){
    if(!isId(id))throw new HttpException('Run inválido.',400);
    if(!/^\d{1,20}$/.test(afterLogId))throw new HttpException('Cursor de eventos inválido.',400);
    const owner=await this.db.one<{card_id:string}>('SELECT card_id FROM card_runs WHERE id=$1',[id]);if(!owner)throw new HttpException('Run não encontrado.',404);await this.features.cardBoard(owner.card_id,user,{allowArchivedHistory:true});await this.syncForgeRun(id,user);
    const run=await this.hostOperations.runs.detail(id);if(!run)throw new HttpException('Run não encontrado.',404);
    const logs=await this.db.query<{id:string|number;stage:string;message:string;created_at:string}>('SELECT id,stage,message,created_at FROM card_run_logs WHERE run_id=$1 AND id>$2::bigint ORDER BY id LIMIT 500',[id,afterLogId]);
    return {...run,logs,logsCursor:logs.length?String(logs[logs.length-1]!.id):afterLogId,logsHasMore:logs.length===500,outputs:await this.db.query('SELECT id,position,type,label,value,created_at FROM card_outputs WHERE run_id=$1 ORDER BY position',[id])}
  }
  private async syncForgeRuns(cardId:string,user:string){
    if(String(orbitContextRuntime)!=='prod')return;
    const rows=await this.db.query<{id:string}>('SELECT id FROM card_runs WHERE card_id=$1 AND metadata ? \'forge_remote\' ORDER BY created_at DESC LIMIT 10',[cardId]);
    await Promise.all(rows.map(row=>this.syncForgeRun(row.id,user).catch(()=>undefined)));
  }
  private async syncForgeRun(id:string,user:string){
    if(String(orbitContextRuntime)!=='prod')return;
    const local=await this.db.one<{id:string;project_id:string;status:string;stage:string;metadata:RunMetadata;card_id:string}>('SELECT id,project_id,status,stage,metadata,card_id FROM card_runs WHERE id=$1',[id]);
    const remote=local?.metadata?.forge_remote;if(!local||!['queued','running'].includes(local.status)||typeof remote?.dispatch_digest!=='string'||!local.project_id)return;
    const cursor=/^\d{1,20}$/.test(String(remote.synced_log_id||'0'))?String(remote.synced_log_id||'0'):'0';
    const result=await this.hostOperations.callForgeRunGateway({actorId:user,actorEmail:await this.hostOperations.verifiedRunActorEmail(user),projectId:local.project_id,operation:'run_read',sourceRunId:id,afterLogId:cursor},id) as ForgeRunStatus;
    if(result.id!==id||typeof result.status!=='string'||!['queued','running','success','failed','cancelled'].includes(result.status)||typeof result.stage!=='string')return;
    const logs:unknown[]=Array.isArray(result.logs)?result.logs.slice(0,500) as unknown[]:[];
    const client=await this.db.pool.connect();let changed=false;
    try{
      await client.query('SELECT pg_advisory_lock(hashtext($1))',[id]);
      const current=(await client.query<{status:string;stage:string;metadata:RunMetadata}>('SELECT status,stage,metadata FROM card_runs WHERE id=$1 FOR UPDATE',[id])).rows[0];
      if(!current||!['queued','running'].includes(current.status))return;
      const currentCursor=String(current.metadata?.forge_remote?.synced_log_id||'0');
      if(currentCursor!==cursor)return;
      await client.query('BEGIN');
      let nextCursor=cursor;
      for(const item of logs){
        const entry=item&&typeof item==='object'&&!Array.isArray(item)?item as Record<string,unknown>:null;
        if(!entry||typeof entry.id!=='string'&&typeof entry.id!=='number'||typeof entry.stage!=='string'||typeof entry.message!=='string')continue;
        const eventId=String(entry.id);if(!/^\d{1,20}$/.test(eventId)||BigInt(eventId)<=BigInt(nextCursor))continue;
        await client.query('INSERT INTO card_run_logs(run_id,stage,message,created_at) VALUES($1,$2,$3,COALESCE($4::timestamptz,now()))',[id,entry.stage,this.hostOperations.resourceSecurity.redact(entry.message),typeof entry.created_at==='string'?entry.created_at:null]);
        nextCursor=eventId;
      }
      const output=result.output&&typeof result.output==='object'&&!Array.isArray(result.output)?result.output as Record<string,unknown>:null;
      await client.query(`UPDATE card_runs SET status=$2,stage=$3,output=$4::jsonb,error=$5,started_at=COALESCE(started_at,$6::timestamptz),finished_at=$7::timestamptz,heartbeat_at=now(),metadata=jsonb_set(COALESCE(metadata,'{}'::jsonb),'{forge_remote}',COALESCE(metadata->'forge_remote','{}'::jsonb)||$8::jsonb,true) WHERE id=$1`,[id,result.status,result.stage,output?JSON.stringify(output):null,typeof result.error==='string'?this.hostOperations.resourceSecurity.redact(result.error):null,typeof result.started_at==='string'?result.started_at:null,typeof result.finished_at==='string'?result.finished_at:null,JSON.stringify({state:result.status,synced_log_count:Number(current.metadata?.forge_remote?.synced_log_count||0)+logs.length,synced_log_id:nextCursor})]);
      if(result.status==='success'&&Array.isArray(output?.outputs)){
        await client.query('DELETE FROM card_outputs WHERE run_id=$1',[id]);
        for(let position=0;position<output.outputs.length&&position<30;position++){
          const item=output.outputs[position];const entry=item&&typeof item==='object'&&!Array.isArray(item)?item as Record<string,unknown>:null;if(!entry||typeof entry.type!=='string')continue;
          await client.query('INSERT INTO card_outputs(card_id,run_id,position,type,label,value) VALUES($1,$2,$3,$4,$5,$6::jsonb)',[local.card_id,id,position,entry.type,typeof entry.label==='string'?entry.label:null,JSON.stringify(entry.value??null)]);
        }
      }
      changed=current.status!==result.status||current.stage!==result.stage;
      await client.query('COMMIT');
    }catch(error){await client.query('ROLLBACK').catch(()=>undefined);throw error}finally{await client.query('SELECT pg_advisory_unlock(hashtext($1))',[id]).catch(()=>undefined);client.release()}
    if(changed){const board=await this.db.one<{board_id:string}>('SELECT board_id FROM lists WHERE id=(SELECT list_id FROM cards WHERE id=$1)',[local.card_id]);if(board)this.events.boardChanged(board.board_id,'orbit')}
  }
  private async resolved(config:ExecutionConfig,card:{id:string;title:string;description:string;card_revision?:number;workspace_id?:string},user:string,compilerPolicy?:ContextCompilerPolicy|null,knowledgePolicy?:KnowledgeRetrievalPolicy|null,memorySelection?:ReturnType<typeof operationalMemorySelection>,semanticSelection?:ReturnType<typeof semanticSelectionForManifest>,compactionSelection?:ReturnType<typeof contextCompactionForManifest>,observationRunId?:string){
    if(!config.project_id)throw new Error('Selecione um projeto.');
    const project=await this.projects.get(config.project_id,user);
    const context=await this.context.build(project,config,card,user,{workspaceId:card.workspace_id,compilerPolicy,knowledgePolicy,memorySelection,semanticSelection,compactionSelection,observationRunId});
    config.executor=context.executor;
    const executor=this.executors.get(context.executor),action=executor.actions.find(x=>x.id===config.action);
    if(!action)throw new Error('Ação não registrada para este executor.');
    for(const permission of action.permissions)if(!config.permissions.includes(permission))throw new Error(`A ação exige ${permission}.`);
    if(validateProjectChecks(project.config.post_execution_checks).length&&!config.permissions.includes('process.execute'))throw new Error('As verificações obrigatórias do projeto exigem process.execute.');
    const enabledPlugins=stringList(project.config.plugins,'plugins');
    for(const integration of config.integrations){if(!enabledPlugins.includes(integration.plugin))throw new Error(`Plugin ${integration.plugin} não habilitado no projeto.`);this.plugins.validate(integration,config.permissions)}
    if(config.executor==='plugin'&&!config.integrations.length)throw new Error('Adicione uma integração.');
    return {project,context,executor};
  }
  private async pinnedAgent(cardId:string,revision:number,client?:PoolClient):Promise<AgentHistory|null>{
    const sql=principalAgentHistorySql('pinned');
    return client?(await client.query<AgentHistory>(sql,[cardId,revision])).rows[0]??null:await this.db.one<AgentHistory>(sql,[cardId,revision]);
  }
  private async previousAgent(cardId:string,projectId:string,revision:number):Promise<AgentHistory|null>{
    return this.db.one<AgentHistory>(principalAgentHistorySql('previous'),[cardId,projectId,revision]);
  }
  async authorizeForgeRun(payload:Record<string,unknown>){
    const fields=['operation','actorId','sourceRunId','sourceCardId','sourceProjectId','cardRevision','developmentFacetRevision','developmentFacetHash','contextManifestId','contextManifestHash','promptHash','dispatchDigest',...(payload.operation==='record_delivery'?['receipt']:payload.operation==='bridge_open'?['ownerId']:[])];
    if(Object.keys(payload).some(key=>!fields.includes(key))||!['authorize_run','record_delivery','bridge_open'].includes(String(payload.operation)))throw new HttpException('Autorização de execução inválida.',400);
    const uuid=/^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i,sha=/^[0-9a-f]{64}$/;
    const {actorId,sourceRunId,sourceCardId,sourceProjectId,contextManifestId,contextManifestHash,promptHash,dispatchDigest}=payload;
    if(typeof actorId!=='string'||!uuid.test(actorId)||typeof sourceRunId!=='string'||!uuid.test(sourceRunId)||typeof sourceCardId!=='string'||!uuid.test(sourceCardId)||typeof sourceProjectId!=='string'||!uuid.test(sourceProjectId)||typeof contextManifestId!=='string'||!uuid.test(contextManifestId)||!Number.isSafeInteger(payload.cardRevision)||Number(payload.cardRevision)<1||![contextManifestHash,promptHash,dispatchDigest].every(value=>typeof value==='string'&&sha.test(value)))throw new HttpException('Identidade de execução inválida.',400);
    const hasFacetIdentity=payload.developmentFacetRevision!==undefined||payload.developmentFacetHash!==undefined;
    if(hasFacetIdentity&&(!Number.isSafeInteger(payload.developmentFacetRevision)||Number(payload.developmentFacetRevision)<1||typeof payload.developmentFacetHash!=='string'||!sha.test(payload.developmentFacetHash)))throw new HttpException('Identidade da faceta inválida.',400);
    this.hostOperations.assertAiCodeDevelopmentAllowed(orbitContextRuntime);
    if(!this.plugins.isEnabled('ai'))throw new HttpException('A execução exige o plugin de IA ativo no Workspace.',409);
    await this.features.cardBoard(sourceCardId,actorId);await this.layouts?.assertExecutionAllowed(sourceCardId,actorId);
    const run=await this.db.one<AuthorizedCardRun>('SELECT * FROM card_runs WHERE id=$1 AND card_id=$2 AND project_id=$3 AND user_id=$4',[sourceRunId,sourceCardId,sourceProjectId,actorId]);
    if(!run||run.cancel_requested||!['queued','running'].includes(run.status)||run.card_revision!==payload.cardRevision)throw new HttpException('A execução não está mais autorizada no Workspace.',409);
    const remote=run.metadata?.forge_remote;
    if(!remote||remote.dispatch_digest!==dispatchDigest||remote.context_manifest_id!==contextManifestId||remote.context_manifest_hash!==contextManifestHash||remote.prompt_hash!==promptHash||run.input?.context_manifest_id!==contextManifestId)throw new HttpException('O snapshot remoto diverge do registro local.',403);
    const capturedFacet=run.input?.development_facet;
    if(!capturedFacet || remote.development_facet_revision!==capturedFacet.revision||remote.development_facet_hash!==capturedFacet.content_hash || hasFacetIdentity&&(capturedFacet.revision!==payload.developmentFacetRevision||capturedFacet.content_hash!==payload.developmentFacetHash))throw new HttpException('Snapshot de Desenvolvimento divergente.',409);
    await this.verifyExecutionSnapshots(sourceCardId,run.input?.execution_snapshots);
    const currentCard=await this.card(sourceCardId,actorId,true);
    const facet=await this.hostOperations.readDevelopmentSnapshot(sourceCardId);
    this.hostOperations.assertDevelopmentSnapshot(facet,capturedFacet.revision,capturedFacet);
    const card={...currentCard,title:this.hostOperations.resourceSecurity.redact(currentCard.title),description:developmentDemand(facet)};
    if(card.card_revision!==payload.cardRevision)throw new HttpException('O cartão mudou desde a captura da execução.',409);
    const snapshot=run.input?.card;
    if(!matchesAuthorizedCardSnapshot(snapshot,card,payload.cardRevision,this.hostOperations.resourceSecurity.redact))throw new HttpException('O conteúdo do cartão diverge do snapshot autorizado.',409);
    const currentConfig=await this.config(sourceCardId);
    if(!currentConfig.enabled||currentConfig.project_id!==sourceProjectId||!currentConfig.action)throw new HttpException('A configuração de execução mudou ou não usa o executor Forge.',409);
    assertExecutionWriteScope(currentConfig);
    const record=await this.contextManifests.get(contextManifestId);
    if(!record||record.runId!==sourceRunId||record.manifest.integrityHash!==contextManifestHash)throw new HttpException('Manifesto de contexto divergente.',409);
    assertContextManifestIntegrity(record.manifest);
    assertExecutionDecision(run.input.execution_decision,{runId:sourceRunId,cardRevision:run.card_revision,facet:capturedFacet,config:run.input.config,manifestId:record.id,manifest:record.manifest,selectedModel:run.input.selected_model});
    let config:ExecutionConfig;
    try{config=revalidateExecutionConfiguration(currentConfig,run.input.config,record.manifest);assertForgeExecutor(config)}catch(error){throw new HttpException(this.hostOperations.resourceSecurity.redact((error as Error).message),409)}
    const identity=record.manifest.identity;
    if(identity.runtimeId!==orbitContextRuntime||identity.projectId!==sourceProjectId||identity.cardId!==sourceCardId||identity.actorId!==actorId||identity.cardRevision!==payload.cardRevision||identity.workspaceId!==(card.workspace_id??null))throw new HttpException('Manifesto fora do escopo atual.',403);
    const compilerPolicy=this.hostOperations.compilerPolicyForManifest(record.manifest);
    const resolved=await this.resolved(config,card,actorId,compilerPolicy,knowledgePolicyForManifest(record.manifest),operationalMemorySelection(record.manifest),semanticSelectionForManifest(record.manifest),contextCompactionForManifest(record.manifest));
    if(hashContextText(resolved.context.prompt)!==promptHash||record.manifest.material.promptHash!==promptHash)throw new HttpException('O contexto compilado mudou desde a captura.',409);
    const observed=await this.preparedContextManifest(sourceRunId,resolved.project,resolved.context,config,card,actorId,undefined,undefined,record.manifest);
    if(compareContextManifest(record.manifest,currentContext(observed)).status!=='compatible')throw new HttpException('As fontes do contexto mudaram; gere uma nova execução.',409);
    this.hostOperations.assertDevelopmentSnapshot(await this.hostOperations.readDevelopmentSnapshot(sourceCardId),capturedFacet.revision,capturedFacet);
    const contextDelivery=contextDeliveryDescriptor(record.manifest,compilerPolicy,this.hostOperations.contextHost.bridgePolicyForManifest(record.manifest)?.limits.maxTotalBytes);
    const projectChecks=validateProjectChecks(resolved.project.config.post_execution_checks);
    if(payload.operation==='record_delivery'){
      if(!contextDelivery||config.executor!=='codex')throw new HttpException('Entrega compilada não autorizada.',409);
      const expected=prepareContextDelivery(resolved.context.prompt,codexExecutionEnvelope(config.action!,config.permissions,resolved.context.prompt),contextDelivery);
      if(!isDeepStrictEqual(payload.receipt,expected))throw new HttpException('Recibo de entrega divergente.',409);
      const client=await this.db.pool.connect();
      try{
        await client.query('BEGIN');
        const locked=(await client.query('SELECT status,cancel_requested FROM card_runs WHERE id=$1 FOR UPDATE',[sourceRunId])).rows[0];
        if(!locked||locked.cancel_requested||!['queued','running'].includes(locked.status))throw new HttpException('Execução não está ativa para entrega.',409);
        const repository=new ContextManifestRepository(client);
        const previous=(await repository.history(record.id)).filter(item=>item.phase==='delivered');
        if(previous.some(item=>!isDeepStrictEqual(item.delivery,expected)))throw new HttpException('Recibo anterior incompatível.',409);
        if(!previous.length)await repository.observe(record.id,{phase:'delivered',compatibility:{status:'compatible',changes:[],reasons:['Material compilado verificado na fronteira remota do adaptador Codex.']},delivery:expected});
        await client.query('COMMIT');
      }catch(error){await client.query('ROLLBACK');throw error}finally{client.release()}
    }
    if(payload.operation==='bridge_open'){
      const owner=payload.ownerId,policy=this.hostOperations.contextHost.bridgePolicyForManifest(record.manifest);
      if(String(orbitContextRuntime)!=='prod'||!isId(owner)||!policy||policy.codexIntegration!=='stdio_peer_bound'||!contextDelivery||config.executor!=='codex'||this.remoteContextBridges.size>=32)throw new HttpException('Bridge remoto indisponível para esta execução.',409);
      const claimed=await this.db.query(`UPDATE card_runs SET metadata=jsonb_set(metadata,'{forge_remote,bridge_owner}',to_jsonb($2::text),true)
        WHERE id=$1 AND status IN ('queued','running') AND NOT cancel_requested AND metadata #>> '{forge_remote,dispatch_digest}'=$3 AND metadata #>> '{forge_remote,bridge_owner}' IS NULL RETURNING id`,[sourceRunId,owner,dispatchDigest]);
      if(!claimed.length)throw new HttpException('Bridge remoto já vinculado ou execução inativa.',409);
      const controller=new AbortController();
      const assertActive=async()=>{
        if(controller.signal.aborted)throw new Error('Bridge remoto revogado.');
        const active=await this.db.one(`SELECT id FROM card_runs WHERE id=$1 AND user_id=$2 AND project_id=$3 AND NOT cancel_requested AND status IN ('queued','running') AND metadata #>> '{forge_remote,dispatch_digest}'=$4 AND metadata #>> '{forge_remote,bridge_owner}'=$5`,[sourceRunId,actorId,sourceProjectId,dispatchDigest,owner]);
        if(!active)throw new Error('Execução remota não está ativa.');
        await this.verifyExecutionSnapshots(sourceCardId,run.input?.execution_snapshots);
        await this.layouts?.assertExecutionAllowed(sourceCardId,actorId);
      };
      const currentDemand=async()=>{
        const current=await this.card(sourceCardId,actorId,true),revision=await this.hostOperations.readDevelopmentSnapshot(sourceCardId);
        this.hostOperations.assertDevelopmentSnapshot(revision,capturedFacet.revision,capturedFacet);
        return {...current,title:this.hostOperations.resourceSecurity.redact(current.title),description:developmentDemand(revision)};
      };
      try{
        const bridge=await this.hostOperations.contextHost.openBridge({db:this.db,projects:this.projects,plugins:this.plugins,record,project:resolved.project,remote:{owner,signal:controller.signal,assertActive},signal:controller.signal,card:currentDemand});
        const expiry=setTimeout(()=>void this.closeRemoteContextBridge(sourceRunId,'remote_expired').catch(()=>undefined),930_000);expiry.unref();
        this.remoteContextBridges.set(sourceRunId,{actorId,dispatchDigest:String(dispatchDigest),owner,bridge,controller,expiry});
        return {authorized:true,dispatchDigest,bridge:bridge.handle.descriptor};
      }catch(error){controller.abort();throw error}
    }
    const actorEmail=await this.hostOperations.verifiedRunActorEmail(actorId);
    return {authorized:true,dispatchDigest,...(actorEmail?{actorEmail}:{}),...(contextDelivery?{contextDelivery}:{}),projectChecks};
  }
  private async closeRemoteContextBridge(runId:string,reason:string){
    const session=this.remoteContextBridges.get(runId);if(!session)return;
    this.remoteContextBridges.delete(runId);clearTimeout(session.expiry);try{await session.bridge.close(reason)}finally{session.controller.abort()}
  }
  async exchangeForgeBridge(payload:Record<string,unknown>){
    const {operation,sourceRunId,actorId,dispatchDigest,ownerId,bridgeId}=payload;
    const fields=['operation','sourceRunId','actorId','dispatchDigest','ownerId','bridgeId',...(operation==='bridge_exchange'?['request']:[])];
    if(String(orbitContextRuntime)!=='prod'||!['bridge_exchange','bridge_close'].includes(String(operation))||!isId(sourceRunId)||!isId(actorId)||!isId(ownerId)||!isId(bridgeId)||Object.keys(payload).some(key=>!fields.includes(key)))throw new HttpException('Operação do Bridge inválida.',400);
    const session=this.remoteContextBridges.get(sourceRunId);
    if(!session||session.actorId!==actorId||session.dispatchDigest!==dispatchDigest||session.owner!==ownerId||session.bridge.handle.descriptor.bridgeId!==bridgeId)throw new HttpException('Bridge remoto fora do escopo ou encerrado.',403);
    if(operation==='bridge_close'){await this.closeRemoteContextBridge(sourceRunId,'remote_finished');return {closed:true}}
    if(session.bridge.handle.signal.aborted)throw new HttpException('Bridge remoto revogado.',409);
    return {response:await session.bridge.handle.exchange(payload.request)};
  }
  async save(id:string,user:string,input:unknown){
    const card=await this.card(id,user);let config:ExecutionConfig;
    try{
      config=validateConfig(input);
      if(config.enabled)await this.resolved(config,{...card,description:''},user,undefined,undefined,undefined,null,null);
      else if(config.project_id){const project=await this.projects.get(config.project_id,user);await this.hostOperations.resourceSecurity.safePath(project.root,config.working_directory,'directory')}
    }catch(error){throw new HttpException({message:this.hostOperations.resourceSecurity.redact((error as Error).message)},400)}
    const client=await this.db.pool.connect();try{
      await client.query('BEGIN');await client.query('SELECT pg_advisory_xact_lock(hashtext($1))',[id]);
      if((await client.query("SELECT 1 FROM card_runs WHERE card_id=$1 AND status IN ('queued','running')",[id])).rowCount)throw new HttpException('Aguarde ou cancele a execução antes de mudar a configuração.',409);
      await client.query(`INSERT INTO card_execution_configs(card_id,project_id,enabled,agent,executor,action,skills,working_directory,mode,permissions,context,integrations)
        VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12) ON CONFLICT(card_id) DO UPDATE SET project_id=EXCLUDED.project_id,enabled=EXCLUDED.enabled,agent=EXCLUDED.agent,executor=EXCLUDED.executor,action=EXCLUDED.action,skills=EXCLUDED.skills,working_directory=EXCLUDED.working_directory,mode=EXCLUDED.mode,permissions=EXCLUDED.permissions,context=EXCLUDED.context,integrations=EXCLUDED.integrations,updated_at=now()`,[id,config.project_id,config.enabled,config.agent,config.executor,config.action,config.skills,config.working_directory,config.mode,config.permissions,JSON.stringify(config.context),JSON.stringify(config.integrations)]);
      await client.query('COMMIT');this.events.boardChanged(card.board_id,'orbit');return config;
    }catch(e){await client.query('ROLLBACK');throw e}finally{client.release()}
  }
  private async preparedContextManifest(runId:string,project:Project,context:Awaited<ReturnType<ContextBuilder['build']>>,config:ExecutionConfig,card:{id:string;card_revision?:number|null;workspace_id?:string|null},user:string,request?:IsolatedCheckoutRequest,technical?:TechnicalContextState,bridgeManifest?:ContextManifest|null,agentResolution?:AgentResolutionReceipt,modelRouting?:ModelRoutingReceipt,tokenBudget?:TokenBudgetPlan,requestedConfigHash?:string,recovery?:RecoveryAttempt):Promise<ContextManifest>{
    const identity=executionContextIdentity('card_runs',runId,card,project.id,user,config.executor||context.executor,'card_execution');
    const plugins=relevantPluginSources(identity,this.plugins,[...config.integrations.map(item=>item.plugin),...(config.executor==='codex'?['ai']:[])]);
    const bridgePolicy=bridgeManifest===undefined?(identity.executor==='codex'?this.hostOperations.contextHost.cardBridgePolicy(context.configuration.contextCompilation,undefined,context.configuration.knowledgeRetrieval):null):this.hostOperations.contextHost.bridgePolicyForManifest(bridgeManifest);
    const capturedAgent=agentResolution??bridgeManifest?.configuration.agentResolution as unknown as AgentResolutionReceipt|undefined;
    const configuration:ContextObject=this.hostOperations.contextHost.discoveryConfiguration(this.hostOperations.contextHost.bridgeConfiguration(context.configuration,bridgePolicy),project.id,bridgeManifest===undefined?undefined:bridgeManifest?{manifest:bridgeManifest}:null);
    if(capturedAgent)configuration.agentResolution=contextJson(capturedAgent);
    const capturedModel=modelRouting??bridgeManifest?.configuration.modelRouting;
    if(capturedModel)configuration.modelRouting=contextJson(capturedModel);
    const capturedBudget=tokenBudget??bridgeManifest?.configuration.tokenBudget;
    if(capturedBudget)configuration.tokenBudget=contextJson(capturedBudget);
    const capturedRequest=requestedConfigHash??bridgeManifest?.configuration.requestedConfigHash;
    if(capturedRequest)configuration.requestedConfigHash=capturedRequest;
    const recoveryPolicy=bridgeManifest===undefined?projectRecoveryPolicy(project.config):bridgeManifest?.configuration.executionRecoveryPolicy;
    if(recoveryPolicy)configuration.executionRecoveryPolicy=contextJson(recoveryPolicy);
    const capturedRecovery=recovery??bridgeManifest?.configuration.executionRecovery;
    if(capturedRecovery)configuration.executionRecovery=contextJson(capturedRecovery);
    const sources=await withAgentKnowledgeSource({redactText:this.hostOperations.resourceSecurity.redactContext,projects:this.projects,project,user,workspaceId:card.workspace_id,permissions:config.permissions},context.sources.map(source=>capturedAgent&&typeof capturedAgent==='object'&&!Array.isArray(capturedAgent)&&source.id===`document:agents/${capturedAgent.agentId}`?{...source,selectionReason:`agent_resolution:${capturedAgent.strategy}`}:source),capturedAgent?.knowledge);
    return manifestForExecution(identity,{...context,configuration,sources:[...sources,...plugins]},technical??await this.hostOperations.contextTechnicalState(project.root,request));
  }
  async contextDetail(queue:string,id:string,user:string){
    if(!['card_runs','card_ai_runs'].includes(queue)||!isId(id))throw new HttpException('Execução inválida.',400);
    const table=queue==='card_runs'?'card_runs':'card_ai_runs';
    const run=await this.db.one(`SELECT card_id,project_id,user_id,status${queue==='card_runs'?',input':''} FROM ${table} WHERE id=$1`,[id]);
    if(!run)throw new HttpException('Execução não encontrada.',404);
    const card=await this.card(run.card_id,user);let project:Project;
    try{project=await this.projects.get(run.project_id,user)}catch{throw new HttpException('Contexto não encontrado ou sem acesso ao projeto.',404)}
    const latest=await this.contextManifests.latest(queue as 'card_runs'|'card_ai_runs',id);
    const collaborator=latest?.manifest.configuration.collaborationAgent;
    const collaboration=queue==='card_ai_runs'&&collaborator&&typeof collaborator==='object'&&!Array.isArray(collaborator)&&collaborator.strategy==='registered_review'&&latest?.parentId?latest:null;
    const record=collaboration?await this.contextManifests.get(collaboration.parentId!):latest;
    if(collaboration&&(!record||hashContextValue(record.manifest.identity)!==hashContextValue(collaboration.manifest.identity)))throw new HttpException('Contexto de colaboração inconsistente.',409);
    if(!record)return {context_status:'legacy',manifest:null,verifications:[]};
    if(record.manifest.identity.runtimeId!==orbitContextRuntime||record.manifest.identity.projectId!==run.project_id||record.manifest.identity.cardId!==run.card_id||record.manifest.identity.actorId!==run.user_id||record.manifest.identity.workspaceId!==(card.workspace_id??null))throw new HttpException('Contexto fora do escopo autorizado.',403);
    const dto=contextManifestDto(record,await this.contextManifests.history(record.id),{runStatus:run.status});
    const collaborationDetail=collaboration?contextManifestDto(collaboration,await this.contextManifests.history(collaboration.id),{runStatus:run.status}):null;
    // GET observes without appending rows; last persisted checks retain their own time.
    let live;
    try{
      if(queue==='card_runs'&&run.input){
        if(run.input.checkout_request)await this.hostOperations.workspaceHost.validateIsolation({...project,workspace_id:card.workspace_id},run.input.checkout_request);
        const facet=await this.hostOperations.readDevelopmentSnapshot(card.id);
        if(!run.input.development_facet || !facet)throw new Error('Snapshot de Desenvolvimento indisponível.');
        const technicalCard={...card,title:this.hostOperations.resourceSecurity.redact(card.title),description:developmentDemand(facet)};
        const config=revalidateExecutionConfiguration(await this.config(run.card_id),run.input.config,record.manifest),resolved=await this.resolved(config,technicalCard,user,this.hostOperations.compilerPolicyForManifest(record.manifest),knowledgePolicyForManifest(record.manifest),operationalMemorySelection(record.manifest),semanticSelectionForManifest(record.manifest),contextCompactionForManifest(record.manifest));
        const observed=await this.preparedContextManifest(id,project,resolved.context,config,card,user,run.input.checkout_request,undefined,record.manifest);
        live=compareContextManifest(record.manifest,currentContext(observed));
      }else{
        const sources=await this.projects.revalidateSelection(project,user,record.manifest.sources,{workspaceId:card.workspace_id});
        const plugins=relevantPluginSources(record.manifest.identity,this.plugins,record.manifest.sources.filter(source=>source.origin==='plugin_registry').map(source=>source.resourceId.replace(/^plugin:/,'')));
        const byId=new Map(plugins.map(source=>[source.id,source]));
        live=compareContextManifest(record.manifest,{sources:sources.map(source=>byId.get(source.id)??source)});
      }
    }catch{live={status:'unavailable' as const,changes:['selected_sources'],reasons:['As fontes atuais não puderam ser observadas no escopo autorizado.']};}
    const bridgeHistory=record.manifest.configuration.contextBridge?await this.hostOperations.bridgeHistory(record.id,100):[];
    const knowledgeEvents=bridgeHistory.filter(row=>row.event.capability==='knowledge.search');
    const knowledgeSnapshot={enabled_at_capture:Boolean((record.manifest.configuration.contextBridge as Record<string,unknown>|undefined)?.knowledge),schema_version:1,queries_in_returned_history:new Set(knowledgeEvents.map(row=>row.event.requestId).filter(Boolean)).size,emitted_results_in_returned_history:knowledgeEvents.filter(row=>row.event.phase==='response_emitted').reduce((sum,row)=>sum+(row.event.knowledge?.returned??0),0),authority_state:'captured_policy_not_live_channel',corpus_state:'captured_not_live_search',counts_scope:'returned_history_only',model_consumption:'unverified'};
    const bridgeSnapshot=record.manifest.configuration.contextBridge?{enabled:true,captured_policy:record.manifest.configuration.contextBridge,transport_status:(record.manifest.configuration.contextBridge as Record<string,unknown>).codexIntegration==='stdio_peer_bound'?'mcp_stdio_peer_bound':'local_protocol_only_codex_not_homologated',history:bridgeHistory,knowledge_search:knowledgeSnapshot,history_limited:bridgeHistory.length===100,counts_scope:'returned_history_only'}:{enabled:false};
    return {...dto,...(collaborationDetail?{collaboration:collaborationDetail}:{}),bridge:bridgeSnapshot,last_verification_status:dto.context_status,context_status:live.status,live_verification:{...live,reference:'authorized_project',observed_at:new Date().toISOString()}};

  }
  async discoveryDetail(queue:string,id:string,user:string,filters:Record<string,string>={}){
    if(!['card_runs','card_ai_runs'].includes(queue)||!isId(id)||Object.keys(filters).some(k=>!['category','limit','offset'].includes(k)))throw new HttpException('Consulta inválida.',400);
    const run=await this.db.one(`SELECT card_id,project_id,user_id FROM ${queue} WHERE id=$1`,[id]);
    if(!run||run.user_id!==user)throw new HttpException('Descobertas não encontradas.',404);
    const card=await this.card(run.card_id,user);await this.projects.get(run.project_id,user);
    const record=await this.contextManifests.latest(queue as 'card_runs'|'card_ai_runs',id);
    if(!record||!record.manifest.configuration.discoveryJournal)return {schemaVersion:1,state:'disabled_or_legacy',records:[],countsScope:'returned_page_only'};
    const identity=record.manifest.identity;
    if(identity.runtimeId!==orbitContextRuntime||identity.actorId!==user||identity.projectId!==run.project_id||identity.cardId!==run.card_id||identity.workspaceId!==(card.workspace_id??null))throw new HttpException('Descobertas fora do escopo.',403);
    const limit=filters.limit===undefined?50:Number(filters.limit),offset=filters.offset===undefined?0:Number(filters.offset);
    if(!Number.isSafeInteger(limit)||limit<1||limit>100||!Number.isSafeInteger(offset)||offset<0||offset>10000||filters.category!==undefined&&!discoveryCategories.includes(filters.category as typeof discoveryCategories[number]))throw new HttpException('Filtro inválido.',400);
    try{return await this.hostOperations.contextHost.readDiscoveries(this.db,record,user,{limit,offset,...(filters.category?{category:filters.category as typeof discoveryCategories[number]}:{})})}catch{throw new HttpException('Journal indisponível para consulta autorizada.',503)}
  }
  private async previousBudgetAttempts(cardId:string,cardRevision:number,facetRevision:number,projectId:string,client?:PoolClient):Promise<ModelCapacityAttempt[]>{
    const sql=`SELECT r.id,r.status,r.input->>'selected_model' AS model,r.output->'aiUsage' AS usage,m.manifest #> '{configuration,tokenBudget}' AS plan,
      CASE WHEN m.manifest #> '{configuration,modelRouting}'=r.input #> '{execution_decision,model,receipt}'
        AND m.manifest->>'integrityHash'=r.input #>> '{execution_decision,context,manifestHash}' THEN m.manifest #> '{configuration,modelRouting}' END AS route,
      r.input #>> '{execution_decision,integrityHash}' AS "decisionHash",m.manifest #>> '{material,promptHash}' AS "promptHash",m.manifest #>> '{configuration,requestedConfigHash}' AS "requestedConfigHash"
      FROM card_runs r LEFT JOIN context_run_manifests m ON m.queue='card_runs' AND m.run_id=r.id AND m.turn=0 AND m.project_id=r.project_id AND m.id::text=r.input->>'context_manifest_id'
      WHERE r.card_id=$1 AND r.card_revision=$2 AND r.executor='codex' AND r.input->'development_facet'->>'revision'=$3 AND r.project_id=$4 ORDER BY r.created_at,r.id`;
    const params=[cardId,cardRevision,String(facetRevision),projectId];
    const technical=client?(await client.query<ModelCapacityAttempt>(sql+' FOR SHARE OF r',params)).rows:await this.db.query<ModelCapacityAttempt>(sql,params);
    const promptParams=[cardId,cardRevision,projectId];
    const prompts=client?(await client.query<ModelCapacityAttempt>(recordedPromptBudgetHistorySql,promptParams)).rows:await this.db.query<ModelCapacityAttempt>(recordedPromptBudgetHistorySql,promptParams);
    return [...technical,...prompts];
  }
  async enqueue(id:string,user:string,body:{request_key?:string;workspace_mode?:'isolated';expected_card_revision?:number;expected_development_facet_revision?:number;model?:string},recovery?:RecoveryAttempt){
    this.hostOperations.assertAiCodeDevelopmentAllowed(orbitContextRuntime);
    const remote=String(orbitContextRuntime)==='prod';
    if(!remote)this.hostOperations.assertLocalCodeExecutionAllowed(orbitContextRuntime);
    const card=await this.card(id,user,true);
    if(body.workspace_mode!==undefined&&body.workspace_mode!=='isolated')throw new HttpException('Modo de workspace inválido.',400);
    if(remote&&body.workspace_mode==='isolated')throw new HttpException({code:'forge_isolated_checkout_unavailable',message:'Esta execução requer workspace compartilhado; checkout isolado remoto ainda não está habilitado.'},409);
    if(body.expected_card_revision!==undefined&&(!Number.isSafeInteger(body.expected_card_revision)||body.expected_card_revision<1))throw new HttpException('Revisão esperada inválida.',400);
    if(body.model!==undefined&&(typeof body.model!=='string'||!/^[A-Za-z0-9][A-Za-z0-9._:/-]{0,159}$/.test(body.model)))throw new HttpException('Modelo Codex inválido.',400);
    const requestedModel=body.model??null;
    let selectedModel=requestedModel;
    const revision=body.expected_development_facet_revision;
    if(typeof revision!=='number'||!Number.isSafeInteger(revision)||revision<1)throw new HttpException('Informe a revisão esperada de Desenvolvimento.',400);
    const key=body.request_key??randomUUID();
    if(typeof key!=='string'||!key.trim()||key.includes('\0')||key.length>150)throw new HttpException('Chave de execução inválida.',400);
    const replay=(previous:{id:string;status:string;user_id:string;card_revision:number;facet_revision:string|null;workspace_mode:string|null;selected_model:string|null})=>{
      if(previous.user_id!==user||previous.facet_revision!==String(revision)||previous.workspace_mode!== (body.workspace_mode??null)||(previous.selected_model??null)!==requestedModel||body.expected_card_revision!==undefined&&previous.card_revision!==body.expected_card_revision)throw new HttpException('A chave de execução pertence a outra revisão, modo, modelo ou ator.',409);
      return {id:previous.id,status:previous.status};
    };
    const replaySql=`SELECT id,status,user_id,card_revision,input->'development_facet'->>'revision' AS facet_revision,CASE WHEN input ? 'requested_model' THEN input->>'requested_model' ELSE input->>'selected_model' END AS selected_model,
      CASE WHEN input ? 'checkout_request' THEN 'isolated' ELSE NULL END AS workspace_mode FROM card_runs WHERE card_id=$1 AND request_key=$2`;
    if(body.request_key){
      const previous=await this.db.one<Parameters<typeof replay>[0]>(replaySql,[id,key]);
      if(previous)return replay(previous);
    }
    await this.layouts?.assertExecutionAllowed(id,user);
    const facet=await this.hostOperations.readDevelopmentSnapshot(id);
    this.hostOperations.assertDevelopmentSnapshot(facet,revision);
    if(body.expected_card_revision!==undefined&&card.card_revision!==body.expected_card_revision)throw new HttpException('O cartão mudou desde a revisão solicitada.',409);
    const initialConfig=await this.config(id),config=applyRecoveryGuidance(structuredClone(initialConfig),recovery??null);
    if(!config.enabled)throw new HttpException('Habilite a execução neste cartão.',409);
    assertExecutionWriteScope(config);
    const technicalCard={...card,title:this.hostOperations.resourceSecurity.redact(card.title),description:developmentDemand(facet)};
    if(remote){try{assertForgeExecutor({...config,model:selectedModel})}catch(error){throw new HttpException({code:'forge_executor_unavailable',message:this.hostOperations.resourceSecurity.redact((error as Error).message)},409)}}
    let checkoutRequest:IsolatedCheckoutRequest|undefined;
    let prepared:Awaited<ReturnType<CardExecutionService['resolved']>>;
    let preparedManifest:ContextManifest;
    let agentResolution:AgentResolutionReceipt;
    let modelRouting:ModelRoutingReceipt|undefined;
    let tokenBudget:TokenBudgetPlan|undefined;
    let pinnedAtPreparation:AgentHistory|null=null;
    let recoveryPolicy:RecoveryPolicy|null=null;
    try{
      if(body.workspace_mode==='isolated'){
        if(!config.project_id)throw new Error('Selecione um projeto.');
        if(!card.workspace_id)throw new Error('Workspace organizacional não identificado para este card.');
        checkoutRequest=await this.hostOperations.workspaceHost.captureIsolation({...await this.projects.get(config.project_id,user),workspace_id:card.workspace_id});
      }
      if(!config.project_id)throw new Error('Selecione um projeto.');
      const sourceProject=await this.projects.get(config.project_id,user);
      if(config.agent||(config.executor||sourceProject.config.default_executor||'codex')==='codex')pinnedAtPreparation=await this.pinnedAgent(id,card.card_revision);
      recoveryPolicy=projectRecoveryPolicy(sourceProject.config);
      if(recovery&&(!recoveryPolicy||hashContextValue(recoveryPolicy)!==recovery.policyHash||pinnedAtPreparation?.agent!==recovery.principalAgent||pinnedAtPreparation?.projectId!==sourceProject.id))throw new Error('A política ou o agente principal da recuperação mudou.');
      if(recovery?.strategy==='specialist_recovery'){
        if(!recoveryPolicy?.specialists[config.action??'']?.includes(recovery.agent))throw new Error('Especialista não autorizado pela política de recuperação.');
        const specialist=await authorizedRecoverySpecialist(sourceProject,config,recovery.agent,agentId=>this.projects.document(sourceProject,'agents',agentId));
        if(!specialist)throw new Error('Especialista de recuperação não autorizado para o escopo.');
        agentResolution=specialistRecoveryResolution(sourceProject,card.board_id,specialist,{runId:recovery.parentRunId,agent:recovery.principalAgent,cardRevision:card.card_revision,projectId:sourceProject.id});
      }else agentResolution=await resolveExecutionAgent({project:sourceProject,config,boardId:card.board_id,title:technicalCard.title,description:technicalCard.description,cardRevision:card.card_revision,pinned:pinnedAtPreparation,redactText:this.hostOperations.resourceSecurity.redactContext,previous:()=>this.previousAgent(id,sourceProject.id,card.card_revision),document:agentId=>this.projects.document(sourceProject,'agents',agentId),semantic:this.plugins.isEnabled('ai')?this.semanticAgentSuggester:undefined,knowledge:selector=>reviewedAgentKnowledge({redactText:this.hostOperations.resourceSecurity.redactContext,projects:this.projects,project:sourceProject,user,workspaceId:card.workspace_id,permissions:config.permissions},selector)});
      if(recovery&&agentResolution.agentId!==recovery.agent)throw new Error('A resolução do agente diverge do recibo de recuperação.');
      config.agent=agentResolution.agentId;
      const technicalBefore=await this.hostOperations.contextTechnicalState(sourceProject.root,checkoutRequest);
      prepared=await this.resolved(config,technicalCard,user,undefined,undefined,newOperationalMemorySelection());
      if(hashContextValue(agentResolutionPolicy(prepared.project.config,card.board_id))!==agentResolution.policyHash)throw new Error('A política de agente mudou durante a preparação.');
      if(prepared.executor.id==='codex'&&!config.agent)throw new Error('Nenhum agente registrado e autorizado atende a execução. Configure um agente para a demanda.');
      if(selectedModel&&prepared.executor.id!=='codex')throw new Error('O modelo só se aplica ao executor Codex.');
      if(prepared.executor.id==='codex'){
        if((prepared.project.config.token_budget!==undefined||prepared.project.config.model_routing!==undefined)&&!prepared.context.compilation)throw new Error('O orçamento de IA exige o compilador de contexto habilitado.');
        const budget=prepared.context.compilation?.policy.budget;
        const envelope=codexExecutionEnvelope(config.action!,config.permissions,prepared.context.prompt);
        const estimatedInput=budget?Buffer.byteLength(prepared.context.prompt,'utf8')+budget.reservedExternalTokens+budget.reservedOperationTokens:Buffer.byteLength(envelope,'utf8');
        let priorAttempts=await this.previousBudgetAttempts(id,card.card_revision,revision,prepared.project.id);
        if(remote&&priorAttempts.some(row=>['queued','running'].includes(row.status))){
          for(const row of priorAttempts.filter(row=>['queued','running'].includes(row.status)))await this.syncForgeRun(row.id,user);
          priorAttempts=await this.previousBudgetAttempts(id,card.card_revision,revision,prepared.project.id);
        }
        if(priorAttempts.some(row=>['queued','running'].includes(row.status)))throw new Error('Este cartão já possui uma execução ativa.');
        tokenBudget=planTokenBudget(prepared.project.config.token_budget,estimatedInput,budget?.reservedResponseTokens??0,revisionBudgetHistory(priorAttempts),config.action!);
        if(this.modelCatalog||prepared.project.config.model_routing!==undefined){
          const policy=modelRoutingPolicy(prepared.project.config.model_routing,config.action!);
          const catalog=await this.modelCatalog?.models().catch(()=>null)??null;
          const history=policy.profiles.length?await this.db.query<ModelHistory>(`SELECT model AS id,count(*)::int AS attempts,count(*) FILTER (WHERE status='success')::int AS successes,avg(seconds)::float8 AS "meanSeconds" FROM (
            SELECT r.input->>'selected_model' AS model,r.status,extract(epoch FROM r.finished_at-r.started_at) AS seconds FROM card_runs r JOIN context_run_manifests m ON m.queue='card_runs' AND m.run_id=r.id AND m.turn=0 WHERE r.project_id=$1 AND r.user_id=$2 AND m.workspace_id=$3 AND m.actor_id=$2 AND m.project_id=$1 AND m.card_id=r.card_id AND m.runtime_id=$5 AND r.action=$4 AND r.executor='codex' AND r.status IN ('success','failed') AND r.finished_at IS NOT NULL AND r.input->>'selected_model' IS NOT NULL ORDER BY r.created_at DESC LIMIT 200
          ) AS recent GROUP BY model`,[prepared.project.id,user,card.workspace_id??null,config.action,orbitContextRuntime]):[];
          try{modelRouting=resolveExecutionModel({requested:requestedModel,policy,catalog,estimatedInput,estimatedOutput:budget?.reservedResponseTokens??0,history,capacityEvidence:priorModelCapacityEvidence(priorAttempts,hashContextText(prepared.context.prompt),hashContextValue(initialConfig),policy)});}
          catch(error){if(recovery?.strategy==='model_escalation')throw new HttpException({code:'recovery_model_unavailable',message:'Nenhum modelo autorizado com capacidade comprovadamente superior foi selecionado.'},409);throw error;}
          selectedModel=modelRouting.selected;
        }
      }

      if(recovery?.strategy==='model_escalation'&&modelRouting?.strategy!=='capacity_escalation')throw new HttpException({code:'recovery_model_unavailable',message:'Nenhum modelo autorizado com capacidade comprovadamente superior foi selecionado.'},409);
      if(recoveryPolicy&&hashContextValue(projectRecoveryPolicy(prepared.project.config))!==hashContextValue(recoveryPolicy))throw new Error('A política de recuperação mudou durante a preparação.');
      preparedManifest=await this.preparedContextManifest('pending',prepared.project,prepared.context,config,card,user,checkoutRequest,technicalBefore,undefined,agentResolution,modelRouting,tokenBudget,hashContextValue(initialConfig),recovery);
      const checked=await this.resolved(config,technicalCard,user,undefined,undefined,operationalMemorySelection(preparedManifest),semanticSelectionForManifest(preparedManifest),contextCompactionForManifest(preparedManifest));
      const confirmed=await this.preparedContextManifest('pending',checked.project,checked.context,config,card,user,checkoutRequest,undefined,undefined,agentResolution,modelRouting,tokenBudget,hashContextValue(initialConfig),recovery);
      if(compareContextManifest(preparedManifest,currentContext(confirmed)).status!=='compatible')throw new Error('O contexto mudou durante a preparação; reconciliação necessária.');
      if(checkoutRequest)await this.hostOperations.workspaceHost.validateIsolation({...prepared.project,workspace_id:card.workspace_id},checkoutRequest);
    }catch(error){if(recovery&&error instanceof HttpException)throw error;throw new HttpException({message:this.hostOperations.resourceSecurity.redact((error as Error).message)},400)}
    this.hostOperations.assertDevelopmentSnapshot(await this.hostOperations.readDevelopmentSnapshot(id),revision,facet);
    const client=await this.db.pool.connect();let remoteDispatch:ForgeRunDispatch|undefined,committed=false;try{
      await client.query('BEGIN');
      await client.query('SELECT pg_advisory_xact_lock(hashtext($1))',[id]);
      const previous=(await client.query<Parameters<typeof replay>[0]>(replaySql,[id,key])).rows[0];
      if(previous){const result=replay(previous);await client.query('COMMIT');committed=true;return result;}
      await client.query('SELECT id FROM boards WHERE id=$1 FOR UPDATE',[card.board_id]);
      const current=(await client.query(`SELECT l.board_id,c.archived_at,l.archived_at AS list_archived_at,b.workspace_id,b.project_environment_id
        FROM cards c JOIN lists l ON l.id=c.list_id JOIN boards b ON b.id=l.board_id
        WHERE c.id=$1 AND NOT EXISTS(SELECT 1 FROM vault_items WHERE card_id=c.id) FOR UPDATE OF c FOR SHARE OF l`,[id])).rows[0];
      if(!current||current.board_id!==card.board_id||current.workspace_id!==card.workspace_id||current.archived_at||current.list_archived_at)throw new HttpException('O cartão, quadro ou Grupo mudou antes do enfileiramento.',409);
      let repositoryTarget:ForgeRunDispatch['repositoryTarget'];
      if(remote&&process.env.ORBIT_PRODUCT_REPOSITORY_DISPATCH==='enabled'){
        const configured=(await client.query<{component_id:string;project_environment_id:string;checkout_path:string;dev_branch:string}>(
          'SELECT component_id,project_environment_id,checkout_path,dev_branch FROM workspace_product_repositories WHERE project_environment_id=$1',[current.project_environment_id])).rows[0];
        const environmentComponent=new Map([['orbit','workspace'],['orbit-dev','forge'],['gastro-oceanica','gastro-oceanica'],['rumo','rumo']]).get(String(current.project_environment_id));
        if(!configured||!environmentComponent||configured.component_id!==environmentComponent||configured.checkout_path!==`products/${environmentComponent}`||!/^([A-Za-z0-9][A-Za-z0-9._/-]{0,127})$/.test(configured.dev_branch)||configured.dev_branch.includes('..')||configured.dev_branch.includes('//'))
          throw new HttpException('O repositório DEV deste projeto de ambiente não está configurado com segurança.',409);
        repositoryTarget={componentId:configured.component_id as NonNullable<ForgeRunDispatch['repositoryTarget']>['componentId'],projectEnvironmentId:configured.project_environment_id,checkoutPath:configured.checkout_path,stage:'dev',branch:configured.dev_branch};
      }
      if(!isDeepStrictEqual(await this.config(id,client),initialConfig))throw new HttpException('A configuração de execução mudou antes do enfileiramento.',409);
      if(agentResolution.agentId&&!isDeepStrictEqual(await this.pinnedAgent(id,card.card_revision,client),pinnedAtPreparation))throw new HttpException('A escolha do agente principal mudou durante a preparação. Recarregue a demanda.',409);
      if(tokenBudget?.revision){
        const currentAttempts=await this.previousBudgetAttempts(id,card.card_revision,revision,prepared.project.id,client);
        if(revisionBudgetHistory(currentAttempts).historyHash!==tokenBudget.revision.historyHash)throw new HttpException('O histórico de consumo ou tentativas mudou durante a preparação. Recarregue a demanda.',409);
      }
      if(recovery){
        const parent=(await client.query<{id:string;status:string;user_id:string;project_id:string;card_revision:number;decision_hash:string;recovery_state:unknown}>(`SELECT id,status,user_id,project_id,card_revision,input #>> '{execution_decision,integrityHash}' AS decision_hash,metadata->'recovery' AS recovery_state FROM card_runs WHERE card_id=$1 ORDER BY created_at DESC,id DESC LIMIT 1 FOR UPDATE`,[id])).rows[0];
        if(!parent||parent.id!==recovery.parentRunId||parent.status!=='failed'||parent.user_id!==user||parent.project_id!==prepared.project.id||parent.card_revision!==card.card_revision||parent.decision_hash!==recovery.parentDecisionHash||parent.recovery_state!=null)throw new HttpException('A tentativa anterior mudou ou já foi conciliada.',409);
      }
      const run=await this.runs.enqueue(client,technicalCard,user,config,key,facet,checkoutRequest,async(client,inserted)=>{
        await this.captureExecutionSnapshots(client,inserted.id,id);
        const manifest=createContextManifest({identity:{...preparedManifest.identity,runId:inserted.id},sources:preparedManifest.sources,configuration:preparedManifest.configuration,git:preparedManifest.git,checkout:preparedManifest.checkout,assemblyPolicy:preparedManifest.assemblyPolicy,material:preparedManifest.material,capturedAt:preparedManifest.capturedAt});
        const record=await this.contextManifests.store(client,manifest);
        const decision=executionDecision({runId:inserted.id,cardRevision:card.card_revision,facet,config,manifestId:record.id,manifest:record.manifest,selectedModel});
        await client.query("UPDATE card_runs SET input=input||jsonb_build_object('context_manifest_id',$2::text,'execution_decision',$3::jsonb,'selected_model',$4::text,'requested_model',$5::text)||$6::jsonb WHERE id=$1",[inserted.id,record.id,JSON.stringify(decision),selectedModel,requestedModel,JSON.stringify({...(recoveryPolicy&&config.executor==='codex'?{recovery_policy:recoveryPolicy}:{}),...(recovery?{execution_recovery:recovery}:{})})]);
        if(recovery){
          await client.query("UPDATE card_runs SET metadata=COALESCE(metadata,'{}'::jsonb)||jsonb_build_object('recovery',$2::jsonb) WHERE id=$1",[recovery.parentRunId,JSON.stringify({status:'queued',strategy:recovery.strategy,childRunId:inserted.id,attempt:recovery.attempt})]);
          await this.runs.log(client,recovery.parentRunId,'recovery',`Recuperação ${recovery.strategy}: tentativa ${recovery.attempt} criada.`);
        }
        if(remote){
          const workingDirectory=relative(prepared.project.root,prepared.context.workingDirectory).split('\\').join('/')||'.';
          const delivery=contextDeliveryDescriptor(record.manifest,this.hostOperations.compilerPolicyForManifest(record.manifest),this.hostOperations.contextHost.bridgePolicyForManifest(record.manifest)?.limits.maxTotalBytes);
          const projectChecks=validateProjectChecks(prepared.project.config.post_execution_checks);
          const dispatchBase:Omit<ForgeRunDispatch,'dispatchDigest'>={sourceRuntime:'prod',sourceRunId:inserted.id,sourceCardId:card.id,sourceProjectId:prepared.project.id,actorId:user,cardRevision:card.card_revision,developmentFacetRevision:facet.revision,developmentFacetHash:facet.content_hash,contextManifestId:record.id,contextManifestHash:record.manifest.integrityHash,promptHash:hashContextText(prepared.context.prompt),title:technicalCard.title,prompt:prepared.context.prompt,workingDirectory,action:config.action as ForgeRunDispatch['action'],permissions:config.permissions,...(repositoryTarget?{repositoryTarget}:{}),...(config.executor==='plugin'?{executor:'plugin' as const,integrations:config.integrations}:{}),...(config.agent?{agent:config.agent}:{}),...(selectedModel?{model:selectedModel}:{}),...(config.context.write_scope?{writeScope:config.context.write_scope}:{}),...(delivery?{contextDeliveryHash:hashContextValue(delivery)}:{}),projectChecksHash:hashContextValue(projectChecks),...(recoveryPolicy&&config.executor==='codex'?{recoveryEnabled:true as const}:{})};
          remoteDispatch={...dispatchBase,dispatchDigest:''};remoteDispatch.dispatchDigest=forgeRunDispatchDigest(remoteDispatch);
          validateWorkspaceRunInput(remoteDispatch);
          await client.query("UPDATE card_runs SET metadata=jsonb_set(COALESCE(metadata,'{}'::jsonb),'{forge_remote}',$2::jsonb,true) WHERE id=$1",[inserted.id,JSON.stringify({dispatch_digest:remoteDispatch.dispatchDigest,context_manifest_id:record.id,context_manifest_hash:record.manifest.integrityHash,prompt_hash:remoteDispatch.promptHash,development_facet_revision:facet.revision,development_facet_hash:facet.content_hash,state:'queued'})]);
        }
      });
      if(body.expected_card_revision!==undefined&&(run.user_id!==user||run.card_revision!==body.expected_card_revision))throw new HttpException('A chave de execução pertence a outra revisão ou ator.',409);
      await client.query('COMMIT');committed=true;this.events.boardChanged(card.board_id,'orbit');
      if(remoteDispatch){
        try{
          this.hostOperations.assertDevelopmentSnapshot(await this.hostOperations.readDevelopmentSnapshot(id),revision,facet);
          const accepted=await this.hostOperations.callForgeRunGateway({actorId:user,actorEmail:await this.hostOperations.verifiedRunActorEmail(user),projectId:remoteDispatch.sourceProjectId,operation:'run_enqueue',run:remoteDispatch},run.id) as {id?:string;status?:string};
          if(accepted?.id!==run.id)throw new Error('O Forge retornou um identificador diferente.');
          await this.db.query("UPDATE card_runs SET metadata=jsonb_set(COALESCE(metadata,'{}'::jsonb),'{forge_remote,state}','\"dispatched\"'::jsonb,true) WHERE id=$1 AND status='queued'",[run.id]);
        }catch(error){
          await this.db.query("UPDATE card_runs SET status='failed',stage='dispatch',error='Não foi possível encaminhar a execução ao Forge.',finished_at=now(),metadata=jsonb_set(COALESCE(metadata,'{}'::jsonb),'{forge_remote,state}','\"dispatch_failed\"'::jsonb,true) WHERE id=$1 AND status='queued'",[run.id]);
          await this.db.query("INSERT INTO card_run_logs(run_id,stage,message) VALUES($1,'dispatch','Não foi possível encaminhar a execução ao Forge.')",[run.id]);
          if(error instanceof HttpException&&error.getStatus()===409)throw error;
          throw new HttpException({code:'forge_dispatch_unavailable',message:'O Forge não recebeu a execução. A tentativa foi registrada no histórico.'},503);
        }
      }
      return {id:run.id,status:remoteDispatch?'queued':run.status};
    }catch(error){if(!committed)await client.query('ROLLBACK').catch(()=>undefined);if(error instanceof HttpException)throw error;throw new HttpException({message:this.hostOperations.resourceSecurity.redact((error as Error).message)},409)}finally{client.release()}
  }
  async cancel(id:string,user:string){
    if(!isId(id))throw new HttpException('Run inválido.',400);
    const owner=await this.db.one<{card_id:string}>('SELECT card_id FROM card_runs WHERE id=$1',[id]);if(!owner)throw new HttpException('Run não encontrado.',404);
    await this.card(owner.card_id,user,true);await this.runDetail(id,user);
    if(String(orbitContextRuntime)==='prod'){
      const remote=await this.db.one<{project_id:string;metadata:RunMetadata}>('SELECT project_id,metadata FROM card_runs WHERE id=$1',[id]);
      if(remote?.metadata?.forge_remote?.dispatch_digest){
        const result=await this.hostOperations.callForgeRunGateway({actorId:user,actorEmail:await this.hostOperations.verifiedRunActorEmail(user),projectId:remote.project_id,operation:'run_cancel',sourceRunId:id},id) as {id?:string};
        if(result?.id!==id)throw new HttpException('O Forge não confirmou o cancelamento.',503);
        await this.syncForgeRun(id,user);return {ok:true};
      }
    }
    const queued=await this.db.query("UPDATE card_runs SET status='cancelled',cancel_requested=true,error='Cancelado pelo usuário.',finished_at=now(),heartbeat_at=now() WHERE id=$1 AND status='queued' RETURNING id",[id]);
    if(queued.length){await this.db.query("INSERT INTO card_run_logs(run_id,stage,message) VALUES($1,'cancelled','Cancelado pelo usuário.')",[id]);return {ok:true}}
    const running=await this.db.query("UPDATE card_runs SET cancel_requested=true WHERE id=$1 AND status='running' RETURNING id",[id]);
    if(running.length){this.controllers.get(id)?.abort();return {ok:true}}
    // The run became terminal after runDetail read it; cancellation is already complete.
    const current=await this.db.one('SELECT status FROM card_runs WHERE id=$1',[id]);
    if(['success','failed','cancelled'].includes(current?.status))return {ok:true};
    throw new HttpException('Execução não pode ser cancelada neste estado.',409);
  }
  async processRun(run:Run){
    this.hostOperations.assertLocalCodeExecutionAllowed(orbitContextRuntime);
    const controller=new AbortController();this.controllers.set(run.id,controller);
    let aiUsage:ExecutionUsage|undefined;
    let recoveryWorkspaceState:RecoveryDiagnostic['workspaceState']='unverified';
    const userCancelled=()=>controller.signal.aborted&&controller.signal.reason?.name==='AbortError';
    const heartbeat=setInterval(()=>void this.db.query("UPDATE card_runs SET heartbeat_at=now() WHERE id=$1 AND status='running' AND worker_id=$2 RETURNING cancel_requested",[run.id,this.runs.workerId]).then(rows=>{if(!rows.length)controller.abort(new Error('A execução deixou de pertencer ao worker.'));else if(rows[0].cancel_requested)controller.abort()}).catch(()=>controller.abort(new Error('A comunicação de ownership do worker foi interrompida.'))),2000);
    try{
      // Detect cancellation that won the race before this worker registered its controller.
      const claim=await this.db.one("SELECT cancel_requested FROM card_runs WHERE id=$1 AND worker_id=$2 AND status='running'",[run.id,this.runs.workerId]);
      if(!claim)throw new Error('A execução deixou de pertencer ao worker.');
      if(claim.cancel_requested){controller.abort();await this.runs.finish(run,'cancelled');return;}
      await this.layouts?.assertExecutionAllowed(run.card_id,run.user_id);
      const card=await this.card(run.card_id,run.user_id,true);
      await this.runs.stage(run.id,'context',`Agente: ${run.agent||'nenhum'}; executor: ${run.executor}; skills: ${run.input.config.skills.join(', ')||'nenhuma'}.`);
      const capturedFacet=run.input.development_facet;
      if(!capturedFacet||!matchesAuthorizedCardSnapshot(run.input.card,card,run.card_revision,this.hostOperations.resourceSecurity.redact)||card.card_revision!==run.card_revision)throw new Error('Snapshot de Desenvolvimento ausente ou desatualizado.');
      this.hostOperations.assertDevelopmentSnapshot(await this.hostOperations.readDevelopmentSnapshot(run.card_id),capturedFacet.revision,capturedFacet);
      await this.verifyExecutionSnapshots(run.card_id,run.input.execution_snapshots);
      assertExecutionWriteScope(run.input.config);
      const capturedCard={...run.input.card,description:developmentDemand(capturedFacet),card_revision:run.card_revision??undefined,workspace_id:card.workspace_id};
      const contextRecord=run.input.context_manifest_id?await this.contextManifests.get(run.input.context_manifest_id):null;
      if((run.input.context_manifest_id||run.input.execution_decision)&&!contextRecord)throw new Error('Manifesto vinculado à execução está indisponível.');
      if(contextRecord)assertExecutionDecision(run.input.execution_decision,{runId:run.id,cardRevision:run.card_revision!,facet:capturedFacet,config:run.input.config,manifestId:contextRecord.id,manifest:contextRecord.manifest,selectedModel:run.input.selected_model});
      let compilerPolicy:ContextCompilerPolicy|null;let knowledgePolicy:KnowledgeRetrievalPolicy|null;
      try{compilerPolicy=this.hostOperations.compilerPolicyForManifest(contextRecord?.manifest??null);}
      catch(error){if(contextRecord)await this.contextManifests.observe(contextRecord.id,{phase:'started',compatibility:{status:'changed',changes:['compilation:policy'],reasons:['A política de compilação do host mudou ou foi desativada.']}});throw error;}
      try{knowledgePolicy=knowledgePolicyForManifest(contextRecord?.manifest??null);}
      catch(error){if(contextRecord)await this.contextManifests.observe(contextRecord.id,{phase:'started',compatibility:{status:'changed',changes:['knowledge:policy'],reasons:['A política capturada de recuperação mudou ou foi desativada.']}});throw error;}
      const resolved=await this.resolved(run.input.config,capturedCard,run.user_id,compilerPolicy,knowledgePolicy,operationalMemorySelection(contextRecord?.manifest),semanticSelectionForManifest(contextRecord?.manifest),contextCompactionForManifest(contextRecord?.manifest),run.id);
      let {project,context}=resolved;const executor=resolved.executor;
      const checkoutRequest=run.input.checkout_request;
      if(checkoutRequest){
        if(run.project_id!==project.id||run.input.config.project_id!==project.id)throw new Error('Projeto do run isolado não corresponde à autorização atual.');
        if(executor.id!==run.executor)throw new Error('Executor atual não corresponde ao snapshot do run.');
        if(!['codex','plugin'].includes(run.executor))throw new Error('Executor sem contrato de checkout isolado homologado pelo host.');
        assertIsolatedChecksForEnqueue(project.config.post_execution_checks);
        for(const integration of run.input.config.integrations)if(!(integration.plugin==='filesystem'&&integration.action==='read')&&!isIsolatedLocalTool(integration.plugin,integration.action))throw new Error('Action sem autoridade de isolamento homologada.');
      }
      let completedResult:ExecutionResult|undefined;
      let coordinationWrites:Promise<unknown>=Promise.resolve();
      const executeProtected=async(lease:WorkspaceWriteLease)=>{
      await coordinationWrites;
      await lease.assertActive();
      const activeCard=await this.card(run.card_id,run.user_id,true);
      if(checkoutRequest&&(activeCard.card_revision!==run.card_revision||activeCard.workspace_id!==card.workspace_id))throw new Error('A revisão ou workspace mudou durante a espera; reconciliação necessária antes de executar.');
      await this.db.query("UPDATE card_runs SET metadata=jsonb_set(metadata,'{write_coordination}',$2::jsonb) WHERE id=$1 AND worker_id=$3",[run.id,JSON.stringify({phase:'active_workspace',owner:lease.owner,resource:lease.resource}),this.runs.workerId]);
      if(contextRecord){
        const authorized=await this.projects.get(project.id,run.user_id);
        if(authorized.root!==(project.authorizationRoot||project.root))throw new Error('A raiz autorizada do projeto mudou durante a espera.');
        const selectedProject=project.authorizationRoot?{...authorized,authorizationRoot:authorized.root,root:project.root,resourcesRoot:project.resourcesRoot}:authorized;
        context=await this.context.build(selectedProject,run.input.config,capturedCard,run.user_id,{workspaceId:card.workspace_id,compilerPolicy:this.hostOperations.compilerPolicyForManifest(contextRecord?.manifest??null),knowledgePolicy:knowledgePolicyForManifest(contextRecord?.manifest??null),memorySelection:operationalMemorySelection(contextRecord?.manifest),semanticSelection:semanticSelectionForManifest(contextRecord?.manifest),compactionSelection:contextCompactionForManifest(contextRecord?.manifest),observationRunId:run.id});
        const activeCard=await this.card(run.card_id,run.user_id);
        if(activeCard.card_revision!==run.card_revision||activeCard.workspace_id!==card.workspace_id)throw new Error('A demanda ou workspace mudou antes da entrega do contexto.');
        const observed=await this.preparedContextManifest(run.id,project,context,run.input.config,capturedCard,run.user_id,checkoutRequest,undefined,contextRecord.manifest);
        const compatibility=await verifyRunContext(this.contextManifests,contextRecord,observed,'started',{boundary:'executor_input',contextHash:observed.material.contextHash,promptHash:observed.material.promptHash,checkoutOwner:lease.owner});
        if(compatibility.status!=='compatible')throw new Error('O contexto capturado ficou incompatível antes da execução; reconciliação necessária.');
      }
      await this.db.query('UPDATE card_runs SET input=input || $2::jsonb WHERE id=$1',[run.id,JSON.stringify({resources:context.resources})]);
      await this.runs.stage(run.id,'resources',`Recursos carregados: ${context.resources.map(x=>x.kind+':'+x.id).join(', ')||'apenas o cartão'}.`);
      const input:ExecutionInput={providerProcessContext:{cardRevision:run.card_revision,agent:run.agent},...(contextRecord&&run.executor==='codex'?{usageBudget:capturedTokenBudget(contextRecord.manifest),onUsage:(receipt:ExecutionUsage)=>{aiUsage=receipt}}:{}),runId:run.id,cardId:run.card_id,userId:run.user_id,projectId:project.id,title:run.input.card.title,prompt:context.prompt,workingDirectory:context.workingDirectory,projectRoot:project.root,permissions:run.input.config.permissions,action:run.action,integrations:run.input.config.integrations,signal:AbortSignal.any([controller.signal,lease.signal]),...(run.input.selected_model?{model:run.input.selected_model}:{}),writeScope:run.input.config.context.write_scope,...(context.compilation&&contextRecord&&run.executor==='codex'?{contextDelivery:{compiledHash:context.compilation.compiledHash,policy:context.compilation.policy,...(contextRecord.manifest.configuration.contextBridge?{dynamicContextBudgetBytes:this.hostOperations.contextHost.bridgePolicyForManifest(contextRecord.manifest)!.limits.maxTotalBytes}:{}),onDelivery:async(receipt:import('./context-manifest').ContextObject)=>{await this.contextManifests.observe(contextRecord.id,{phase:'delivered',compatibility:{status:'compatible',changes:[],reasons:['Material compilado verificado na fronteira do adaptador.']},delivery:receipt})}}}:{})};
      await this.runs.stage(run.id,'executor',`Iniciando ${run.executor}.${run.action}.`);
      if(controller.signal.aborted)throw new Error('Execução cancelada.');
      let result:ExecutionResult;let activeBridge:OpenedContextBridge|undefined;
      const readOnlyCodex=run.executor==='codex'&&run.action!=='implement-feature';
      const verifyScope=readOnlyCodex?await this.hostOperations.workspaceHost.captureFileScope(project.root,[]):input.writeScope===undefined?null:await this.hostOperations.workspaceHost.captureFileScope(project.root,input.writeScope);
      const checks=validateProjectChecks(project.config.post_execution_checks);
      try{
      if(contextRecord&&this.hostOperations.contextHost.bridgePolicyForManifest(contextRecord.manifest)){activeBridge=await this.hostOperations.contextHost.openBridge({db:this.db,projects:this.projects,plugins:this.plugins,record:contextRecord,project,lease,workerId:this.runs.workerId,signal:input.signal,card:async()=>{const card=await this.card(run.card_id,run.user_id,true),facet=await this.hostOperations.readDevelopmentSnapshot(run.card_id);this.hostOperations.assertDevelopmentSnapshot(facet,capturedFacet.revision,capturedFacet);return {...card,title:this.hostOperations.resourceSecurity.redact(card.title),description:developmentDemand(facet)}}});input.contextBridge=activeBridge.handle;}
      await lease.assertActive();
      const currentClaim=await this.db.one("SELECT cancel_requested FROM card_runs WHERE id=$1 AND worker_id=$2 AND status='running'",[run.id,this.runs.workerId]);
      if(!currentClaim)throw new Error('A execução deixou de pertencer ao worker.');
      if(currentClaim.cancel_requested)controller.abort();
      input.signal?.throwIfAborted();
      revalidateExecutionConfiguration(await this.config(run.card_id),run.input.config,contextRecord?.manifest??null);
      const currentCard=await this.card(run.card_id,run.user_id,true);
      if(currentCard.card_revision!==run.card_revision||currentCard.board_id!==card.board_id||currentCard.workspace_id!==card.workspace_id)throw new Error('A identidade do cartão mudou antes da execução.');
      this.hostOperations.assertDevelopmentSnapshot(await this.hostOperations.readDevelopmentSnapshot(run.card_id),capturedFacet.revision,capturedFacet);
      await this.verifyExecutionSnapshots(run.card_id,run.input.execution_snapshots);
      input.signal?.throwIfAborted();
      result=await executor.execute(input);
      if(run.executor!=='plugin')for(const integration of run.input.config.integrations){if(controller.signal.aborted)throw new Error('Execução cancelada.');await this.runs.stage(run.id,'plugin',`Executando ${integration.plugin}.${integration.action}.`);result.outputs.push(await this.plugins.execute(integration,input,{notifications:{publish:(notification)=>this.notifications.publish(integration.plugin,input.userId,notification)}}))}
      if(!result||typeof result.summary!=='string'||!Array.isArray(result.outputs)||result.outputs.length>30||JSON.stringify(result).length>200000)throw new Error('Resultado do executor inválido.');
        if(verifyScope)await verifyScope();
        if(checks.length){await this.runs.stage(run.id,'verification','Executando verificações obrigatórias do projeto.');await this.hostOperations.runProjectChecks(project.root,checks,90000,input.signal);}
        if(controller.signal.aborted)throw new Error('Execução cancelada.');
        if(verifyScope)await verifyScope();
      }catch(error){
        if(verifyScope){
          if(checks.length){const restored=await verifyScope.rollback();recoveryWorkspaceState=restored.length?'changed':'unchanged';if(restored.length)await this.runs.stage(run.id,'verification','As alterações da execução reprovada foram restauradas.');}
          else {const changed=await verifyScope();recoveryWorkspaceState=changed.length?'changed':'unchanged';}
        }
        throw error;
      }finally{if(activeBridge)await activeBridge.close().catch(()=>console.error('Context Bridge close audit unavailable.'));}
      if(contextRecord)await finalRunContext(this.contextManifests,contextRecord,async()=>{
        const activeCard=await this.card(run.card_id,run.user_id),authorized=await this.projects.get(project.id,run.user_id);
        const currentProject=project.authorizationRoot?{...authorized,root:project.root,resourcesRoot:project.resourcesRoot,authorizationRoot:authorized.root}:authorized;
        const currentConfig=revalidateExecutionConfiguration(await this.config(run.card_id),run.input.config,contextRecord.manifest);
        const facet=await this.hostOperations.readDevelopmentSnapshot(run.card_id);
        this.hostOperations.assertDevelopmentSnapshot(facet,capturedFacet.revision,capturedFacet);
        const observed=await this.context.build(currentProject,currentConfig,{...activeCard,title:this.hostOperations.resourceSecurity.redact(activeCard.title),description:developmentDemand(facet)},run.user_id,{workspaceId:activeCard.workspace_id,compilerPolicy:this.hostOperations.compilerPolicyForManifest(contextRecord.manifest),knowledgePolicy:knowledgePolicyForManifest(contextRecord.manifest),memorySelection:operationalMemorySelection(contextRecord.manifest),semanticSelection:semanticSelectionForManifest(contextRecord.manifest),compactionSelection:contextCompactionForManifest(contextRecord.manifest),observationRunId:run.id});
        return this.preparedContextManifest(run.id,currentProject,observed,currentConfig,activeCard,run.user_id,checkoutRequest,undefined,contextRecord.manifest);
      });
      await lease.assertActive();
      await this.hostOperations.contextHost.captureDiscoveries({db:this.db,projects:this.projects,record:contextRecord,project,lease,workerId:this.runs.workerId,signal:input.signal,output:result.outputs,authorizeCard:()=>this.card(run.card_id,run.user_id)});
      completedResult=result;
      };
      if(checkoutRequest){
        await this.hostOperations.workspaceHost.validateIsolation({...project,workspace_id:card.workspace_id},checkoutRequest);
        await this.hostOperations.workspaceHost.withIsolatedCheckout({queue:'card_runs',authorizedProjectRoot:project.root,runId:run.id,cardId:run.card_id,cardRevision:run.card_revision??null,projectId:project.id,workspaceId:card.workspace_id,request:checkoutRequest,signal:controller.signal,onState:phase=>{
          coordinationWrites=coordinationWrites.then(()=>this.db.query("UPDATE card_runs SET metadata=jsonb_set(metadata,'{write_coordination}',COALESCE(metadata->'write_coordination','{}'::jsonb)||$2::jsonb) WHERE id=$1 AND worker_id=$3",[run.id,JSON.stringify({phase,mode:'isolated'}),this.runs.workerId])).catch(()=>controller.abort(new Error('Persistência da coordenação isolada falhou.')));
        }},async(checkout,lease)=>{
          const original=project;
          project={...original,authorizationRoot:original.root,root:checkout.root,resourcesRoot:resolve(checkout.root,relative(original.root,original.resourcesRoot))};
          context=await this.context.build(project,run.input.config,capturedCard,run.user_id,{workspaceId:card.workspace_id,compilerPolicy:this.hostOperations.compilerPolicyForManifest(contextRecord?.manifest??null),knowledgePolicy:knowledgePolicyForManifest(contextRecord?.manifest??null),memorySelection:operationalMemorySelection(contextRecord?.manifest),semanticSelection:semanticSelectionForManifest(contextRecord?.manifest),compactionSelection:contextCompactionForManifest(contextRecord?.manifest),observationRunId:run.id});
          await this.hostOperations.withIsolatedExecution({runId:run.id,queue:'card_runs',root:checkout.root,baseCommit:checkoutRequest.baseCommit,cardRevision:run.card_revision??null},()=>executeProtected(lease));
        });
      }else{
      await this.hostOperations.workspaceHost.withWriteLease({queue:'card_runs',runId:run.id,cardId:run.card_id,projectId:project.id,projectRoot:project.root,workingDirectory:context.workingDirectory,signal:controller.signal,onState:phase=>{
        coordinationWrites=coordinationWrites.then(async()=>{
          await this.db.query("UPDATE card_runs SET metadata=jsonb_set(metadata,'{write_coordination}',COALESCE(metadata->'write_coordination','{}'::jsonb)||$2::jsonb) WHERE id=$1 AND worker_id=$3",[run.id,JSON.stringify({phase,requested_root:project.root}),this.runs.workerId]);
          if(phase==='waiting_workspace'||phase==='active_workspace')await this.runs.stage(run.id,phase,phase==='waiting_workspace'?'Aguardando exclusividade física do workspace.':'Exclusividade física adquirida.');
        }).catch(()=>controller.abort(new Error('Não foi possível persistir a coordenação do workspace.')));
      }},executeProtected);
      }
      await coordinationWrites;
      if(!completedResult)throw new Error('Execução terminou sem resultado protegido.');
      await this.runs.stage(run.id,'result','Persistindo resultado.');
      await this.runs.finish(run,userCancelled()?'cancelled':'success',completedResult);
      if(!controller.signal.aborted)await this.features.notify(run.user_id,card.board_id,run.card_id,'card_execution','Execução concluída',`A execução do cartão “${run.input.card.title}” foi concluída.`);
    }catch(error){
      const cancelled=userCancelled();
      const diagnostic=diagnoseRecoveryFailure(error,aiUsage,recoveryWorkspaceState);
      const toolFailure=localToolFailureOutput(error);
      const failureOutput=toolFailure?{...toolFailure,...(aiUsage?{aiUsage}:{})}:aiUsage?{summary:'Consumo observado na execução encerrada.',outputs:[],aiUsage}:undefined;
      await this.runs.finish(run,cancelled?'cancelled':'failed',!cancelled&&run.input.recovery_policy?{...(failureOutput??{summary:'Falha diagnosticada pelo host de execução.',outputs:[]}),recoveryDiagnostic:diagnostic}:failureOutput,this.hostOperations.resourceSecurity.redact((error as Error).message));
      if(!controller.signal.aborted){const card=await this.card(run.card_id,run.user_id).catch(()=>null);if(card)await this.features.notify(run.user_id,card.board_id,run.card_id,'card_execution','Falha na execução',`A execução do cartão “${run.input.card.title}” falhou: ${this.hostOperations.resourceSecurity.redact((error as Error).message)}`)}
    }finally{clearInterval(heartbeat);this.controllers.delete(run.id);const row=await this.db.one('SELECT board_id FROM lists WHERE id=(SELECT list_id FROM cards WHERE id=$1)',[run.card_id]);if(row)this.events.boardChanged(row.board_id,'orbit')}
  }
  async acceptWorkspaceRun(input:WorkspaceRunInput,forgeProjectId:string){
    if(String(orbitContextRuntime)!=='dev')throw new HttpException('Execução remota disponível somente no Forge.',503);
    const existing=await this.workspaceRuns.enqueue(input,forgeProjectId);
    return {id:existing.source_run_id,status:existing.status};
  }
  async workspaceRunDetail(actorId:string,sourceRunId:string,forgeProjectId:string,afterLogId='0'){return this.workspaceRuns.detail(actorId,sourceRunId,forgeProjectId,afterLogId)}
  async cancelWorkspaceRun(actorId:string,sourceRunId:string,forgeProjectId:string){
    const cancelled=await this.workspaceRuns.cancel(actorId,sourceRunId,forgeProjectId);if(!cancelled)return null;
    this.workspaceRunControllers.get(sourceRunId)?.abort(new Error('Execução cancelada pelo Workspace.'));
    return {id:sourceRunId,status:cancelled.status};
  }
  /** A durable terminal parent remains eligible after worker restart. Child
   * insertion and the parent link share the Card transaction; a stable key
   * prevents duplicate attempts even if more than one process observes it. */
  private async advanceRecovery(){
    const parent=await this.db.one<Run&{output:ExecutionResult|null}>(`SELECT r.* FROM card_runs r JOIN users u ON u.id=r.user_id
      WHERE r.status='failed' AND r.input ? 'recovery_policy' AND NOT COALESCE(r.metadata,'{}'::jsonb) ? 'recovery'
      AND NOT u.disabled AND COALESCE(u.preferences->>'codexQueuePaused','false')<>'true'
      ORDER BY r.created_at,r.id LIMIT 1`);
    if(!parent)return;
    const intervention=async(reason:string)=>{
      const client=await this.db.pool.connect();let updated=false;
      try{
        await client.query('BEGIN');
        const result=await client.query(`UPDATE card_runs SET metadata=COALESCE(metadata,'{}'::jsonb)||jsonb_build_object('recovery',$2::jsonb)
          WHERE id=$1 AND status='failed' AND NOT COALESCE(metadata,'{}'::jsonb) ? 'recovery' RETURNING id`,[parent.id,JSON.stringify({status:'intervention',reason})]);
        updated=!!result.rowCount;
        if(updated)await this.runs.log(client,parent.id,'recovery',`Recuperação encaminhada para intervenção: ${reason}.`);
        await client.query('COMMIT');
      }catch(error){await client.query('ROLLBACK').catch(()=>undefined);throw error;}finally{client.release();}
      if(!updated)return;
      const card=await this.card(parent.card_id,parent.user_id).catch(()=>null);
      if(card){this.events.boardChanged(card.board_id,'orbit');await this.features.notify(parent.user_id,card.board_id,parent.card_id,'card_execution','Recuperação requer intervenção','A execução não pode prosseguir automaticamente. Revise os recibos e a demanda.');}
    };
    try{
      const card=await this.card(parent.card_id,parent.user_id,true),facet=await this.hostOperations.readDevelopmentSnapshot(parent.card_id);
      if(!parent.input.development_facet||card.card_revision!==parent.card_revision){await intervention('revision_changed');return;}
      this.hostOperations.assertDevelopmentSnapshot(facet,parent.input.development_facet.revision,parent.input.development_facet);
      const record=parent.input.context_manifest_id?await this.contextManifests.get(parent.input.context_manifest_id):null;
      if(!record||record.manifest.identity.actorId!==parent.user_id||record.manifest.identity.projectId!==parent.project_id||record.manifest.identity.cardId!==parent.card_id||record.manifest.identity.workspaceId!==(card.workspace_id??null)){await intervention('missing_execution_authority');return;}
      assertExecutionDecision(parent.input.execution_decision,{runId:parent.id,cardRevision:card.card_revision,facet,config:parent.input.config,manifestId:record.id,manifest:record.manifest,selectedModel:parent.input.selected_model});
      const decisionHash=(parent.input.execution_decision as {integrityHash?:unknown}|undefined)?.integrityHash;
      if(typeof decisionHash!=='string'){await intervention('missing_execution_authority');return;}
      const config=await this.config(card.id);revalidateExecutionConfiguration(config,parent.input.config,record.manifest);
      const project=await this.projects.get(parent.project_id,parent.user_id),policy=projectRecoveryPolicy(project.config);
      if(!policy||hashContextValue(policy)!==hashContextValue(parent.input.recovery_policy)||hashContextValue(policy)!==hashContextValue(record.manifest.configuration.executionRecoveryPolicy)||record.manifest.configuration.projectConfigurationHash!==hashContextValue(project.config)){await intervention('policy_changed');return;}
      const diagnostic=recoveryDiagnostic(parent.output?.recoveryDiagnostic),prior=capturedRecoveryAttempt(record.manifest);
      if(hashContextValue(prior)!==hashContextValue(parent.input.execution_recovery??null)){await intervention('recovery_binding_changed');return;}
      const requestedHash=record.manifest.configuration.requestedConfigHash;
      const capacityEvidence=diagnostic?.kind==='model_capacity'&&!parent.input.requested_model&&typeof requestedHash==='string'
        ?priorModelCapacityEvidence((await this.previousBudgetAttempts(card.id,card.card_revision,facet.revision,project.id)).filter(row=>row.id===parent.id),record.manifest.material.promptHash,requestedHash,modelRoutingPolicy(project.config.model_routing,parent.action)):undefined;
      const planInput={policy,parentRunId:parent.id,decisionHash,agent:parent.agent,action:parent.action,executor:parent.executor,integrations:config.integrations,diagnostic,prior,capacityVerified:!!capacityEvidence,specialist:null as string|null};
      const findSpecialist=async()=>{
        for(const candidate of policy.specialists[parent.action]??[]){
          if(candidate===parent.agent||candidate===prior?.principalAgent)continue;
          if(await authorizedRecoverySpecialist(project,config,candidate,id=>this.projects.document(project,'agents',id)))return candidate;
        }
        return null;
      };
      let plan=planExecutionRecovery(planInput);
      if(plan.status==='intervention'&&['capacity_unavailable','no_eligible_specialist'].includes(plan.reason))plan=planExecutionRecovery({...planInput,specialist:await findSpecialist()});
      if(plan.status==='intervention'){await intervention(plan.reason);return;}
      const request={request_key:`orbit-recovery:${parent.id}`,expected_card_revision:card.card_revision,expected_development_facet_revision:facet.revision,...(parent.input.checkout_request?{workspace_mode:'isolated' as const}:{}),...(parent.input.requested_model?{model:parent.input.requested_model}:{})};
      try{await this.enqueue(card.id,parent.user_id,request,plan.attempt);}
      catch(error){
        const response=error instanceof HttpException?error.getResponse():null;
        if(plan.attempt.strategy!=='model_escalation'||!response||typeof response!=='object'||(response as {code?:unknown}).code!=='recovery_model_unavailable')throw error;
        const fallback=planExecutionRecovery({...planInput,capacityVerified:false,specialist:await findSpecialist()});
        if(fallback.status==='intervention'){await intervention(fallback.reason);return;}
        await this.enqueue(card.id,parent.user_id,request,fallback.attempt);
      }
    }catch{await intervention('preparation_rejected');}
  }
  async tick(){
    if((!canExecuteCodeLocally(orbitContextRuntime)&&String(orbitContextRuntime)!=='prod')||this.active||this.stopping)return;this.active=true;
    try{
      if(String(orbitContextRuntime)==='prod'){
        if(Date.now()<this.nextRecoveryPollAt)return;
        this.nextRecoveryPollAt=Date.now()+10_000;
        const remote=await this.db.one<{id:string;user_id:string;card_id:string}>(`SELECT id,user_id,card_id FROM card_runs WHERE input ? 'recovery_policy'
          AND status IN ('queued','running') AND metadata #>> '{forge_remote,state}' IN ('dispatched','queued','running') AND metadata #>> '{forge_remote,dispatch_digest}' IS NOT NULL
          ORDER BY heartbeat_at NULLS FIRST,created_at LIMIT 1`);
        if(remote)await this.card(remote.card_id,remote.user_id,false,true).then(()=>this.syncForgeRun(remote.id,remote.user_id)).catch(()=>undefined);
        await this.advanceRecovery();return;
      }
      await this.db.query("UPDATE card_runs SET status='failed',error='Worker interrompido. O workspace pode exigir revisão de quarentena.',finished_at=now() WHERE status='running' AND heartbeat_at<now()-interval '2 minutes'");
      const run=await this.runs.claim();if(run)await this.processRun(run);else{const remote=await this.workspaceRuns.claim();if(remote)await this.processWorkspaceRun(remote)}
      await this.advanceRecovery();
    }catch(error){console.error('Execution worker:',this.hostOperations.resourceSecurity.redact((error as Error).message))}finally{this.active=false}
  }
  private async processWorkspaceRun(run:WorkspaceRun){
    this.hostOperations.assertLocalCodeExecutionAllowed(orbitContextRuntime);
    const controller=new AbortController(),id=run.source_run_id;
    this.workspaceRunControllers.set(id,controller);
    const heartbeat=setInterval(()=>void this.workspaceRuns.heartbeat(id,controller).catch(()=>controller.abort(new Error('A comunicação de ownership da execução remota foi interrompida.'))),2000);heartbeat.unref();
    let output:(ExecutionResult&{fileScopeEvidence?:unknown})|undefined;
    let aiUsage:ExecutionUsage|undefined;
    let recoveryWorkspaceState:RecoveryDiagnostic['workspaceState']='unverified';
    let deterministic=false,recoveryEnabled=false;
    try{
      const input=validateWorkspaceRunInput(run.input);recoveryEnabled=input.recoveryEnabled===true;
      deterministic=input.executor==='plugin';
      if(input.sourceRunId!==id||input.actorId!==run.actor_id||input.sourceCardId!==run.source_card_id||input.sourceProjectId!==run.source_project_id||input.cardRevision!==run.card_revision||input.contextManifestId!==run.context_manifest_id||input.contextManifestHash!==run.context_manifest_hash||input.promptHash!==run.prompt_hash||input.dispatchDigest!==run.dispatch_digest)throw new Error('Snapshot persistido diverge do contrato da execução.');
      if(input.action==='implement-feature'&&(!input.permissions.includes('filesystem.write')||!input.permissions.includes('process.execute')))throw new Error('Permissões insuficientes para implementar código.');
      if(!input.permissions.includes('filesystem.read')||!deterministic&&!input.permissions.includes('process.execute'))throw new Error('Permissões insuficientes para execução no Forge.');
      await this.workspaceRuns.stage(id,'authorization','Revalidando cartão, permissões e manifesto no Workspace.');
      const authorization={operation:'authorize_run',actorId:input.actorId,sourceRunId:input.sourceRunId,sourceCardId:input.sourceCardId,sourceProjectId:input.sourceProjectId,cardRevision:input.cardRevision,developmentFacetRevision:input.developmentFacetRevision,developmentFacetHash:input.developmentFacetHash,contextManifestId:input.contextManifestId,contextManifestHash:input.contextManifestHash,promptHash:input.promptHash,dispatchDigest:input.dispatchDigest};
      const source=await this.hostOperations.authorizeWorkspaceRun(authorization,id);
      const forgeActorId=await this.hostOperations.resolveForgeRunActor(run.actor_id,source.actorEmail);
      if(input.contextDeliveryHash&&(!source.contextDelivery||hashContextValue(source.contextDelivery)!==input.contextDeliveryHash)||input.projectChecksHash&&(!source.projectChecks||hashContextValue(source.projectChecks)!==input.projectChecksHash))throw new Error('Políticas remotas divergentes do snapshot autorizado.');
      if(source.contextDelivery&&(deterministic||source.contextDelivery.compiledHash!==input.promptHash))throw new Error('Entrega compilada remota incompatível.');
      const reauthorize=async()=>{
        const current=await this.hostOperations.authorizeWorkspaceRun(authorization,id);
        if(await this.hostOperations.resolveForgeRunActor(run.actor_id,current.actorEmail)!==forgeActorId)throw new Error('Identidade do Forge mudou durante a execução.');
        if(!isDeepStrictEqual(current.contextDelivery,source.contextDelivery)||!isDeepStrictEqual(current.projectChecks,source.projectChecks))throw new Error('Políticas remotas mudaram durante a execução.');
        await this.projects.get(run.forge_project_id,forgeActorId);
      };
      const project=await this.projects.get(run.forge_project_id,forgeActorId);
      const workingDirectory=await this.hostOperations.resourceSecurity.safePath(project.root,input.workingDirectory,'directory');
      const executor=this.executors.get(input.executor??'codex');
      const targetChecks=validateProjectChecks(project.config.post_execution_checks);
      if(source.projectChecks&&!isDeepStrictEqual(source.projectChecks,targetChecks))throw new Error('Verificações obrigatórias divergem entre os projetos Workspace e Forge.');
      const targetPermissions=stringList(project.config.permissions,'permissions');
      const targetCeiling=targetPermissions.length?targetPermissions:['filesystem.read','process.execute'];
      if(input.permissions.some(permission=>!targetCeiling.includes(permission)))throw new Error('O projeto Forge não autoriza as permissões capturadas.');
      if(targetChecks.length&&!input.permissions.includes('process.execute'))throw new Error('Verificações obrigatórias exigem process.execute.');
      if(deterministic){
        const allowed=stringList(project.config.permissions,'permissions');
        if(allowed.length&&!allowed.includes('filesystem.read')||!stringList(project.config.plugins,'plugins').includes('filesystem')||validateProjectChecks(project.config.post_execution_checks).length)throw new Error('O projeto Forge não autoriza esta leitura determinística.');
        const selectedPlugins=stringList(project.config.plugins,'plugins');
        for(const integration of input.integrations!){
          if(!selectedPlugins.includes(integration.plugin))throw new Error('Ferramenta indisponível para este projeto Forge.');
          this.plugins.validate(integration,input.permissions);
        }
      }
      const action=executor.actions.find(item=>item.id===input.action);
      if(!action||action.permissions.some(permission=>!input.permissions.includes(permission)))throw new Error('A ação do executor exige permissões que não foram autorizadas.');
      await this.workspaceRuns.stage(id,'context','Manifesto e contexto autorizados pelo Workspace.');
      await this.hostOperations.workspaceHost.withWriteLease({queue:'workspace_remote_runs',runId:id,cardId:input.sourceCardId,projectId:project.id,projectRoot:project.root,workingDirectory,signal:controller.signal},async lease=>{
        await this.workspaceRuns.stage(id,'executor',deterministic?'Executando ferramentas determinísticas na raiz validada do Forge.':'Executando Codex na raiz validada do Forge.');
        const verifyScope=deterministic?null:input.action!=='implement-feature'?await this.hostOperations.workspaceHost.captureFileScope(project.root,[]):input.writeScope?.length?await this.hostOperations.workspaceHost.captureFileScope(project.root,input.writeScope):null;
        try{
        await lease.assertActive();await reauthorize();await lease.assertActive();
        controller.signal.throwIfAborted();
        let remoteBridge:ContextBridgeExecutorHandle|undefined;
        let closeRemoteBridge:(()=>Promise<void>)|undefined;
        try{
          if(source.contextDelivery?.dynamicContextBudgetBytes){
            const opened=await this.hostOperations.callWorkspaceGateway({...authorization,operation:'bridge_open',ownerId:lease.owner},10_000,id);
            const descriptor=opened.bridge as import('./context-manifest').ContextObject|undefined;
            if(opened.authorized!==true||opened.dispatchDigest!==input.dispatchDigest||!descriptor||!isId(descriptor.bridgeId)||descriptor.runId!==id||descriptor.manifestId!==input.contextManifestId||descriptor.compiledHash!==input.promptHash||descriptor.readOnly!==true)throw new Error('Vínculo remoto do Bridge inválido.');
            const binding={sourceRunId:id,actorId:input.actorId,dispatchDigest:input.dispatchDigest,ownerId:lease.owner,bridgeId:descriptor.bridgeId};
            closeRemoteBridge=async()=>{await this.hostOperations.callWorkspaceGateway({...binding,operation:'bridge_close'},8_000,id)};
            remoteBridge={descriptor,codexMcp:true,signal:AbortSignal.any([controller.signal,lease.signal]),exchange:async request=>{await lease.assertActive();const result=await this.hostOperations.callWorkspaceGateway({...binding,operation:'bridge_exchange',request},8_000,id);await lease.assertActive();if(!Object.hasOwn(result,'response'))throw new Error('Resposta remota do Bridge inválida.');return result.response;}};
          }
          output=await executor.execute({providerProcessContext:{cardRevision:input.cardRevision,projectId:input.sourceProjectId,actorId:input.actorId},runId:id,cardId:input.sourceCardId,userId:forgeActorId,projectId:project.id,title:input.title,prompt:input.prompt,workingDirectory,projectRoot:project.root,permissions:input.permissions,action:input.action,integrations:input.integrations??[],signal:AbortSignal.any([controller.signal,lease.signal]),model:input.model,usageBudget:source.contextDelivery?.usageBudget,onUsage:receipt=>{aiUsage=receipt},writeScope:input.writeScope,...(source.contextDelivery?{contextDelivery:{...source.contextDelivery,onDelivery:async receipt=>{await lease.assertActive();await this.hostOperations.authorizeWorkspaceRun({...authorization,operation:'record_delivery',receipt},id);await lease.assertActive()}}}:{}),...(remoteBridge?{contextBridge:remoteBridge}:{}),onProgress:message=>this.workspaceRuns.stage(id,'executor',message)});
        }finally{if(closeRemoteBridge)await closeRemoteBridge();}
        if(!output||typeof output.summary!=='string'||!Array.isArray(output.outputs)||output.outputs.length>30||Buffer.byteLength(JSON.stringify(output))>199744)throw new Error('Resultado do executor inválido.');
        if(deterministic){
          await this.workspaceRuns.stage(id,'verification','Verificando leituras e recibos das ferramentas autorizadas.');
          if(output.outputs.length!==input.integrations!.length)throw new Error('Quantidade de resultados divergente.');
          const reads:{path:string;sha256:string;bytes:number}[]=[];
          const receipts:{tool:string;validation:'independent_file_hash'|'receipt_contract';inputBytes:number;resultBytes:number}[]=[];
          for(const [index,integration] of input.integrations!.entries()){
            controller.signal.throwIfAborted();
            const item=output.outputs[index];
            if(integration.plugin==='filesystem'){
              const path=String(integration.config!.path),current=await this.hostOperations.resourceSecurity.readResource(project.root,path);
              if(item.type!=='text'||item.label!==path||item.value!==current||this.hostOperations.resourceSecurity.containsSecretText(current))throw new Error('Leitura não verificada ou contém material reservado.');
              reads.push({path,sha256:hashContextText(current),bytes:Buffer.byteLength(current)});
              continue;
            }
            const receipt=verifyLocalToolReceipt(item,integration.action);
            let validation:'independent_file_hash'|'receipt_contract'='receipt_contract';
            if(integration.action==='inspect-file'){
              const file=await this.hostOperations.resourceSecurity.safePath(project.root,String(integration.config!.path),'file',10_000_000);
              const hash=createHash('sha256');let bytes=0;
              for await(const chunk of createReadStream(file,{signal:controller.signal})){bytes+=chunk.length;if(bytes>10_000_000)throw new Error('Arquivo alterado durante a verificação.');hash.update(chunk);}
              const current={path:relative(await realpath(project.root),file).replaceAll('\\','/'),bytes,sha256:hash.digest('hex')};
              if(!isDeepStrictEqual(receipt.data,current))throw new Error('Fingerprint de arquivo divergente da inspeção.');
              validation='independent_file_hash';
            }
            receipts.push({tool:receipt.tool,validation,inputBytes:receipt.inputBytes,resultBytes:receipt.resultBytes});
          }
          await reauthorize();
          if(reads.length)output.outputs.push({type:'verification',label:'Verificação independente das leituras',value:{kind:'read_only_filesystem',reads}});
          if(receipts.length)output.outputs.push({type:'verification',label:'Recibos de ferramentas verificados',value:{kind:'local_tool_receipts',receipts}});
          if(Buffer.byteLength(JSON.stringify(output))>199744)throw new Error('Resultado verificado excede o limite.');
        }
        if(!deterministic&&targetChecks.length){if(verifyScope)await verifyScope();await this.workspaceRuns.stage(id,'verification','Executando verificações obrigatórias do projeto no Forge.');await this.hostOperations.runProjectChecks(project.root,targetChecks,90000,AbortSignal.any([controller.signal,lease.signal]));if(verifyScope)await verifyScope();}
        try{
          const budget=Math.min(64000,199744-Buffer.byteLength(JSON.stringify(output))-128);
          output.fileScopeEvidence=verifyScope&&budget>=512?await verifyScope.evidence(budget):{version:1,status:'unavailable',reason:deterministic?'read_only_action_no_diff_capture':verifyScope?'result_limit':'write_scope_missing'};
        }catch{output.fileScopeEvidence={version:1,status:'unavailable',reason:'capture_failed'}}
        if(verifyScope)await verifyScope();
        await lease.assertActive();
        }catch(error){
          if(recoveryEnabled&&verifyScope&&!controller.signal.aborted){const changed=await verifyScope();recoveryWorkspaceState=changed.length?'changed':'unchanged';}
          throw error;
        }
      });
      await this.workspaceRuns.finish(id,'success',output);
    }catch(error){
      const diagnostic=diagnoseRecoveryFailure(error,aiUsage,recoveryWorkspaceState);
      const toolFailure=localToolFailureOutput(error);
      const existingOutput=output??toolFailure??(aiUsage?{summary:'Consumo observado na execução encerrada.',outputs:[],aiUsage}:undefined);
      const failureOutput=deterministic?toolFailure:!recoveryEnabled||controller.signal.aborted?existingOutput:{...(existingOutput??{summary:'Falha diagnosticada pelo host de execução.',outputs:[]}),...(aiUsage?{aiUsage}:{}),recoveryDiagnostic:diagnostic};
      await this.workspaceRuns.finish(id,controller.signal.aborted?'cancelled':'failed',failureOutput,this.hostOperations.resourceSecurity.redact((error as Error).message));
    }
    finally{clearInterval(heartbeat);this.workspaceRunControllers.delete(id)}
  }
}
