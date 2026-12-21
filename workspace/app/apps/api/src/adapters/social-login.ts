import {createHash,randomBytes} from 'node:crypto';
import {HttpException,Inject,Injectable,Optional} from '@nestjs/common';
import {Db} from '../db';
import {SocialLoginUseCases} from '../application/social-login';
import {PostgresSocialLoginStore} from '../infrastructure/social-login-store';
import {EnvironmentSocialProviderRegistry} from './social-provider-registry';
import {OidcSocialGateway} from './oidc-social-gateway';
import type {SocialFlowCrypto,SocialLoginReject} from '../ports/social-login';

export const SOCIAL_LOGIN_FETCH=Symbol("SOCIAL_LOGIN_FETCH");
const reject:SocialLoginReject=(message,status)=>{throw new HttpException(message,status);};
const crypto:SocialFlowCrypto={
  generate(){
    const state=randomBytes(32).toString("base64url"),nonce=randomBytes(32).toString("base64url"),verifier=randomBytes(48).toString("base64url");
    return {state,nonce,verifier,challenge:createHash("sha256").update(verifier).digest("base64url")};
  },
  digest:value=>createHash("sha256").update(value).digest("hex"),
};
@Injectable()
export class SocialLoginService extends SocialLoginUseCases {
  constructor(@Inject(Db) db:Db,@Optional() @Inject(SOCIAL_LOGIN_FETCH) fetcher?:typeof fetch){
    super(new EnvironmentSocialProviderRegistry(process.env,reject),new OidcSocialGateway(fetcher??globalThis.fetch.bind(globalThis),reject),crypto,new PostgresSocialLoginStore(db),reject);
  }
}
