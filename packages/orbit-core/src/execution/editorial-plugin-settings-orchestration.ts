import type {EditorialAuthorizationGenerationRef,EditorialAuthorizationGenerationRepository} from './editorial-authorization-generation';
import {writeEditorialPluginSetting} from './editorial-plugin-settings-writer';
import {reconcilePluginSetting} from '../application/editorial-plugin-setting';
import type {PluginSettingRegistryPort} from '../ports/editorial-plugin-settings';
export type {PluginSettingReadiness,PluginSettingReconciliationResult} from '../ports/editorial-plugin-settings';

/** Composition for generation-pinned PostgreSQL writes and observation. */
export function reconcileEditorialPluginSetting(repository:EditorialAuthorizationGenerationRepository,registry:PluginSettingRegistryPort,pluginsChanged:(id:string)=>void|Promise<void>,expected:EditorialAuthorizationGenerationRef,id:string,enabled:boolean){
  return reconcilePluginSetting({
    write:(generation,key,value)=>writeEditorialPluginSetting(repository,generation,key,value),
    withPinnedSetting:(generation,key,read)=>repository.withPinned(generation,async db=>{const {rows}=await db.query('SELECT enabled FROM plugin_settings WHERE plugin_id=$1',[key]);return read(rows[0]?.enabled)}),
  },registry,pluginsChanged,expected,id,enabled);
}
