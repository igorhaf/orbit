import type {LoginAccount} from '../ports/account-auth';
import {socialAuthorization,validSocialCallback} from '../domain/social-login';
import type {SocialFlowCrypto,SocialLoginReject,SocialLoginStore,SocialOidcGateway,SocialProviderRegistry} from '../ports/social-login';

export class SocialLoginUseCases {
  constructor(private readonly registry:SocialProviderRegistry,private readonly gateway:SocialOidcGateway,private readonly crypto:SocialFlowCrypto,private readonly store:SocialLoginStore,private readonly reject:SocialLoginReject){}
  listProviders(){return this.registry.list();}
  async start(input:string){
    const config=this.registry.config(input);
    const metadata=await this.gateway.metadata(config.issuer);
    const flow=this.crypto.generate();
    await this.store.saveFlow(this.crypto.digest(flow.state),config.provider,{nonce:flow.nonce,code_verifier:flow.verifier});
    return socialAuthorization(config,metadata,flow);
  }
  async finish(input:string,stateInput:unknown,codeInput:unknown):Promise<LoginAccount>{
    const config=this.registry.config(input);
    if(!validSocialCallback(stateInput,codeInput))return this.reject("Resposta de login social inválida.",400);
    const flow=await this.store.consumeFlow(this.crypto.digest(stateInput as string),config.provider);
    if(!flow)return this.reject("A tentativa de login expirou. Tente novamente.",401);
    const metadata=await this.gateway.metadata(config.issuer);
    const identity=await this.gateway.identity(config,metadata,codeInput as string,flow);
    return this.store.transaction(async tx=>{
      await tx.lockIdentity(identity.issuer,identity.subject);
      let row=await tx.linked(identity.issuer,identity.subject);
      if(!row){
        const matches=await tx.matchVerifiedEmail(identity.email);
        if(matches.length>1)return this.reject("Há mais de uma conta Orbita com este endereço normalizado; a equipe precisa revisar o cadastro.",409);
        row=matches[0];
        if(!row)return this.reject("Não há uma conta Orbita verificada para este endereço. Crie ou solicite uma conta antes de entrar com login social.",403);
        await tx.link(row.id,identity,config.provider);
      }
      if(row.disabled||!row.email_verified)return this.reject("Esta conta não pode entrar com login social.",403);
      return row;
    });
  }
}
