import type {PluginBoardViewState,PluginInstallationRegistry,RejectPluginSetting} from '../domain/plugin-installation-policy';
export type PluginLifecycleRow={plugin_id:string;kind:'enabled'|'installed';value:boolean};
export type PluginInstallationObservation={plugin_id:string;installed:boolean};
export type BoardViewGuard=(rows:PluginBoardViewState[])=>void;
export type PluginSettingsNotify=(id:string)=>void|Promise<void>;
export interface PluginLifecycleRegistry extends PluginInstallationRegistry {
  setEnabled(id:string,enabled:boolean):void;
  setInstalled(id:string,installed:boolean):void;
  assertCanSetEnabled(id:string,enabled:boolean):void;
}
export interface PluginLifecycleStore {
  snapshot():Promise<PluginLifecycleRow[]>;
  legacyAvailable():Promise<boolean>;
  install(order:string[],installed:boolean,guard?:BoardViewGuard):Promise<{commitUncertain:boolean}>;
  observeInstallation(order:string[]):Promise<PluginInstallationObservation[]>;
  toggle(id:string,enabled:boolean,guard?:BoardViewGuard):Promise<void>;
}
export interface PluginLifecyclePolicy {
  reject:RejectPluginSetting;
  assertRuntimeToggle(runtime:string,id:string,enabled:boolean):void;
}
