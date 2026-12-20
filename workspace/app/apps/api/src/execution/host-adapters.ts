import {knowledgeRuntime} from './knowledge-runtime';
import {localToolsPlugin} from '../plugins/local-tools.plugin';
import type {DatabasePort} from '../database-port';
import type {ExecutionHostOperations} from './host-operations';
import {composeExecutionAdapters} from './executor-composition';
import {contextTechnicalState} from './context-technical-state';
import {ContextBridgeRepository} from './context-bridge-repository';
import {authorizeWorkspaceRun,callForgeRunGateway,callWorkspaceGateway,resolveForgeRunActor,verifiedRunActorEmail} from './forge-run-service-client';

export function composeExecutionHostOperations(db:DatabasePort):ExecutionHostOperations{
  const bridge=new ContextBridgeRepository(db);
  return {
    composeExecutors:composeExecutionAdapters,
    knowledgeRuntime,
    registerLocalTools:plugins=>plugins.register(localToolsPlugin),
    contextTechnicalState,
    bridgeHistory:(manifestId,limit)=>bridge.history(manifestId,limit),
    authorizeWorkspaceRun,callForgeRunGateway,callWorkspaceGateway,
    verifiedRunActorEmail:actorId=>verifiedRunActorEmail(db,actorId),
    resolveForgeRunActor:(actorId,email)=>resolveForgeRunActor(db,actorId,email),
  };
}
