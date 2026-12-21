import {pluginInstallationCatalog,type PluginInstallationRequest,type ProtectedPlugins} from '../domain/plugin-installation-policy';
import {validateLifecycleToggle,type PluginLifecycleUseCases} from './plugin-lifecycle';
import type {PluginLifecyclePolicy,PluginLifecycleRegistry,PluginSettingsNotify} from '../ports/plugin-lifecycle';
import type {EditorialPluginSettingOperations,PluginSettingReconciliationResult} from '../ports/editorial-plugin-settings';

type SettingsRegistry=PluginLifecycleRegistry&{catalog():readonly {id:string;configuredEnabled:boolean;enabled:boolean}[]};
type Observation=Map<string,boolean>;
export type PluginSettingsReject=(status:number,message:string,code?:string)=>never;

export class PluginSettingsUseCases {
  private pending:Promise<unknown>=Promise.resolve();
  private closed=false;
  private shutdown?:Promise<void>;
  constructor(private registry:SettingsRegistry,private defaults:ReadonlyMap<string,boolean>,private notify:PluginSettingsNotify,private mode:'legacy'|'paused'|'participant',private runtime:string,private legacy:Pick<PluginLifecycleUseCases,'toggle'|'install'>,private lifecyclePolicy:PluginLifecyclePolicy,private reject:PluginSettingsReject,private editorial?:EditorialPluginSettingOperations){}
  isClosed(){return this.closed}
  private serialize<T>(operation: () => Promise<T>): Promise<T> {
    const next = this.pending.then(operation);
    this.pending = next.catch(() => undefined);
    return next;
  }

  private async applyObservation(observation: Observation, publish: boolean) {
    const changed = this.registry.catalog()
      .filter(plugin => observation.get(plugin.id) !== undefined && plugin.configuredEnabled !== observation.get(plugin.id));
    for (const plugin of changed) this.registry.assertCanSetEnabled(plugin.id, observation.get(plugin.id)!);
    for (const plugin of changed) this.registry.setEnabled(plugin.id, observation.get(plugin.id)!);
    // Apply all configured bits first so dependency visibility derives from the same observation.
    if (publish) for (const plugin of changed) await this.notify(plugin.id);
  }

  /** Refresh hints carry no state. Polling also repairs missed or reordered hints. */
  refresh(publish = true) {
    return this.serialize(async () => {
      if (!this.editorial || this.closed) return;
      const { settings } = await this.editorial.observeSettings();
      const observation = new Map(this.registry.catalog().map(plugin => [
        plugin.id, settings.get(plugin.id) ?? this.defaults.get(plugin.id) ?? true,
      ]));
      await this.applyObservation(observation, publish);
    });
  }

  async toggle(id: string, enabled: unknown, authorize: () => Promise<void>) {
    return this.serialize(async () => {
      if (this.closed) this.reject(503, 'Configuração de plugins indisponível.');
      await authorize();
      validateLifecycleToggle(this.registry,this.lifecyclePolicy,this.runtime,id,enabled);
      if (this.mode === 'legacy') return this.legacy.toggle(id,enabled);
      const repository = this.editorial;
      if (!repository) return this.reject(503, 'Configuração de plugins indisponível durante a transição.');

      let generation;
      try { generation = await repository.observe(); }
      catch { return this.reject(503, 'Writer de configuração indisponível.'); }
      const result=await repository.reconcile(generation,id,enabled);
      if (result.status === 'committed_local_stale' || result.status === 'commit_uncertain' || result.status === 'failed_unconfirmed') {
        // The next observation is a read, never a second command.
        const recovered = await repository.recover(id,this.defaults.get(id)??true);
        if (recovered.status === 'reconciled_observed') {
          try { await this.notify(id); } catch { /* Local state was recovered. */ }
        }
      }
      return this.response(id, enabled, result);
    });
  }

  installationCatalog(protectedPlugins:ProtectedPlugins={}){
    return pluginInstallationCatalog(this.registry,protectedPlugins,this.mode==='legacy'&&!this.closed);
  }

  changeInstallation(request:PluginInstallationRequest,authorize:()=>Promise<void>,protectedPlugins:ProtectedPlugins={}){
    return this.serialize(async()=>{
      if(this.closed)this.reject(503,'Configuração de plugins indisponível.');
      await authorize();
      // The editorial writer's approved ACL covers activation, not installation rows.
      if(this.mode!=='legacy')this.reject(503,'A instalação depende do mecanismo autorizado de configuração deste ambiente.');
      return this.legacy.install(request,protectedPlugins);
    });
  }

  private response(id: string, enabled: boolean, result: PluginSettingReconciliationResult) {
    switch (result.status) {
      case 'committed_reconciled':
      case 'committed_local_stale': return { id, enabled, sync: result.readiness.state };
      case 'commit_uncertain': return this.reject(503, 'Confirmação da gravação indisponível. Recarregue a configuração antes de tentar novamente.', result.status);
      case 'rejected':
        if (result.reason === 'required_board_view') return this.reject(409, 'Mantenha ativo pelo menos um modo de quadro: Quadro visual ou Gestão estruturada.', result.reason);
        if (result.reason === 'plugin_unknown' || result.reason === 'plugin_not_installed') return this.reject(404, 'O plugin não está instalado nesta instância.');
        if (result.reason === 'invalid_setting') return this.reject(400, 'Estado do plugin inválido.');
        return this.reject(409, 'A configuração mudou. Recarregue e tente novamente.', result.reason);
      default: return this.reject(503, 'A operação de configuração não pôde ser confirmada.', result.status);
    }
  }

  close(){
    if(!this.shutdown){this.closed=true;this.shutdown=this.pending.then(()=>this.editorial?.close());}
    return this.shutdown;
  }
}
