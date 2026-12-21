import {EditorialAuthorizationGenerationError,type EditorialAuthorizationGeneration,type EditorialAuthorizationGenerationRef} from './editorial-authorization-generation';

export class RequiredBoardViewError extends EditorialAuthorizationGenerationError{
 readonly reason='required_board_view';
 constructor(){
  super('editorial_generation_operation_failed');
  this.name='RequiredBoardViewError';
 }
}

export type PluginSettingRegistryPort={
 getById(id:string):unknown;
 isInstalled(id:string):boolean;
 setEnabled(id:string,enabled:boolean):void;
 catalog():readonly {id:string;configuredEnabled:boolean;enabled:boolean}[];
};

/** The synchronized state concerns only the observed setting, never editorial readiness. */
export type PluginSettingReadiness=
 | {state:'synchronized';scope:'plugin_setting';generation:EditorialAuthorizationGeneration;effectiveEnabled:boolean}
 | {state:'stale';scope:'plugin_setting';generation:EditorialAuthorizationGeneration}
 | {state:'reconciling'|'unknown';scope:'plugin_setting'};

export type PluginSettingResultStatus=
 | {status:'committed_reconciled';readiness:Extract<PluginSettingReadiness,{state:'synchronized'}>}
 | {status:'committed_local_stale';reason:'registry_update_failed'|'notification_failed'|'verification_failed';
    readiness:Extract<PluginSettingReadiness,{state:'stale'}>}
 | {status:'commit_uncertain'|'rejected'|'failed_rolled_back'|'failed_unconfirmed';reason:string;
    readiness:{state:'unknown';scope:'plugin_setting'}};

export type PluginSettingReconciliationResult=Readonly<PluginSettingResultStatus & {authorizationState:'unavailable'}>;


export interface EditorialPluginSettingWriter {
  write(expected:EditorialAuthorizationGenerationRef,id:string,enabled:boolean):Promise<EditorialAuthorizationGeneration>;
  withPinnedSetting<T>(generation:EditorialAuthorizationGeneration,id:string,read:(configured:unknown)=>T):Promise<T>;
}
export interface EditorialPluginSettingOperations {
  observeSettings():Promise<{settings:Map<string,boolean>}>;
  observe():Promise<EditorialAuthorizationGeneration>;
  reconcile(expected:EditorialAuthorizationGenerationRef,id:string,enabled:boolean):Promise<PluginSettingReconciliationResult>;
  recover(id:string,defaultEnabled:boolean):Promise<{status:string}>;
  close():Promise<void>;
}
