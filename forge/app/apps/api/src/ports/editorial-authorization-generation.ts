export type EditorialAuthorizationGenerationRef=Readonly<{domainId:string;revision:string}>;
export type EditorialAuthorizationGeneration=EditorialAuthorizationGenerationRef & Readonly<{
 authorizationState:'unavailable';
 configurationVerification:'unknown';
}>;

/** Read-only observation needed to reconcile a locally configured plugin. */
export interface PluginSettingObservationReader {
 observePluginSetting(pluginId:string,defaultEnabled?:boolean):Promise<{generation:EditorialAuthorizationGeneration;explicit:boolean;enabled:boolean}>;
}
