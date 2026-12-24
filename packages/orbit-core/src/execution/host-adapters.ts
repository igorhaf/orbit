import * as resourceSecurity from './security';
import {discoveryConfiguration} from './discovery-journal';
import {captureIsolationRequest,validateIsolationRequest,withIsolatedCheckout} from './isolated-checkout';
import {withWorkspaceWriteLease} from './workspace-coordinator';
import {captureFileScope} from './file-scope';
import {cardContextBridgePolicyFromHost,contextBridgePolicyForManifest,bridgeConfiguration,openContextBridge} from './context-bridge-host';
import {captureExecutionDiscoveries,readExecutionDiscoveries} from './discovery-journal-host';
import {createContextOperationObserver} from '../infrastructure/context-operation-observations';
import {contextCompilerPolicyFromHost,compilerPolicyForManifest} from './context-compiler-host';
import {runProjectChecks} from './project-checks';
import {withIsolatedExecution} from './isolated-execution-policy';
import {createCardContextReader} from '../card-contexts';
import {RunRepository} from './run-repository';
import {WorkspaceRunRepository} from './workspace-run-repository';
import {assertDevelopmentSnapshot,readDevelopmentSnapshot} from '../plugins/card-facet-store';
import {assertAiCodeDevelopmentAllowed,assertLocalCodeExecutionAllowed} from './runtime-code-policy';
import {NotificationPublisherUseCases} from '../application/notification-delivery';
import {PostgresNotificationDeliveryStore} from '../infrastructure/notification-delivery-store';
import {createOperationalMemoryReader} from './operational-memory';
import {createKnowledgeRuntime} from './knowledge-runtime';
import {OrbitEmbeddingsService} from '../plugins/ai/embeddings';
import type {IntegrationObserver} from '../plugins/integration-observation';
import {localToolsPlugin} from '../plugins/local-tools.plugin';
import {filesystemPlugin} from './registries';
import type {DatabasePort} from '../database-port';
import type {ExecutionHostOperations} from './host-operations';
import {composeExecutionAdapters} from './executor-composition';
import {createProviderProcessObserver} from '../infrastructure/provider-process-observations';
import {contextTechnicalState} from './context-technical-state';
import {ContextBridgeRepository} from './context-bridge-repository';
import {authorizeWorkspaceRun,callForgeRunGateway,callWorkspaceGateway,resolveForgeRunActor,verifiedRunActorEmail} from './forge-run-service-client';

export function composeExecutionHostOperations(db:DatabasePort,observer?:IntegrationObserver):ExecutionHostOperations{
  const knowledgeRuntime=createKnowledgeRuntime(new OrbitEmbeddingsService(observer));
  const bridge=new ContextBridgeRepository(db);
  return {
    composeExecutors:(plugins,notifications)=>composeExecutionAdapters(plugins,notifications,createProviderProcessObserver(db)),
    notificationPublisher:new NotificationPublisherUseCases(new PostgresNotificationDeliveryStore(db)),
    resourceSecurity,
    currentCompilerPolicy:()=>contextCompilerPolicyFromHost(),
    compilerPolicyForManifest,runProjectChecks,withIsolatedExecution,
    knowledgeRuntime,
    operationalMemory:createOperationalMemoryReader(db),
    cardContexts:createCardContextReader(db),
    contextObservations:createContextOperationObserver(db),
    contextHost:{cardBridgePolicy:cardContextBridgePolicyFromHost,bridgePolicyForManifest:contextBridgePolicyForManifest,bridgeConfiguration,openBridge:input=>openContextBridge(input,knowledgeRuntime),discoveryConfiguration,captureDiscoveries:captureExecutionDiscoveries,readDiscoveries:readExecutionDiscoveries},
    workspaceHost:{captureIsolation:captureIsolationRequest,validateIsolation:validateIsolationRequest,withIsolatedCheckout:(identity,callback)=>withIsolatedCheckout(db,identity,callback),withWriteLease:(request,callback)=>withWorkspaceWriteLease(db,request,callback),captureFileScope},
    runs:new RunRepository(db),
    workspaceRuns:new WorkspaceRunRepository(db),
    readDevelopmentSnapshot:cardId=>readDevelopmentSnapshot(db,cardId),
    assertDevelopmentSnapshot,assertAiCodeDevelopmentAllowed,assertLocalCodeExecutionAllowed,
    registerLocalTools:plugins=>{plugins.register(filesystemPlugin());plugins.register(localToolsPlugin);},
    contextTechnicalState,
    bridgeHistory:(manifestId,limit)=>bridge.history(manifestId,limit),
    authorizeWorkspaceRun:(payload,runId)=>authorizeWorkspaceRun(payload,observer,runId),
    callForgeRunGateway:(payload,runId)=>callForgeRunGateway(payload,observer,runId),
    callWorkspaceGateway:(payload,timeoutMs,runId)=>callWorkspaceGateway(payload,timeoutMs,observer,runId),
    verifiedRunActorEmail:actorId=>verifiedRunActorEmail(db,actorId),
    resolveForgeRunActor:(actorId,email)=>resolveForgeRunActor(db,actorId,email),
  };
}
