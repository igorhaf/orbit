import type {PluginConfigurationField} from '../plugins/contract';
import {environmentGroups,environmentFieldsByKey,validateEnvironmentChanges,validatePluginEnvironmentFields} from '../domain/environment-settings';
import type {EnvironmentSettingsStore,EnvironmentSettingsHost,EnvironmentSettingsReject} from '../ports/environment-settings';

export class EnvironmentSettingsUseCases {
  constructor(private readonly store:EnvironmentSettingsStore,private readonly host:EnvironmentSettingsHost,private readonly reject:EnvironmentSettingsReject){}
  private async backupNotice(){
    if(!this.host.backupConfigs)return '';
    try{
      const result=await this.host.backupConfigs();
      const failed=result.deliveries.filter(copy=>copy.status==='failed');
      return failed.length?` Atenção: o backup criptografado das configurações ficou local, mas o envio ao Drive falhou: ${failed[0].error}`:' Backup criptografado das configurações atualizado.';
    }catch(error){return ` Atenção: o backup das configurações falhou: ${(error as Error).message}`}
  }

  private values(fields:Array<{key:string;label:string;secret:boolean}&Partial<PluginConfigurationField>>,stored:Record<string,string>,hideSecrets=false){return fields.map(field=>{const value=stored[field.key]??this.store.runtimeValue(field.key)??'';return {...field,value:value.startsWith('orbit-vault://')||hideSecrets&&field.secret?'':value,vaultReference:this.host.isVaultReference(value)?value:undefined,configured:Boolean(value)}})}
  private async validateReferences(changes:Record<string,string>,owner:string,allowed:Set<string>){
    for(const [key,value] of Object.entries(changes))if(value.startsWith('orbit-vault://')){
      if(!allowed.has(key)||!this.host.resolveVaultReference)return this.reject('Esta configuração não aceita constantes do cofre.',400);
      await this.host.resolveVaultReference(value,owner);
    }
  }
  private async applyReferences(changes:Record<string,string>){
    for(const [key,value] of Object.entries(changes))if(value.startsWith('orbit-vault://')&&this.host.resolveVaultReference)this.store.applyRuntimeValue(key,await this.host.resolveVaultReference(value));
  }

  async list() {
    const stored=await this.store.read();
    return {groups:environmentGroups.map(group=>({id:group.id,label:group.label,fields:this.values(group.fields,stored,true)}))};
  }

  async pluginSettings(id:string){
    const plugin=this.host.plugin(id);
    return {id:plugin.id,name:plugin.name,fields:this.values(plugin.configuration||[],await this.store.read(),true),oauthRedirectUri:this.host.oauthRedirectUri(id)};
  }

  async update(owner:string,body:Record<string,unknown>) {
    const {changes,clear:clearKeys}=validateEnvironmentChanges(body,new Set(environmentFieldsByKey.keys()),this.reject);
    const integrationGroups=environmentGroups.filter(group=>['google','microsoft','email'].includes(group.id));
    const integrationKeys=new Set(integrationGroups.flatMap(group=>group.fields.map(field=>field.key)));
    const secretKeys=new Set(integrationGroups.flatMap(group=>group.fields.filter(field=>field.secret).map(field=>field.key)));
    for(const key of Object.keys(changes))if(secretKeys.has(key)&&!this.host.isVaultReference(changes[key]))return this.reject(`O segredo de ${environmentFieldsByKey.get(key)!.label} deve ser salvo no Cofre deste produto e selecionado como constante.`,400);
    await this.validateReferences(changes,owner,integrationKeys);
    const webChanges: Record<string,string> = {};
    const apiChanges = { ...changes };
    const webClear = clearKeys.includes('NEXT_PUBLIC_API_URL') ? ['NEXT_PUBLIC_API_URL'] : [];
    if (Object.hasOwn(apiChanges,'NEXT_PUBLIC_API_URL')) { webChanges.NEXT_PUBLIC_API_URL = apiChanges.NEXT_PUBLIC_API_URL; delete apiChanges.NEXT_PUBLIC_API_URL; }
    await this.store.saveApi(apiChanges, clearKeys.filter(key => key !== 'NEXT_PUBLIC_API_URL'));
    if (Object.keys(webChanges).length || webClear.length) await this.store.saveWeb(webChanges, webClear);
    await this.applyReferences(changes);
    const backup=await this.backupNotice();
    return { ok:true, restartRequired:true, message:`Configurações salvas. Reinicie a API para aplicar as alterações; NEXT_PUBLIC_API_URL também exige rebuild da aplicação web.${backup}` };
  }

  async updatePlugin(owner:string,id:string,body:Record<string,unknown>){
    const plugin=this.host.plugin(id);const fields=plugin.configuration||[];
    const {changes,clear}=validateEnvironmentChanges(body,new Set(fields.map(field=>field.key)),this.reject);
    validatePluginEnvironmentFields(changes,clear,fields,this.reject);
    await this.validateReferences(changes,owner,new Set(fields.filter(field=>field.secret||field.allowVaultReference).map(field=>field.key)));
    await this.store.saveApi(changes,clear);
    await this.applyReferences(changes);
    const backup=await this.backupNotice();
    return {ok:true,restartRequired:true,message:`Configuração de ${plugin.name} salva. Reinicie a API para aplicar as alterações.${backup}`};
  }
}
