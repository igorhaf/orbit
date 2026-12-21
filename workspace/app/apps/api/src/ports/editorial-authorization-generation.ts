export type EditorialAuthorizationGenerationRef=Readonly<{domainId:string;revision:string}>;
export type EditorialAuthorizationGeneration=EditorialAuthorizationGenerationRef & Readonly<{
 authorizationState:'unavailable';
 configurationVerification:'unknown';
}>;

/** Read-only observation needed to reconcile a locally configured plugin. */
export interface PluginSettingObservationReader {
 observePluginSetting(pluginId:string,defaultEnabled?:boolean):Promise<{generation:EditorialAuthorizationGeneration;explicit:boolean;enabled:boolean}>;
}

export type EditorialGenerationErrorCode='editorial_generation_expected_invalid'|'editorial_generation_unavailable'|
 'editorial_generation_domain_mismatch'|'editorial_generation_conflict'|'editorial_generation_operation_failed'|
 'editorial_generation_commit_uncertain';

export class EditorialAuthorizationGenerationError extends Error{
 rollbackConfirmed=false;
 constructor(readonly code:EditorialGenerationErrorCode){
  super(code);
  this.name='EditorialAuthorizationGenerationError';
 }
}

