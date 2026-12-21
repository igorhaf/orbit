import type {ContextObject} from './context-manifest';
import type {PluginOutput,PluginIntegration,PluginExecutionContext} from '../plugins/contract';
export type RunStatus='idle'|'queued'|'running'|'success'|'failed'|'cancelled';
export type ResourceKind='agents'|'skills'|'rules'|'knowledge'|'plugins';
export type AgentProfile={
  responsibility:string|null;
  competencies:string[];
  capabilities:string[];
  validationCriteria:string[];
  executor:string|null;
  action:string|null;
  permissions:string[];
};
export type Resource={id:string;name:string;kind:ResourceKind;file?:string;agentProfile?:AgentProfile};
export type DocumentResource=Resource&{body:string;metadata:Record<string,unknown>;hash:string};
export type CardContext={knowledge?:string[];rules?:string[];files?:string[];cards?:string[];instructions?:string;include_agents_md?:boolean;write_scope?:string[]};
export type Integration=PluginIntegration;
export type ExecutionConfig={project_id:string|null;enabled:boolean;agent:string|null;executor:string|null;action:string|null;skills:string[];working_directory:string;mode:'manual';permissions:string[];context:CardContext;integrations:Integration[]};
export type ExecutionDefaults=Omit<ExecutionConfig,'project_id'|'enabled'>;
export type Output=PluginOutput;
export type ContextBridgeExecutorHandle={descriptor:ContextObject;exchange:(request:unknown)=>Promise<unknown>;signal:AbortSignal;codexMcp?:true};
export type RecoveryDiagnostic={schemaVersion:1;kind:'verification_failed'|'model_capacity'|'unclassified';workspaceState:'unchanged'|'changed'|'unverified';checkIndex:number|null};
export type ExecutionResult={summary:string;outputs:Output[];aiUsage?:import('./token-budget').ExecutionUsage;recoveryDiagnostic?:RecoveryDiagnostic};
export type ExecutionInput=PluginExecutionContext&{providerProcessContext?:Partial<import('../ports/provider-process-observation').ProviderProcessContext>;contextDelivery?:import('./context-delivery').ContextDeliveryContract;contextBridge?:ContextBridgeExecutorHandle};
export type Capability={id:string;name:string;permissions:string[]};
export interface Executor {id:string;name:string;actions:Capability[];execute(input:ExecutionInput):Promise<ExecutionResult>}
export type PluginAction=import('../plugins/contract').ActionDefinition&{execute:(config:Record<string,unknown>,context:import('../plugins/contract').PluginActionContext)=>Promise<Output>};
export type Plugin=import('../plugins/contract').PluginDefinition;
export const permissions=['ai.read','ai.write','filesystem.read','filesystem.write','process.execute','mail.read','mail.draft','mail.send','repository.read','repository.write','issues.read','issues.write','pull_requests.read','pull_requests.write','branches.read','branches.write'] as const;
export const emptyConfig=():ExecutionConfig=>({project_id:null,enabled:false,agent:null,executor:null,action:null,skills:[],working_directory:'.',mode:'manual',permissions:[],context:{},integrations:[]});

export const emptyDefaults=():ExecutionDefaults=>{const config=emptyConfig();delete (config as Partial<ExecutionConfig>).project_id;delete (config as Partial<ExecutionConfig>).enabled;return config as ExecutionDefaults};
