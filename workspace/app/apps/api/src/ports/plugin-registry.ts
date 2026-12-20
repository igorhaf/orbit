import type {CoreApiIdentity} from '../domain/core-compatibility-policy';
import type {Executor,ExecutionInput,Integration,Output,Plugin,PluginAction} from '../execution/types';
import type {ActionDefinition,CapabilityDefinition,JsonSchema,PluginActionContext} from '../plugins/contract';

export const PLUGIN_REGISTRY=Symbol.for('orbit.plugin-registry');

export interface PluginCatalogPort {
  coreContract():CoreApiIdentity;
  getById(id:string):Plugin;
  isEnabled(id:string):boolean;
  dependencyChain(id:string,requireRegistered?:boolean,trail?:string[]):string[];
}

export type DiscoveredPlugin=Pick<Plugin,'id'|'name'|'version'|'description'|'parentPlugin'>&{
  dependencies:string[];
  capabilities:CapabilityDefinition[];
  actions:Array<Pick<ActionDefinition,'id'|'name'|'description'|'permissions'|'requiredCapabilities'|'inputSchema'>&{outputSchema:JsonSchema}>;
};

export interface PluginRegistryPort extends PluginCatalogPort {
  register(plugin:Plugin):void;
  validate(integration:Integration,permissions:string[]):PluginAction;
  execute(integration:Integration,input:ExecutionInput,services?:PluginActionContext['services']):Promise<Output>;
  discover(permissions:readonly string[],allowedPlugins?:readonly string[]):DiscoveredPlugin[];
}

export interface ExecutorRegistryPort {
  register(executor:Executor):void;
  get(id:string):Executor;
  catalog():Array<Pick<Executor,'id'|'name'|'actions'>>;
}

/** Operational metadata only; action arguments and results stay inside the execution. */
export type PluginOperationObservation={pluginId:string;actionId:string;projectId:string;cardId:string;runId:string;invoked:boolean;status:'recorded'|'failed'|'blocked'|'cancelled';durationMs:number};
export type PluginOperationObserver=(observation:PluginOperationObservation)=>Promise<void>;

/** Runtime-specific enforcement and JSON Schema validation behind explicit contracts. */
export interface PluginRegistryHost {
  coreContract():CoreApiIdentity;
  assertCoreCompatibility(plugin:Plugin):void;
  compileSchema(schema:JsonSchema):void;
  validateSchema(schema:JsonSchema,value:unknown):boolean;
  schemaErrors():string;
  validateConfigSecrets(value:unknown):void;
  assertCanEnable(runtimeId:string,pluginId:string,enabled:boolean):void;
  installationAllowed(runtimeId:string,pluginId:string,explicitlyInstalled:boolean):boolean;
  executionGuard(integration:Integration,input:ExecutionInput):Promise<()=>Promise<void>>;
  observeOperation?:PluginOperationObserver;
}
