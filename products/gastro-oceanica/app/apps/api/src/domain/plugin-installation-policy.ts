import {hasBoardViewAfterChange,REQUIRED_BOARD_VIEW_PLUGIN_IDS} from '../plugins/board-views/required-views';
export type RejectPluginSetting=(status:number,message:string)=>never;
type PluginInstallationDefinition={id:string;name:string;version:string;dependencies?:string[]};
export interface PluginInstallationRegistry {
  installationCandidates():PluginInstallationDefinition[];
  getById(id:string):PluginInstallationDefinition;
  dependencyChain(id:string):string[];
  isInstalled(id:string,observed?:boolean):boolean;
  isEnabled(id:string):boolean;
  isConfiguredEnabled(id:string):boolean;
}
export type PluginBoardViewState={plugin_id:string;enabled:boolean;installed:boolean|null};
export function requiresBoardViewGuard(id:string,enabled:boolean){return !enabled&&(REQUIRED_BOARD_VIEW_PLUGIN_IDS as readonly string[]).includes(id)}
export function assertAnotherBoardView(rows:PluginBoardViewState[],registry:PluginInstallationRegistry,id:string,reject:RejectPluginSetting){
  const states=new Map(rows.map(row=>[row.plugin_id,row.enabled&&registry.isInstalled(row.plugin_id,row.installed??undefined)]));
  if(!hasBoardViewAfterChange(states,id,false))reject(409,'Mantenha ativo pelo menos um modo de quadro: Quadro visual ou Gestão estruturada.');
}
export type PluginInstallationRequest = { id?: unknown; installed?: unknown; expectedVersion?: unknown };

export type ProtectedPlugins = Readonly<Record<string,string>>;

export function pluginInstallationCatalog(registry: PluginInstallationRegistry, protectedPlugins: ProtectedPlugins = {}, writable = true) {
  const definitions = registry.installationCandidates();
  const eligible = new Set(definitions.map(plugin => plugin.id));
  const dependents=new Map<string,string[]>();
  const plugins = definitions.map(plugin => {
    let unavailableDependencies: string[] = [];
    try {
      const chain=registry.dependencyChain(plugin.id);
      unavailableDependencies=chain.filter(id=>!eligible.has(id));
      if(registry.isInstalled(plugin.id))for(const dependency of chain){
        if(dependency===plugin.id)continue;
        const users=dependents.get(dependency)??[];
        users.push(plugin.id);
        dependents.set(dependency,users);
      }
    } catch { unavailableDependencies = ['dependência não registrada']; }
    return {
      id:plugin.id, name:plugin.name, version:plugin.version,
      installed:registry.isInstalled(plugin.id), enabled:registry.isEnabled(plugin.id),
      configuredEnabled:registry.isConfiguredEnabled(plugin.id), dependencies:plugin.dependencies??[], unavailableDependencies,
      removalProtection:Object.hasOwn(protectedPlugins,plugin.id)?protectedPlugins[plugin.id]:null,
    };
  });
  return { writable, plugins:plugins.map(plugin=>({...plugin,dependents:dependents.get(plugin.id)??[]})) };
}

export function installationPlan(registry: PluginInstallationRegistry, request: PluginInstallationRequest, protectedPlugins: ProtectedPlugins,rejectPluginSetting:RejectPluginSetting) {
  if (!request || typeof request.id !== 'string' || typeof request.installed !== 'boolean' || typeof request.expectedVersion !== 'string') {
    rejectPluginSetting(400, 'Informe o plugin, o estado de instalação e a versão observada.');
  }
  const {id,installed,expectedVersion}=request as {id:string;installed:boolean;expectedVersion:string};
  const eligible = new Set(registry.installationCandidates().map(plugin => plugin.id));
  if (!eligible.has(id)) rejectPluginSetting(404,'O pacote do plugin não está disponível neste ambiente.');
  const plugin=registry.getById(id);
  if (expectedVersion !== plugin.version) rejectPluginSetting(409,'A versão disponível mudou. Atualize o catálogo.');
  if (!installed && Object.hasOwn(protectedPlugins,id)) rejectPluginSetting(409,protectedPlugins[id]);
  let order=[id];
  if(installed){
    try { order=registry.dependencyChain(id); }
    catch { rejectPluginSetting(409,'O pacote possui dependências ainda não registradas neste ambiente.'); }
    if(order.some(dependency=>!eligible.has(dependency))) rejectPluginSetting(409,'Uma dependência não pode ser instalada neste ambiente.');
  }
  return {id,installed,version:plugin.version,order};
}

