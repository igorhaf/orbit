import {HttpException,type OnModuleDestroy} from '@nestjs/common';
import type {Pool} from 'pg';
import type {Db} from '../db';
import {EditorialAuthorizationGenerationRepository} from '../execution/editorial-authorization-generation';
import {reconcileEditorialPluginSetting} from '../execution/editorial-plugin-settings-orchestration';
import {recoverEditorialPluginSetting} from '../execution/editorial-plugin-settings-recovery';
import type {PluginRegistry} from '../execution/registries';
import {orbitContextRuntime} from '../orbit-architecture';
import {setLegacyPluginEnabled,setLegacyPluginInstallation,rejectPluginSetting} from './plugin-lifecycle';
import {assertAiCodeDevelopmentPluginCanBeEnabled} from '../execution/runtime-code-policy';
import {assertPluginSettingsDatabaseBoundary,type PluginSettingsApproval} from './plugin-settings-boundary';
import {PluginSettingsUseCases} from '../application/plugin-settings';
import type {EditorialPluginSettingOperations} from '../ports/editorial-plugin-settings';
import type {PluginSettingsNotify as Notify} from '../ports/plugin-lifecycle';

export function rejectPluginSettings(status:number,message:string,code?:string):never{throw new HttpException(code?{statusCode:status,message,code}:message,status);}
export class PluginSettingsService extends PluginSettingsUseCases implements OnModuleDestroy {
  private timer?:NodeJS.Timeout;
  private polling=false;
  private constructor(db:Db,registry:PluginRegistry,defaults:ReadonlyMap<string,boolean>,notify:Notify,mode:'legacy'|'paused'|'participant',editorial?:EditorialPluginSettingOperations){
    super(registry,defaults,notify,mode,orbitContextRuntime,{toggle:(id,enabled)=>setLegacyPluginEnabled(db,registry,notify,id,enabled),install:(request,protectedPlugins)=>setLegacyPluginInstallation(db,registry,notify,request,protectedPlugins)},
      {reject:rejectPluginSetting,assertRuntimeToggle:assertAiCodeDevelopmentPluginCanBeEnabled},rejectPluginSettings,editorial);
  }
  static beforeCutover(db:Db,registry:PluginRegistry,defaults:ReadonlyMap<string,boolean>,notify:Notify,mode:'legacy'|'paused'){
    return new PluginSettingsService(db,registry,defaults,notify,mode);
  }
  /** Only a trusted host can supply and transfer ownership of the dedicated configuration pool. */
  static async participant(db:Db,privatePool:Pool,registry:PluginRegistry,defaults:ReadonlyMap<string,boolean>,notify:Notify,pollMs=5000,approval?:PluginSettingsApproval){
    if(privatePool===db.pool)throw new Error('separate_plugin_configuration_pool_required');
    try{
      const anchor=await assertPluginSettingsDatabaseBoundary(db.pool,privatePool,approval);
      const repository=new EditorialAuthorizationGenerationRepository(privatePool,anchor);
      const editorial:EditorialPluginSettingOperations={observeSettings:()=>repository.observePluginSettings(),observe:()=>repository.observe(),
        reconcile:(generation,id,enabled)=>reconcileEditorialPluginSetting(repository,registry,notify,generation,id,enabled),
        recover:(id,defaultEnabled)=>recoverEditorialPluginSetting(repository,registry,id,undefined,defaultEnabled),close:()=>privatePool.end()};
      const service=new PluginSettingsService(db,registry,defaults,notify,'participant',editorial);
      await service.refresh(false);
      service.timer=setInterval(()=>{
        if(service.polling||service.isClosed())return;
        service.polling=true;void service.refresh().catch(()=>undefined).finally(()=>{service.polling=false;});
      },pollMs);service.timer.unref();return service;
    }catch(error){await privatePool.end();throw error}
  }
  onModuleDestroy(){clearInterval(this.timer);return this.close()}
}
