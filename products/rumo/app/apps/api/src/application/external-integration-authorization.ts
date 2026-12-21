import type {ExternalIntegrationId,ExternalOAuthProvider,IntegrationConnectionStore,IntegrationReject,OAuthStateCodec} from '../ports/external-integration';

/** One-time state is consumed before any provider exchange. The store owns atomicity. */
export class ExternalIntegrationAuthorization {
  constructor(private id:ExternalIntegrationId,private store:IntegrationConnectionStore,private provider:ExternalOAuthProvider,private state:OAuthStateCodec,private reject:IntegrationReject){}
  configured(){return this.provider.configured();}
  connections(ownerId:string){return this.store.connections(ownerId,this.id);}
  async start(ownerId:string){
    const value=this.state.generate(),authorization=this.provider.authorization(value);
    await this.store.storeState(this.id,this.state.digest(value),ownerId,authorization.redirectUri);
    return {url:authorization.url};
  }
  async complete(code:string,state:string){
    const pending=await this.store.consumeState(this.id,this.state.digest(state||''));
    if(!pending)return this.reject('Estado OAuth inválido ou expirado.',400);
    const account=await this.provider.exchange(code,pending.redirect_uri);
    return this.store.upsertConnection(this.id,pending.owner_id,account);
  }
}
