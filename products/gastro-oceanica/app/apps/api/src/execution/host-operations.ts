import type {KnowledgeRuntime} from '../ports/knowledge-runtime';
import type {ContextObject} from './context-manifest';
import type {ContextDeliveryDescriptor} from './context-delivery';
import type {StoredBridgeAuditEvent} from './context-bridge-contract';
import type {ExecutorRegistry,PluginRegistry} from './registries';
import type {PluginNotifications} from '../plugins/notifications';

export const EXECUTION_HOST_OPERATIONS=Symbol.for('orbit.execution-host-operations');
export const EXECUTOR_COMPOSITION=Symbol('ORBIT_EXECUTOR_COMPOSITION');
export type ExecutorComposition=(plugins:PluginRegistry,notifications:PluginNotifications)=>ExecutorRegistry;
export type TechnicalCheckoutReference={baseCommit:string;reference:string;branch:string|null;sourceIdentity:{dev:number;ino:number}};
export type TechnicalContextState={git:ContextObject|null;checkout:ContextObject};
export interface ExecutionHostOperations {
  composeExecutors:ExecutorComposition;
  knowledgeRuntime:KnowledgeRuntime;
  registerLocalTools(plugins:PluginRegistry):void;
  contextTechnicalState(root:string,request?:TechnicalCheckoutReference):Promise<TechnicalContextState>;
  bridgeHistory(manifestId:string,limit:number):Promise<StoredBridgeAuditEvent[]>;
  callForgeRunGateway(payload:Record<string,unknown>):Promise<unknown>;
  callWorkspaceGateway(payload:Record<string,unknown>,timeoutMs?:number):Promise<Record<string,unknown>>;
  authorizeWorkspaceRun(payload:Record<string,unknown>):Promise<{authorized:boolean;dispatchDigest:string;actorEmail?:string;contextDelivery?:ContextDeliveryDescriptor;projectChecks?:string[][]}>;
  verifiedRunActorEmail(actorId:string):Promise<string|undefined>;
  resolveForgeRunActor(sourceActorId:unknown,email:unknown):Promise<string>;
}
