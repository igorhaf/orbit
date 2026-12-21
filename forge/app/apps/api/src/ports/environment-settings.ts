import type {PluginConfigurationField} from '../plugins/contract';

export type EnvironmentSettingsReject=(message:string,status:number)=>never;
export interface EnvironmentSettingsStore {
  read():Promise<Record<string,string>>;
  saveApi(changes:Record<string,string>,clear:string[]):Promise<void>;
  saveWeb(changes:Record<string,string>,clear:string[]):Promise<void>;
  runtimeValue(key:string):string|undefined;
  applyRuntimeValue(key:string,value:string):void;
}
export interface EnvironmentSettingsHost {
  plugin(id:string):{id:string;name:string;configuration?:PluginConfigurationField[]};
  oauthRedirectUri(id:string):string|undefined;
  isVaultReference(value:string):boolean;
  resolveVaultReference?:(value:string,owner?:string)=>Promise<string>;
  backupConfigs?():Promise<{deliveries:Array<{status:string;error?:string|null}>}>;
}
