import {EditorialAuthorizationGenerationError,type EditorialAuthorizationGeneration,type EditorialAuthorizationGenerationRef} from '../ports/editorial-authorization-generation';
import {RequiredBoardViewError,type EditorialPluginSettingWriter,type PluginSettingResultStatus,type PluginSettingRegistryPort,type PluginSettingReconciliationResult} from '../ports/editorial-plugin-settings';

const unknown=Object.freeze({state:'unknown',scope:'plugin_setting'} as const);
const unavailable={authorizationState:'unavailable'} as const;
const rejected=(reason:string):PluginSettingReconciliationResult=>
 ({status:'rejected',reason,readiness:unknown,...unavailable});

/** Internal DEV-shaped flow. The caller must authenticate and authorize before invoking it. */
export async function reconcilePluginSetting(
 writer:EditorialPluginSettingWriter,
 registry:PluginSettingRegistryPort,
 pluginsChanged:(id:string)=>void|Promise<void>,
 expected:EditorialAuthorizationGenerationRef,
 id:string,
 enabled:boolean,
):Promise<PluginSettingReconciliationResult>{
 if(typeof id!=='string'||typeof enabled!=='boolean')return rejected('invalid_setting');
 try{
  if(!registry.isInstalled(id))return rejected('plugin_not_installed');
  registry.getById(id);
 }catch{
  return rejected('plugin_unknown');
 }

 let generation:EditorialAuthorizationGeneration;
 try{
  generation=await writer.write(expected,id,enabled);
 }catch(error){
  if(error instanceof RequiredBoardViewError)return rejected(error.reason);
  if(error instanceof TypeError&&error.message==='editorial_plugin_setting_invalid')return rejected('invalid_setting');
  if(error instanceof EditorialAuthorizationGenerationError){
   switch(error.code){
    case 'editorial_generation_expected_invalid':
    case 'editorial_generation_domain_mismatch':
    case 'editorial_generation_conflict':
     return rejected(error.code);
    case 'editorial_generation_commit_uncertain':
     return {status:'commit_uncertain',reason:error.code,readiness:unknown,...unavailable};
    default:
     return {status:error.rollbackConfirmed?'failed_rolled_back':'failed_unconfirmed',
      reason:error.code,readiness:unknown,...unavailable};
   }
  }
  return {status:'failed_unconfirmed',reason:'writer_failed',readiness:unknown,...unavailable};
 }

 const stale=(reason:Extract<PluginSettingResultStatus,{status:'committed_local_stale'}>['reason']):PluginSettingReconciliationResult=>
  ({status:'committed_local_stale',reason,readiness:{state:'stale',scope:'plugin_setting',generation},...unavailable});
 try{registry.setEnabled(id,enabled)}catch{return stale('registry_update_failed')}
 try{await pluginsChanged(id)}catch{return stale('notification_failed')}

 try{
  const effectiveEnabled=await writer.withPinnedSetting(generation,id,configured=>{
   if(configured!==undefined&&typeof configured!=='boolean')throw new Error('plugin_setting_observation_invalid');
   const local=registry.catalog().find(item=>item.id===id);
   if((configured??true)!==enabled||!local||!registry.isInstalled(id)||local.configuredEnabled!==enabled){
    throw new Error('plugin_setting_observation_mismatch');
   }
   return local.enabled;
  });
  return {status:'committed_reconciled',
   readiness:{state:'synchronized',scope:'plugin_setting',generation,effectiveEnabled},...unavailable};
 }catch{
  return stale('verification_failed');
 }
}
