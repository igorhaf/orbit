import {isIsolatedLocalTool} from './local-tool-contract';
import {currentIsolatedExecution,assertIsolatedExecutionRoot} from './isolated-execution-policy';
import {currentWorkspaceWriteLease} from './workspace-coordinator';
import {assertCoreCompatibility,coreVersion} from '../plugins/core-compatibility';
import Ajv from 'ajv';
import type {PluginDefinition} from '../plugins/contract';
import {readResource,noSecrets} from './security';
import {assertAiCodeDevelopmentPluginCanBeEnabled,canExposeAiCodeDevelopmentPlugin,canExposeAssistiveAiPlugin,canExposeCentralIntegrationPlugin} from './runtime-code-policy';
import {PluginRegistryApplication} from '../application/plugin-registry';
import type {PluginRegistryHost,PluginOperationObserver} from '../ports/plugin-registry';
export {ExecutorRegistry} from '../application/plugin-registry';

function registryHost(observeOperation?:PluginOperationObserver):PluginRegistryHost{
  const ajv=new Ajv({allErrors:true}).addFormat('textarea',{type:'string',validate:()=>true});
  return {
    observeOperation,
    assertCoreCompatibility,
    coreContract:()=>({...coreVersion}),
    compileSchema:schema=>{ajv.compile(schema);},
    validateSchema:(schema,value)=>Boolean(ajv.validate(schema,value)),
    schemaErrors:()=>ajv.errorsText(),
    validateConfigSecrets:noSecrets,
    assertCanEnable:assertAiCodeDevelopmentPluginCanBeEnabled,
    installationAllowed:(runtimeId,id,explicitlyInstalled)=>canExposeAiCodeDevelopmentPlugin(runtimeId,id)&&
      canExposeAssistiveAiPlugin(runtimeId,id)&&canExposeCentralIntegrationPlugin(runtimeId,id,explicitlyInstalled)&&
      !(process.env.ORBIT_HIDDEN_PLUGINS||'').split(',').some(value=>value.trim()===id),
    async executionGuard(integration,input){
      const lease=currentWorkspaceWriteLease();await lease?.assertActive();
      if(currentIsolatedExecution()){
        await assertIsolatedExecutionRoot(input.projectRoot);
        if(!(integration.plugin==='filesystem'&&integration.action==='read')&&!isIsolatedLocalTool(integration.plugin,integration.action))throw new Error('Esta action não possui autoridade de efeitos isolados homologada pelo host.');
      }
      return async()=>{await lease?.assertActive();};
    },
  };
}

export class PluginRegistry extends PluginRegistryApplication {
  constructor(runtimeId='unknown',observeOperation?:PluginOperationObserver){super(runtimeId,registryHost(observeOperation));}
}

export function resolvePluginRoute(registry: Pick<PluginRegistry, 'routePlugins' | 'isEnabled'>, path: string, hostOwner?:string) {
  // A host-owned override identifies a deliberately different implementation of an endpoint.
  const owners=hostOwner?[hostOwner]:registry.routePlugins(path);
  const pluginId=owners[0];
  return { pluginId, enabled: owners.every(owner=>registry.isEnabled(owner)) };
}

/** Compatibility aliases for shared connectors; product-only ownership is supplied by the host. */
export function resolveHostPluginRoute(registry:Pick<PluginRegistry,'routePlugins'|'isEnabled'>,path:string,options:{override?:string;additionalOwner?:string}={}){
  if(options.override)return {...resolvePluginRoute(registry,path,options.override),message:undefined};
  const owners=registry.routePlugins(path);
  const under=(prefix:string)=>path===prefix||path.startsWith(prefix+'/');
  const aliases:[string,string][]=[['/github','github'],['/git','git'],['/delivery','delivery'],['/google/drive','google_drive'],['/dropbox','dropbox'],['/calendar/google','google_calendar'],['/calendar/microsoft','outlook_calendar']];
  const alias=aliases.find(([prefix])=>under(prefix))?.[1];
  if(alias)owners.push(alias);
  else if(!owners.length&&under('/workspaces'))owners.push('workspaces');
  else if(!owners.length&&(under('/planner')||path==='/ai/schedule'))owners.push('planner');
  else if(under('/mail')){
    const provider=path.split('/')[2];
    if(provider==='gmail'||provider==='outlook_mail')owners.push(provider);
    else if(!registry.isEnabled('gmail')&&!registry.isEnabled('outlook_mail'))return {pluginId:owners[0],enabled:false,message:'Os plugins de e-mail estão desativados.'};
  }
  if(options.additionalOwner)owners.push(options.additionalOwner);
  return {pluginId:owners[0],enabled:[...new Set(owners)].every(owner=>registry.isEnabled(owner)),message:undefined};
}

export const filesystemPluginDefinition:PluginDefinition={id:'filesystem',name:'Arquivos do projeto',version:'1.0.0',capabilities:[{id:'filesystem.read',name:'Ler arquivos',permissions:['filesystem.read']}],actions:[{id:'read',name:'Ler arquivo',permissions:['filesystem.read'],requiredCapabilities:['filesystem.read'],inputSchema:{type:'object',properties:{path:{type:'string',minLength:1,maxLength:1000}},required:['path'],additionalProperties:false},async execute(config,context){const input=context.execution;if(!input)throw new Error('Contexto de execução ausente.');return {type:'text',label:String(config.path),value:await readResource(input.projectRoot,String(config.path))}}}]};
export function filesystemPlugin():PluginDefinition{return filesystemPluginDefinition}
