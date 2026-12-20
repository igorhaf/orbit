import type {Executor,ExecutionInput,Integration,Output,Plugin,PluginAction} from '../execution/types';
import {pluginOutputSchema,type ActionDefinition,type CapabilityDefinition,type PluginActionContext} from '../plugins/contract';
import {resolvePluginDependencies,validatePluginManifest} from '../domain/plugin-manifest';
import type {ExecutorRegistryPort,PluginRegistryHost,PluginRegistryPort,PluginOperationObservation} from '../ports/plugin-registry';

export class ExecutorRegistry implements ExecutorRegistryPort {
  private items=new Map<string,Executor>();
  register(executor:Executor){if(this.items.has(executor.id))throw new Error('Executor duplicado.');this.items.set(executor.id,executor)}
  get(id:string){const executor=this.items.get(id);if(!executor)throw new Error(`Executor não registrado: ${id}`);return executor}
  catalog(){return [...this.items.values()].map(({id,name,actions})=>({id,name,actions}))}
}
export class PluginRegistryApplication implements PluginRegistryPort {
  private items=new Map<string,Plugin>();
  private disabled=new Set<string>();
  constructor(private readonly runtimeId:string,private readonly host:PluginRegistryHost){}
  coreContract(){return this.host.coreContract();}
  private authorizeAction?:(plugin:string,action:string,user:string)=>Promise<void>;
  setAuthorizer(authorize:(plugin:string,action:string,user:string)=>Promise<void>){this.authorizeAction=authorize}
  register(plugin:Plugin){
    this.host.assertCoreCompatibility(plugin);
    const validated=validatePluginManifest(plugin,this.items,schema=>this.host.compileSchema(schema));
    this.items.set(plugin.id,validated);
    try{this.dependencyChain(plugin.id,false)}catch(error){this.items.delete(plugin.id);throw error}

  }
  getById(id:string){const plugin=this.items.get(id);if(!plugin)throw new Error(`Plugin não registrado: ${id}`);return plugin}
  private uninstalled=new Set<string>();
  private installationOverrides=new Map<string,boolean>();
  private restrictedInstallations=new Set<string>();
  private assertCodeDevelopmentChainCanBeEnabled(id:string,enabled:boolean){
    if(!enabled)return;
    const visited=new Set<string>();
    const visit=(pluginId:string)=>{
      if(visited.has(pluginId))return;visited.add(pluginId);
      this.host.assertCanEnable(this.runtimeId,pluginId,true);
      for(const dependency of this.items.get(pluginId)?.dependencies||[])visit(dependency);
    };
    visit(id);
  }
  /** Host composition may register a plugin for compatibility without permitting installation. */
  restrictInstallation(id:string){this.getById(id);this.restrictedInstallations.add(id);this.setInstalled(id,false)}
  setInstalled(id:string,installed:boolean){
    this.getById(id);
    this.assertCodeDevelopmentChainCanBeEnabled(id,installed);
    if(installed&&this.restrictedInstallations.has(id))throw new Error('Instalação indisponível neste ambiente.');
    this.installationOverrides.set(id,installed);
    if(installed)this.uninstalled.delete(id);else this.uninstalled.add(id);
  }
  private installationAllowed(id:string,explicitlyInstalled:boolean){
    return !this.restrictedInstallations.has(id)&&this.host.installationAllowed(this.runtimeId,id,explicitlyInstalled);
  }
  /** Declared code permitted by the host, including optional plugins not installed yet. */
  installationCandidates(){return [...this.items.values()].filter(plugin=>this.installationAllowed(plugin.id,true))}
  isInstalled(id:string,observed?:boolean){
    if(!this.items.has(id))return false;
    if(observed!==undefined)return observed&&this.installationAllowed(id,true);
    return !this.isHidden(id);
  }
  isConfiguredEnabled(id:string){this.getById(id);return !this.disabled.has(id)}
  private isHidden(id:string){
    return this.uninstalled.has(id)||!this.installationAllowed(id,this.installationOverrides.get(id)??(this.runtimeId==='dev'));
  }
  routePlugins(path:string){return [...this.items.values()].filter(plugin=>plugin.handlesRoute?.(path)).map(plugin=>plugin.id)}
  routePlugin(path:string){return this.routePlugins(path)[0]}
  dependencyChain(id:string,requireRegistered=true,trail:string[]=[]):string[]{
    return resolvePluginDependencies(this.items,id,requireRegistered,trail);
  }
  blockedBy(id:string){
    this.getById(id);const blocked=new Set<string>();const visited=new Set<string>();
    const visit=(key:string)=>{if(visited.has(key))return;visited.add(key);const plugin=this.items.get(key);if(!plugin){blocked.add(key);return}if(key!==id&&(this.disabled.has(key)||this.isHidden(key)))blocked.add(key);for(const dependency of plugin.dependencies||[])visit(dependency)};
    visit(id);return [...blocked];
  }
  dependents(id:string){this.getById(id);return this.list().filter(plugin=>plugin.id!==id&&this.dependencyChain(plugin.id,false).includes(id)).map(plugin=>plugin.id)}
  isEnabled(id:string){if(this.isHidden(id))return false;try{return this.dependencyChain(id).every(plugin=>!this.disabled.has(plugin)&&!this.isHidden(plugin))}catch{return false}}
  selection(ids:string[]){
    const layouts=ids.filter(id=>Boolean(this.getById(id).contributions?.cardLayouts?.length));
    const resolved=[...new Set(layouts.flatMap(id=>{if(!this.isEnabled(id))throw new Error(`Plugin ou dependência desativada: ${id}`);return this.dependencyChain(id)}))];
    if(ids.some(id=>!resolved.includes(id)))throw new Error('Plugin sem layout de cartão.');return resolved;
  }

