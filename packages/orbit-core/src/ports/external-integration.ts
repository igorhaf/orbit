export type ExternalIntegrationId='dropbox'|'github';
export type IntegrationReject=(message:string,status:number)=>never;
export type ExternalAccount={externalId:string;displayName:string;credentials:string;metadata:Record<string,unknown>};
export type ExternalCardResource={resourceType:string;externalId:string;externalParentId:string|null;url:string;etag:string|null;metadata:Record<string,unknown>};
export interface IntegrationConnectionStore {
  connections(ownerId:string,provider:ExternalIntegrationId):Promise<Record<string,unknown>[]>;
  storeState(provider:ExternalIntegrationId,hash:string,ownerId:string,redirectUri:string):Promise<void>;
  consumeState(provider:ExternalIntegrationId,hash:string):Promise<{owner_id:string;redirect_uri:string}|null>;
  upsertConnection(provider:ExternalIntegrationId,ownerId:string,account:ExternalAccount):Promise<Record<string,unknown>|null>;
  linkCard(provider:ExternalIntegrationId,ownerId:string,connectionId:string,cardId:string,resource:ExternalCardResource):Promise<Record<string,unknown>|null>;
  cardContent(cardId:string):Promise<{title:string;description:string}|null>;
}
export interface GitHubDeliveryStore {
  claimDelivery(delivery:string,event:string,action:string|null):Promise<boolean>;
  linkedResources(type:string,externalId:string):Promise<{owner_id:string;connection_id:string;orbit_entity_id:string}[]>;
  refreshResource(ownerId:string,resource:ExternalCardResource):Promise<void>;
  completeDelivery(delivery:string):Promise<void>;
  failDelivery(delivery:string,error:string):Promise<void>;
}
export interface IntegrationRequester {
  request<T>(ownerId:string,connectionId:string,path:string,init?:RequestInit):Promise<T>;
}
export interface DropboxRequester {
  request<T>(ownerId:string,connectionId:string,endpoint:string,input?:Record<string,unknown>):Promise<T>;
}
export interface ExternalOAuthProvider {
  configured():boolean;
  authorization(state:string):{redirectUri:string;url:string};
  exchange(code:string,redirectUri:string):Promise<ExternalAccount>;
}
export interface OAuthStateCodec {
  generate():string;
  digest(state:string):string;
}
