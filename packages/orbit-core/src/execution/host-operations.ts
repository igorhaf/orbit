import type {IsolatedExecutionContext} from '../ports/execution-isolation';
import type {ContextManifest} from './context-manifest';
import type {ContextCompilerPolicy} from './context-compiler';
import type {RunStore,WorkspaceRunStore} from '../ports/execution-run-store';
import type {DevelopmentFacetSnapshot} from '../domain/development-facet';
import type {CardContextReader} from '../ports/card-context-reader';
import type {OperationalMemoryReader} from '../ports/operational-memory';
import type {KnowledgeRuntime} from '../ports/knowledge-runtime';
import type {ContextObject} from './context-manifest';
import type {ContextDeliveryDescriptor} from './context-delivery';
import type {StoredBridgeAuditEvent} from './context-bridge-contract';
import type {ExecutorRegistryPort,PluginRegistryPort} from '../ports/plugin-registry';
import type {PluginNotifications} from '../plugins/notifications';

export const BOARD_CHANGE_PUBLISHER=Symbol.for('orbit.board-change-publisher');
export interface BoardChangePublisher {boardChanged(boardId:string,source:string):void;}
export const EXECUTION_HOST_OPERATIONS=Symbol.for('orbit.execution-host-operations');
export const EXECUTOR_COMPOSITION=Symbol('ORBIT_EXECUTOR_COMPOSITION');
export type ExecutorComposition=(plugins:PluginRegistryPort,notifications:PluginNotifications)=>ExecutorRegistryPort;
export type TechnicalCheckoutReference={baseCommit:string;reference:string;branch:string|null;sourceIdentity:{dev:number;ino:number}};
export type TechnicalContextState={git:ContextObject|null;checkout:ContextObject};
export interface ExecutionHostOperations {
  composeExecutors:ExecutorComposition;
  currentCompilerPolicy():ContextCompilerPolicy|null;
  compilerPolicyForManifest(manifest:ContextManifest|null):ContextCompilerPolicy|null;
  runProjectChecks(root:string,checks:string[][],timeout?:number,signal?:AbortSignal):Promise<void>;
  withIsolatedExecution<T>(context:IsolatedExecutionContext,callback:()=>Promise<T>):Promise<T>;
  knowledgeRuntime:KnowledgeRuntime;
  operationalMemory:OperationalMemoryReader;
  cardContexts:CardContextReader;
  runs:RunStore;
  workspaceRuns:WorkspaceRunStore;
  readDevelopmentSnapshot(cardId:string):Promise<DevelopmentFacetSnapshot|null>;
  assertDevelopmentSnapshot(snapshot:DevelopmentFacetSnapshot|null,expectedRevision:number,expectedSnapshot?:DevelopmentFacetSnapshot):asserts snapshot is DevelopmentFacetSnapshot;
  assertAiCodeDevelopmentAllowed(runtimeId:string):void;
  assertLocalCodeExecutionAllowed(runtimeId:string):void;
  registerLocalTools(plugins:PluginRegistryPort):void;
  contextTechnicalState(root:string,request?:TechnicalCheckoutReference):Promise<TechnicalContextState>;
  bridgeHistory(manifestId:string,limit:number):Promise<StoredBridgeAuditEvent[]>;
  callForgeRunGateway(payload:Record<string,unknown>):Promise<unknown>;
  callWorkspaceGateway(payload:Record<string,unknown>,timeoutMs?:number):Promise<Record<string,unknown>>;
  authorizeWorkspaceRun(payload:Record<string,unknown>):Promise<{authorized:boolean;dispatchDigest:string;actorEmail?:string;contextDelivery?:ContextDeliveryDescriptor;projectChecks?:string[][]}>;
  verifiedRunActorEmail(actorId:string):Promise<string|undefined>;
  resolveForgeRunActor(sourceActorId:unknown,email:unknown):Promise<string>;
}
