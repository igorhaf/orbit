import {buildWebhookEnvelope,validWebhookEvents,webhookFailurePolicy} from '../domain/webhook-delivery';
import type {WebhookHost,WebhookStore} from '../ports/webhook-delivery';

export class WebhookUseCases {
  private running=false;
  constructor(private store:WebhookStore,private host:WebhookHost){}
  private assertEnabled(){if(!this.host.enabled())this.host.reject('O plugin de webhooks está desativado.',409);}
  async eventTypes(user:string,workspace:string){this.assertEnabled();await this.host.authorize(user,workspace);return this.host.eventOptions();}
  async list(user:string,workspace:string){
    this.assertEnabled();await this.host.authorize(user,workspace);
    const subscriptions=await this.store.subscriptions(workspace);
    return Promise.all(subscriptions.map(async item=>{
      let endpoint='Destino HTTPS';try{const url=new URL(item.endpoint);endpoint=`https://${url.host}/…`;}catch{/* Retain the safe fallback for legacy records. */}
      return {id:item.id,endpoint,event_types:item.event_types,active:item.active,created_at:item.created_at,deliveries:await this.store.deliveries(item.id)};
    }));
  }
  async create(user:string,workspace:string,input:Record<string,unknown>){
    this.assertEnabled();await this.host.authorize(user,workspace);
    if(Object.keys(input).some(k=>!['endpoint','event_types'].includes(k)))this.host.reject('Campos inválidos.',400);
    const endpoint=this.host.text(input.endpoint,2048);await this.host.validateTarget(endpoint);
    const events=input.event_types;if(!validWebhookEvents(events,this.host.eventOptions()))return this.host.reject('Selecione eventos de webhook habilitados.',400);
    const {secret,ciphertext}=this.host.createSecret();
    const row=await this.store.create(workspace,endpoint,events,ciphertext,user);
    await this.host.audit(user,'webhook.subscription.created',row!.id,workspace);
    return {id:row!.id,secret};
  }
  async update(user:string,workspace:string,subscription:string,input:Record<string,unknown>){
    this.assertEnabled();await this.host.authorize(user,workspace);
    if(Object.keys(input).some(k=>!['endpoint','event_types','active'].includes(k))||input.active!==undefined&&typeof input.active!=='boolean')this.host.reject('Campos inválidos.',400);
    const current=await this.store.current(this.host.id(subscription),workspace);if(!current)return this.host.reject('Assinatura não encontrada.',404);
    const endpoint=input.endpoint===undefined?current.endpoint:this.host.text(input.endpoint,2048);await this.host.validateTarget(endpoint);
    const events=input.event_types===undefined?current.event_types:input.event_types;
    if(!validWebhookEvents(events,this.host.eventOptions()))return this.host.reject('Selecione eventos de webhook habilitados.',400);
    await this.store.update(subscription,workspace,endpoint,events,input.active??null);
    await this.host.audit(user,'webhook.subscription.updated',subscription,workspace);return {ok:true};
  }
  async remove(user:string,workspace:string,subscription:string){
    this.assertEnabled();await this.host.authorize(user,workspace);
    await this.store.remove(this.host.id(subscription),workspace);
    await this.host.audit(user,'webhook.subscription.deleted',subscription,workspace);return {ok:true};
  }
  async dispatch(){
    if(this.running||!this.host.enabled())return;
    this.running=true;
    try{
      for(const item of await this.store.claim()){
        try{
          await this.host.send(item.endpoint,JSON.stringify(buildWebhookEnvelope(item)),item.secret_ciphertext,item.attempt_count,item.id);
          await this.store.delivered(item.id,item.attempt_count);
        }catch(error){
          const code=this.host.errorCode(error),policy=webhookFailurePolicy(code,item.attempt_count);
          await this.store.failed(item.id,item.attempt_count,policy.status,policy.delay,code);
        }
      }
    }finally{this.running=false;}
  }
}
