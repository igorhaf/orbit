import type {LoginAccount} from './account-auth';

export type SocialLoginReject=(message:string,status:number)=>never;
export type OidcMetadata={issuer:string;authorization_endpoint:string;token_endpoint:string;jwks_uri:string};
export type OidcClaims={iss?:string;sub?:string;aud?:string|string[];azp?:string;exp?:number;iat?:number;nonce?:string;email?:string;email_verified?:boolean|string;name?:string;picture?:string};
export type SocialProviderConfig={provider:string;clientId:string;clientSecret:string;issuer:string;callback:string};
export type SocialFlow={nonce:string;code_verifier:string};
export type VerifiedSocialIdentity={issuer:string;subject:string;email:string};
export interface SocialProviderRegistry {
  config(input:string):SocialProviderConfig;
  list():{providers:{id:string;name:string}[]};
}
export interface SocialOidcGateway {
  metadata(issuer:string):Promise<OidcMetadata>;
  identity(config:SocialProviderConfig,metadata:OidcMetadata,code:string,flow:SocialFlow):Promise<VerifiedSocialIdentity>;
}
export interface SocialFlowCrypto {
  generate():{state:string;nonce:string;verifier:string;challenge:string};
  digest(value:string):string;
}
export interface SocialIdentityTransaction {
  lockIdentity(issuer:string,subject:string):Promise<void>;
  linked(issuer:string,subject:string):Promise<LoginAccount|null>;
  matchVerifiedEmail(email:string):Promise<LoginAccount[]>;
  link(accountId:string,identity:VerifiedSocialIdentity,provider:string):Promise<void>;
}
export interface SocialLoginStore {
  saveFlow(hash:string,provider:string,flow:SocialFlow):Promise<void>;
  consumeFlow(hash:string,provider:string):Promise<SocialFlow|null>;
  transaction<T>(run:(tx:SocialIdentityTransaction)=>Promise<T>):Promise<T>;
}
