import {HttpException,Inject,Injectable,OnModuleDestroy,OnModuleInit,Optional} from '@nestjs/common';
import {AccessService,id,text} from '../access/access';
import {Db} from '../db';
import {PluginRegistry} from '../execution/registries';
import {UnsafeHttpsTargetError} from '../secure-https-target';
import {INTEGRATION_OBSERVER,type IntegrationObserver} from '../plugins/integration-observation';
import {webhookEventOptions} from '../domain/webhook-delivery';
import {WebhookUseCases} from '../application/webhook-delivery';
import {PostgresWebhookStore} from '../infrastructure/webhook-store';
import {createWebhookSecret,deliverSignedWebhook} from './webhook-crypto';
import {validatePublicHttpsTarget} from './webhook-https';

@Injectable()
export class WebhooksService extends WebhookUseCases implements OnModuleInit,OnModuleDestroy {
  private timer?:NodeJS.Timeout;
  constructor(@Inject(Db) db:Db,@Inject(AccessService) private access:AccessService,@Inject(PluginRegistry) registry:PluginRegistry,@Optional() @Inject(INTEGRATION_OBSERVER) observer?:IntegrationObserver){
    const store=new PostgresWebhookStore(db);
    super(store,{
      enabled:()=>registry.isEnabled('webhooks'),eventOptions:()=>webhookEventOptions(registry),
      authorize:async(user,workspace)=>{
        id(workspace);if(!await store.workspaceExists(workspace))throw new HttpException('Workspace não encontrado.',404);
        if(!await access.isRootForAuthorization(user)){
          await access.require(user,'webhooks.manage','workspace',workspace);
          if(!await store.canManage(user,workspace))throw new HttpException('Somente administradores do workspace podem gerenciar webhooks.',403);
        }
      },audit:async(user,action,subscription,workspace)=>{await access.audit(user,action,subscription,{type:'workspace',id:workspace});},
      id,text,reject:(message,status)=>{throw new HttpException(message,status);},validateTarget:validatePublicHttpsTarget,
      createSecret:createWebhookSecret,send:(endpoint,payload,ciphertext,attempt,deliveryId)=>deliverSignedWebhook(endpoint,payload,ciphertext,attempt,observer,deliveryId),
      errorCode:error=>error instanceof Error&&/^HTTP_[0-9]+$/.test(error.message)?error.message:error instanceof HttpException||error instanceof UnsafeHttpsTargetError?'UNSAFE_DESTINATION':error instanceof Error&&error.message==='TIMEOUT'?'TIMEOUT':'DELIVERY_ERROR',
    });
  }
  onModuleInit(){this.access.registerPermissions(['webhooks.manage'],'webhooks');this.timer=setInterval(()=>void this.dispatch().catch(()=>undefined),5000);this.timer.unref();void this.dispatch().catch(()=>undefined);}
  onModuleDestroy(){if(this.timer)clearInterval(this.timer);}
}
