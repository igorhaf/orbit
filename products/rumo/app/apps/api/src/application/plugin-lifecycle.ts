import {assertAnotherBoardView,installationPlan,pluginInstallationCatalog,requiresBoardViewGuard,type PluginInstallationRequest,type ProtectedPlugins} from '../domain/plugin-installation-policy';
import type {BoardViewGuard,PluginLifecyclePolicy,PluginLifecycleRegistry,PluginLifecycleRow,PluginLifecycleStore,PluginSettingsNotify} from '../ports/plugin-lifecycle';

/** Restore a persisted snapshot while preserving historical rows incompatible with the current host. */
export async function restoreLifecycleSnapshot(rows:PluginLifecycleRow[],registry:PluginLifecycleRegistry){
  const ignored:Array<{id:string;kind:PluginLifecycleRow['kind'];reason:'unknown-or-policy'}>=[];let applied=0;
  for(const row of rows){
    try{if(row.kind==='enabled')registry.setEnabled(row.plugin_id,row.value);else registry.setInstalled(row.plugin_id,row.value);applied++;}
    catch{ignored.push({id:row.plugin_id,kind:row.kind,reason:'unknown-or-policy'});}
  }
  return {applied,ignored};
}
export function validateLifecycleToggle(registry:PluginLifecycleRegistry,policy:PluginLifecyclePolicy,runtime:string,id:string,enabled:unknown):asserts enabled is boolean{
  if(!registry.isInstalled(id))policy.reject(404,'O plugin não está instalado nesta instância.');
  if(typeof enabled!=='boolean')return policy.reject(400,'Estado do plugin inválido.');
  policy.assertRuntimeToggle(runtime,id,enabled);registry.assertCanSetEnabled(id,enabled);
}

export class PluginLifecycleUseCases {
  constructor(private store:PluginLifecycleStore,private registry:PluginLifecycleRegistry,private notify:PluginSettingsNotify,private policy:PluginLifecyclePolicy){}
  private async assertAvailable(){if(!await this.store.legacyAvailable())this.policy.reject(503,'Configuração de plugins indisponível durante a transição.');}
  private guard(id:string,enabled:boolean):BoardViewGuard|undefined{
    return requiresBoardViewGuard(id,enabled)?rows=>assertAnotherBoardView(rows,this.registry,id,this.policy.reject):undefined;
  }
  catalog(protectedPlugins:ProtectedPlugins={},writable=true){return pluginInstallationCatalog(this.registry,protectedPlugins,writable)}
  validateToggle(runtime:string,id:string,enabled:unknown):asserts enabled is boolean{validateLifecycleToggle(this.registry,this.policy,runtime,id,enabled)}
  async install(request:PluginInstallationRequest,protectedPlugins:ProtectedPlugins={}){
    const plan=installationPlan(this.registry,request,protectedPlugins,this.policy.reject);
    await this.assertAvailable();
    const {commitUncertain}=await this.store.install(plan.order,plan.installed,this.guard(plan.id,plan.installed));
    if(commitUncertain){
      // Resolve lost commit responses by observation without replaying the mutation.
      let observed:Map<string,boolean>;
      try{
        observed=new Map((await this.store.observeInstallation(plan.order)).map(row=>[row.plugin_id,row.installed]));
        for(const [id,value] of observed)this.registry.setInstalled(id,value);
      }catch{return this.policy.reject(503,'Não foi possível confirmar a instalação. Recarregue o catálogo.');}
      if(plan.order.some(id=>observed.get(id)!==plan.installed)){
        try{await this.notify(plan.id)}catch{/* Observed state remains authoritative. */}
        return this.policy.reject(503,'A instalação não foi confirmada. Recarregue o catálogo.');
      }
    }
    for(const id of plan.order)this.registry.setInstalled(id,plan.installed);
    let notificationDelivered=true;try{await this.notify(plan.id)}catch{notificationDelivered=false;}
    return {...plan,enabled:this.registry.isEnabled(plan.id),notificationDelivered};
  }
  async toggle(id:string,enabled:boolean){
    await this.assertAvailable();await this.store.toggle(id,enabled,this.guard(id,enabled));
    this.registry.setEnabled(id,enabled);await this.notify(id);return {id,enabled};
  }
}

export class LegacyPluginSettingsUseCases {
  private pending:Promise<unknown>=Promise.resolve();
  constructor(private lifecycle:PluginLifecycleUseCases,private runtime:string){}
  private serialize<T>(operation:()=>Promise<T>){const next=this.pending.then(operation);this.pending=next.catch(()=>undefined);return next;}
  toggle(id:string,enabled:unknown,authorize:()=>Promise<void>){
    return this.serialize(async()=>{await authorize();this.lifecycle.validateToggle(this.runtime,id,enabled);return this.lifecycle.toggle(id,enabled as boolean)});
  }
  installationCatalog(protectedPlugins:ProtectedPlugins={}){return this.lifecycle.catalog(protectedPlugins)}
  changeInstallation(request:PluginInstallationRequest,authorize:()=>Promise<void>,protectedPlugins:ProtectedPlugins={}){
    return this.serialize(async()=>{await authorize();return this.lifecycle.install(request,protectedPlugins)});
  }
}
