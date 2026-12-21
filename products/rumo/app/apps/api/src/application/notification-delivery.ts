import {emailPayload,notificationRetry,pushPayload,validPushKeys,validPushSubscription} from '../domain/notification-delivery';
import {publishPluginNotification,type PluginNotificationInput} from '../plugins/notification-contract';
import type {NotificationDeliveryHost,NotificationDeliveryStore,NotificationPublicationStore} from '../ports/notification-delivery';

export class NotificationPublisherUseCases {
  constructor(private publicationStore:NotificationPublicationStore){}
  publish(pluginId:string,userId:string,input:PluginNotificationInput){return publishPluginNotification(pluginId,userId,input,this.publicationStore);}
}

export class NotificationUseCases extends NotificationPublisherUseCases {
  constructor(private store:NotificationDeliveryStore,private host:NotificationDeliveryHost){super(store);}
  async pushConfig(userId:string){
    const publicKey=this.host.pushPublicKey();return {enabled:Boolean(publicKey),public_key:publicKey||null,subscribed:await this.store.subscribed(userId)};
  }
  async subscribePush(userId:string,input:unknown){
    if(!this.host.pushPublicKey())return this.host.reject('Notificações push indisponíveis.',503);
    if(!validPushSubscription(input))return this.host.reject('Inscrição push inválida.',400);
    try{await this.host.validateEndpoint(input.endpoint);}catch{return this.host.reject('Inscrição push inválida.',400);}
    if(!validPushKeys(input.keys))return this.host.reject('Inscrição push inválida.',400);
    if(!await this.store.subscribe(userId,input))return this.host.reject('Este dispositivo já está associado a outra conta.',409);
    return {ok:true};
  }
  async unsubscribePush(userId:string,endpoint:unknown){
    if(typeof endpoint!=='string'||endpoint.length>2048)return this.host.reject('Inscrição push inválida.',400);
    await this.store.unsubscribe(userId,endpoint);return {ok:true};
  }
  async dispatchNotificationPushes(){
    await this.store.expire('push');
    if(!this.host.preparePush()){await this.store.cancelPendingPushes();return;}
    for(const delivery of await this.store.claimPushes()){
      try{
        if(!await this.store.pushEnabled(delivery.user_id)){await this.store.cancel('push',delivery.id);continue;}
        const payload=pushPayload(delivery,this.host.origin());
        await this.host.sendPush({endpoint:delivery.endpoint,keys:{p256dh:delivery.p256dh,auth:delivery.auth}},payload);
        await this.store.sent('push',delivery.id);
      }catch(error){
        const {statusCode,unsafe}=this.host.pushError(error);
        if(statusCode===404||statusCode===410){await this.store.removeSubscription(delivery.subscription_id);continue;}
        const retryable=!unsafe&&(statusCode===0||statusCode===429||statusCode>=500);
        const {state,delay}=notificationRetry(delivery.attempt_count,retryable);
        await this.store.retry('push',delivery.id,state,delay);
        this.host.warn(`Entrega push ${delivery.id} ${state==='failed'?'esgotou as tentativas':'será repetida'} (${error instanceof Error?error.name:'erro'}).`);
      }
    }
  }
  async dispatchNotificationEmails(){
    await this.store.expire('email');if(!this.host.emailAvailable())return;
    const deliveries=await this.store.claimEmails(),origin=this.host.origin();
    for(const delivery of deliveries){
      try{
        const account=await this.store.emailAccount(delivery.user_id);
        if(!account){await this.store.cancel('email',delivery.id);continue;}
        const {subject,body}=emailPayload(delivery,account.name,origin);
        await this.host.sendEmail(account.email,subject,body);
        await this.store.sent('email',delivery.id);
      }catch(error){
        const {state,delay}=notificationRetry(delivery.attempt_count);
        await this.store.retry('email',delivery.id,state,delay);
        this.host.warn(`E-mail de notificação ${delivery.id} ${state==='failed'?'esgotou as tentativas':'será repetido'} (${error instanceof Error?error.name:'erro'}).`);
      }
    }
  }
}
