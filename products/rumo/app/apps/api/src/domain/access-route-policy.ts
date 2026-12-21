import {corePrivileges,permissionForRoute,type Privilege} from '../access/privileges';
import {discoveryEditorialPermissions} from '../access/editorial-permissions';
import {isCentralIntegrationPlugin} from './runtime-capabilities';
import type {PluginDefinition} from '../plugins/contract';
import type {AccessRouteHost} from '../ports/access-engine';

export class AccessRoutePolicy {
 constructor(protected readonly routeHost:AccessRouteHost){}
 protected registeredPermissions=new Map<string,Privilege>([...corePrivileges,...discoveryEditorialPermissions.map(id=>({id,label:id,source:'core'}))].map(p=>[p.id,p]));
 private routePlugins=new Map<string,string>();
 protected pluginDefinitions=new Map<string,PluginDefinition>();
 protected simulationPluginIsEnabled:(id:string)=>boolean=()=>true;
 private pluginRoutes=new Set<string>();
 registerPermissions(values:string[],source='core',labels?:ReadonlyMap<string,string>){for(const value of values){const label=labels?.get(value),current=this.registeredPermissions.get(value);if(!current)this.registeredPermissions.set(value,{id:value,label:label||value,source});else if(label&&current.label===value)this.registeredPermissions.set(value,{id:value,label,source})}}
 catalog(){return Array.from(this.registeredPermissions.keys())}
 registerPlugins(plugins:PluginDefinition[]){for(const plugin of plugins){const declarations=[...plugin.capabilities||[],...plugin.actions||[]],labels=new Map<string,string>();for(const declaration of declarations)for(const permission of declaration.permissions||[])if(!labels.has(permission))labels.set(permission,declaration.name);this.registerPermissions(['read','write','manage'].map(action=>`plugin.${plugin.id}.${action}`),plugin.id,labels);for(const declaration of declarations)this.registerPermissions(declaration.permissions||[],plugin.id,labels);for(const type of plugin.contributions?.cardTypes||[])this.registerPermissions([`cards.type.${type.id}.use`],plugin.id);for(const view of plugin.contributions?.boardViews||[]){this.registerPermissions([view.permission],plugin.id);this.registeredPermissions.set(view.permission,{id:view.permission,label:'Visualização: '+view.name,source:plugin.id})}}const prefixes:Record<string,string>={'/git':'git','/github':'github','/delivery':'delivery','/planner':'planner','/ai/schedule':'planner','/google/drive':'google_drive','/calendar/google':'google_calendar','/calendar/microsoft':'outlook_calendar','/dropbox':'dropbox','/mail/gmail':'gmail','/mail/outlook_mail':'outlook_mail','/plugins/cloudflare-tunnel':'cloudflare-tunnel','/integrations/alexa/orbit':'alexa-orbit','/plugins/alexa-orbit':'alexa-orbit'};for(const [prefix,plugin] of Object.entries({...prefixes,...this.routeHost.pluginPrefixes}))this.routePlugins.set(prefix,plugin)}
 permission(path:string,method:string){if(/^\/boards\/[^/]+\/views(?:\/|$)/.test(path))return 'boards.read';for(const plugin of this.pluginDefinitions.values())if(plugin.handlesRoute?.(path))return plugin.routePermission?.(path,method)||`plugin.${plugin.id}.${['GET','HEAD'].includes(method)?'read':'write'}`;for(const [prefix,plugin] of this.routePlugins)if(path===prefix||path.startsWith(prefix+'/'))return `plugin.${plugin}.${['GET','HEAD'].includes(method)?'read':'write'}`;const configuration=path.match(/^\/plugins\/([^/]+)\//)||path.match(/^\/settings\/environment\/plugins\/([^/]+)(?:\/|$)/);if(configuration)return `plugin.${configuration[1]}.manage`;return permissionForRoute(path,method)}
 pluginPermission(path:string,method:string){const plugin=[...this.pluginDefinitions.values()].filter(plugin=>this.simulationPluginIsEnabled(plugin.id)).find(item=>item.handlesRoute?.(path));return plugin?.routePermission?.(path,method)}
 bindPlugins(plugins:PluginDefinition[],isEnabled?:(id:string)=>boolean){for(const plugin of plugins)this.pluginDefinitions.set(plugin.id,plugin);if(isEnabled)this.simulationPluginIsEnabled=isEnabled}
 registerRoutes(prefix:string){this.pluginRoutes.add(prefix)}
 registeredHandlerRoute(path:string){return [...this.pluginRoutes].some(prefix=>path===prefix||path.startsWith(prefix+'/'))}
 pluginRoute(path:string){return [...this.pluginDefinitions.values()].filter(plugin=>this.simulationPluginIsEnabled(plugin.id)).some(plugin=>plugin.handlesRoute?.(path))||this.registeredHandlerRoute(path)}
 integrationRouteUnavailable(path:string){const definition=[...this.pluginDefinitions.values()].find(plugin=>plugin.handlesRoute?.(path));if(definition&&isCentralIntegrationPlugin(definition.id))return !this.simulationPluginIsEnabled(definition.id);for(const [prefix,pluginId] of this.routePlugins)if((path===prefix||path.startsWith(prefix+'/'))&&isCentralIntegrationPlugin(pluginId))return !this.simulationPluginIsEnabled(pluginId);if(/^\/workspaces\/[^/]+\/webhooks(?:\/|$)/.test(path))return !this.simulationPluginIsEnabled('webhooks');return false}
 private signedMiddlewareRoutes=new Set<string>();
 registerSignedMiddlewareRoute(path:string){this.signedMiddlewareRoutes.add(path)}
 signedRouteInventory(){return [...this.signedMiddlewareRoutes].sort().map(path=>({path,method:'POST',admission:'signed-service',requiresActorAuthorization:true}))}
 private hostRouteAvailability?: (path:string)=>{pluginId?:string;enabled:boolean};
 setHostRouteAvailability(resolve:(path:string)=>{pluginId?:string;enabled:boolean}){this.hostRouteAvailability=resolve}
 publicRoute(path:string,method:string){
  const socialStart=/^\/auth\/social\/[a-z][a-z0-9_-]{1,39}\/start$/.test(path)&&method==='POST';
  const socialCallback=/^\/auth\/social\/[a-z][a-z0-9_-]{1,39}\/callback$/.test(path)&&['GET','POST'].includes(method);
  return path==='/health'||(path==='/auth/social/providers'&&method==='GET')||socialStart||socialCallback
   ||(method==='POST'&&['/auth/login','/auth/register','/auth/recovery','/auth/complete','/auth/email-change/complete','/email/comments','/email/inbox','/integrations/alexa/orbit'].includes(path))
   ||(/^\/(calendar\/(google|microsoft)|google\/drive|dropbox|mail\/(gmail|outlook_mail))\/oauth\/callback$/.test(path)&&method==='GET')
   ||Boolean(this.routeHost.additionalPublicRoute?.(path,method))
   ||((path.startsWith('/public/')||path.startsWith('/.well-known/'))&&this.pluginRoute(path)&&this.pluginPermission(path,method)===null);
 }
 resourceRoute(path:string){
  return path.match(/^\/(vault|notebooks)\/([0-9a-f-]{36})(?:\/|$)/i)||path.match(/^\/ai\/(projects)\/([0-9a-f-]{36})(?:\/|$)/i);
 }
 effectiveRoutePermission(path:string,method:string,resource=this.resourceRoute(path)){
  if(resource&&path.endsWith('/copy-to-card'))return resource[1]+'.read';
  const declared=this.pluginPermission(path,method);
  if(declared===null)return null;
  if(declared)return declared;
  // Registered prefixes explicitly delegate resource checks to their handlers.
  if(this.registeredHandlerRoute(path))return null;
  return this.permission(path,method);
 }
 boardRoutePermissions(path:string,method:string){
  const action=['GET','HEAD'].includes(method)?'read':'write';
  const extra:string[]=[];
  if(/\/(execute|execution|prompt|prompt-runs|prompts)(\/|$)/.test(path))extra.push('execution.'+action);
  if(/\/(git|commits)(\/|$)/.test(path))extra.push('plugin.git.'+action);
  if(/\/ai(?:\/|$)/.test(path))extra.push('ai.write');
  return extra;
 }
 /** Policy observation only: no controller action, account lookup or resource access is executed. */
 observeRoutePolicy(path:string,method:string){
  if(!this.hostRouteAvailability)throw new Error('Host route policy is not initialized.');
  const availability=this.hostRouteAvailability(path);
  const servicePolicy=this.routeHost.serviceRoutePolicy?.(path,method);
  const integrationUnavailable=this.integrationRouteUnavailable(path);
  const resource=this.resourceRoute(path);
  const publicAccess=!integrationUnavailable&&this.publicRoute(path,method);
  const pluginRoute=this.pluginRoute(path);
  const pluginPermission=this.pluginPermission(path,method);
  const permission=publicAccess||servicePolicy?null:this.effectiveRoutePermission(path,method,resource);
  const additional=permission?.startsWith('boards.')?this.boardRoutePermissions(path,method):permission&&path.startsWith('/search')?['boards.read']:[];
  return {
   availability:!availability.enabled?'plugin-disabled':integrationUnavailable?'integration-unavailable':'available',
   pluginId:availability.pluginId??null,
   admission:servicePolicy?.admission??(publicAccess?'public':permission?'session-and-permission':pluginRoute?'session-handler-policy':'session-self-service'),
   serviceCredentialConfigured:servicePolicy?.configured??null,
   alternativeAdmissions:this.routeHost.isInventoryRoute(method,path)?['signed-local-inventory']:[],
   permission:permission??null,additionalPermissions:additional,
   resourceScope:resource?resource[1]:permission?.startsWith('boards.')?'board-or-request-body':null,
   pluginPermissionSource:pluginRoute?(pluginPermission===null?'explicit-handler':pluginPermission===undefined?(this.registeredHandlerRoute(path)?'registered-handler':'default-plugin-permission'):'declared'):null,
   resourceAuthorizationRequired:Boolean(resource||permission?.startsWith('boards.')),
   handlerPolicyRequired:!servicePolicy&&pluginRoute&&permission===null,
  };
 }
}