  assertCanSetEnabled(id:string,enabled:boolean){
    this.getById(id);
    this.assertCodeDevelopmentChainCanBeEnabled(id,enabled);
    this.host.assertCanEnable(this.runtimeId,id,enabled);
  }
  setEnabled(id:string,enabled:boolean){
    this.assertCanSetEnabled(id,enabled);
    if(enabled)this.disabled.delete(id);else this.disabled.add(id)
  }
  list(){return [...this.items.values()].filter(plugin=>!this.isHidden(plugin.id))}
  activePlugins(){return this.list().filter(plugin=>this.isEnabled(plugin.id))}
  recordAccessPolicies(targetPluginId:string,targetKind:string){
    return this.list().flatMap(plugin=>(plugin.recordAccessPolicies||[])
      .filter(policy=>(this.isEnabled(plugin.id)||policy.enforceWhenDisabled===true)
        &&policy.targetPluginId===targetPluginId&&policy.targetKind===targetKind));
  }
  getAction(pluginId:string,actionId:string):ActionDefinition{if(!this.isEnabled(pluginId))throw new Error(`O plugin ${pluginId} está desativado.`);const action=(this.getById(pluginId).actions||[]).find(item=>item.id===actionId);if(!action)throw new Error(`Action não registrada: ${pluginId}.${actionId}`);return action}
  getCapability(pluginId:string,capabilityId:string):CapabilityDefinition{if(!this.isEnabled(pluginId))throw new Error(`O plugin ${pluginId} está desativado.`);const capability=(this.getById(pluginId).capabilities||[]).find(item=>item.id===capabilityId);if(!capability)throw new Error(`Capability não registrada: ${pluginId}.${capabilityId}`);return capability}
  connectionProviders(){return this.activePlugins().flatMap(plugin=>plugin.connectionProvider?[{pluginId:plugin.id,...plugin.connectionProvider}]:[])}
  validate(integration:Integration,permissions:string[]):PluginAction{
    this.host.validateConfigSecrets(integration.config);
    if(!this.isEnabled(integration.plugin))throw new Error(`O plugin ${integration.plugin} está desativado.`);
    const plugin=this.items.get(integration.plugin),action=plugin?.actions?.find(a=>a.id===integration.action);
    if(!plugin||!action||!action.execute)throw new Error(`Capacidade não registrada: ${integration.plugin}.${integration.action}`);
    for(const permission of action.permissions||[])if(!permissions.includes(permission))throw new Error(`Permissão necessária: ${permission}`);
    for(const capabilityId of action.requiredCapabilities||[]){
      const capability=this.getCapability(integration.plugin,capabilityId);
      for(const permission of capability.permissions||[])if(!permissions.includes(permission))throw new Error(`Permissão necessária: ${permission}`);
    }
    if(!this.host.validateSchema(action.inputSchema,integration.config||{}))throw new Error(`Configuração inválida de ${plugin!.name}: ${this.host.schemaErrors()}`);
    return action as PluginAction;
  }
  async execute(integration:Integration,input:ExecutionInput,services?:PluginActionContext['services']):Promise<Output>{
    const started=performance.now();
    let invoked=false,status:PluginOperationObservation['status']='blocked';
    // Use only registered manifest identifiers, even on rejected requests.
    const plugin=this.items.get(integration.plugin);
    const actionId=plugin?.actions?.find(action=>action.id===integration.action)?.id??'unregistered';
    try{
      const assertActive=await this.host.executionGuard(integration,input);
      // Preserve the public execution contract and isolate the host-owned delivery handles.
      const execution={...Object.fromEntries(Object.entries(input).filter(([key])=>!['contextDelivery','contextBridge'].includes(key))),permissions:[...input.permissions],...(input.writeScope?{writeScope:[...input.writeScope]}:{})} as NonNullable<PluginActionContext['execution']>;
      const action=this.validate(integration,input.permissions);
      await this.authorizeAction?.(integration.plugin,integration.action,input.userId);
      await assertActive();
      if(!this.isEnabled(integration.plugin))throw new Error(`O plugin ${integration.plugin} está desativado.`);
      invoked=true;
      const output=await action.execute(integration.config||{},{userId:input.userId,projectId:input.projectId,cardId:input.cardId,runId:input.runId,connectionId:integration.connection_id,execution,services,logger:{info(){},warn(){}}});
      await assertActive();
      if(!this.host.validateSchema(pluginOutputSchema,output)||action.outputSchema&&!this.host.validateSchema(action.outputSchema,output))throw new Error('Saída do plugin inválida.');
      status='recorded';return output;
    }catch(error){
      status=input.signal?.aborted?'cancelled':invoked?'failed':'blocked';
      throw error;
    }finally{
      if(this.host.observeOperation){
        const observation:PluginOperationObservation={pluginId:plugin?.id??'unregistered',actionId,projectId:input.projectId,cardId:input.cardId,runId:input.runId,invoked,status,durationMs:Math.round(performance.now()-started)};
        try{await this.host.observeOperation(observation);}catch{ /* Observation failure cannot replace the operation result. */ }
      }
    }
  }
  /** Operational discovery is scoped to effective permissions and the enabled dependency graph. */
  discover(permissions:readonly string[],allowedPlugins?:readonly string[]){
    const grants=new Set(permissions),allowed=allowedPlugins===undefined?null:new Set(allowedPlugins);
    const permits=(required:readonly string[]=[])=>grants.has('*')||required.every(permission=>grants.has(permission));
    return this.activePlugins().filter(plugin=>!allowed||allowed.has(plugin.id)).flatMap(plugin=>{
      const capabilities=(plugin.capabilities||[]).filter(capability=>permits(capability.permissions));
      const accessible=new Set(capabilities.map(capability=>capability.id));
      const actions=(plugin.actions||[]).filter(action=>Boolean(action.execute)&&permits(action.permissions)&&(action.requiredCapabilities||[]).every(id=>accessible.has(id)))
        .map(({id,name,description,permissions,requiredCapabilities,inputSchema,outputSchema})=>({id,name,description,permissions,requiredCapabilities,inputSchema,outputSchema:outputSchema??pluginOutputSchema}));
      if(!capabilities.length&&!actions.length)return [];
      const {id,name,version,description,parentPlugin,dependencies}=plugin;
      return [{id,name,version,description,parentPlugin,dependencies:dependencies||[],capabilities,actions}];
    });
  }
  catalog(){
    const plugins=this.list();
    const children=new Map<string,string[]>();
    const dependents=new Map<string,string[]>();
    for(const plugin of plugins){
      if(plugin.parentPlugin){
        const values=children.get(plugin.parentPlugin)||[];
        values.push(plugin.id);
        children.set(plugin.parentPlugin,values);
      }
      for(const dependency of this.dependencyChain(plugin.id,false)){
        if(dependency===plugin.id)continue;
        const values=dependents.get(dependency)||[];
        values.push(plugin.id);
        dependents.set(dependency,values);
      }
    }
    return plugins.map(plugin=>{
      const enabled=this.isEnabled(plugin.id);
      const configuredEnabled=!this.disabled.has(plugin.id);
      return {
        id:plugin.id,name:plugin.name,version:plugin.version,description:plugin.description,parentPlugin:plugin.parentPlugin,
        children:children.get(plugin.id)||[],blockedBy:this.blockedBy(plugin.id),dependents:dependents.get(plugin.id)||[],
        status:!configuredEnabled?'disabled':enabled?'active':'blocked',dependencies:plugin.dependencies||[],configuredEnabled,enabled,
        configurable:Boolean(plugin.configurable||plugin.configuration?.length),capabilities:plugin.capabilities,
        actions:(plugin.actions||[]).map(({id,name,permissions,requiredCapabilities,inputSchema,outputSchema})=>({id,name,permissions,requiredCapabilities,inputSchema,outputSchema})),
        connectionProvider:plugin.connectionProvider,contributions:plugin.contributions||{},
      };
    });
  }
}

