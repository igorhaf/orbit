import {HttpException,Inject,Injectable,Logger,OnModuleDestroy,OnModuleInit,Optional} from '@nestjs/common';
import {Db} from '../db';
import type {AuthMailer} from '../access/auth-lifecycle';
import webpush from 'web-push';
import {pinnedHttpsAgent,resolvePublicHttpsTarget,UnsafeHttpsTargetError} from '../secure-https-target';
import {NotificationUseCases} from '../application/notification-delivery';
import {PostgresNotificationDeliveryStore} from '../infrastructure/notification-delivery-store';

function vapidConfiguration() {
  const publicKey = process.env.WEB_PUSH_VAPID_PUBLIC_KEY?.trim();
  const privateKey = process.env.WEB_PUSH_VAPID_PRIVATE_KEY?.trim();
  const subject = process.env.WEB_PUSH_VAPID_SUBJECT?.trim();
  if (!publicKey || !privateKey || !subject || !/^(?:https:\/\/|mailto:)/i.test(subject)) return null;
  try { webpush.setVapidDetails(subject, publicKey, privateKey); }
  catch { return null; }
  return { publicKey, privateKey, subject };
}

function webOrigin() {
  return (process.env.WEB_ORIGIN || "http://localhost:3000").replace(/\/$/, "");
}

@Injectable()
export class PluginNotifications extends NotificationUseCases implements OnModuleInit,OnModuleDestroy {
  private readonly logger:Logger;
  private emailTimer:NodeJS.Timeout|null=null;
  private pushTimer:NodeJS.Timeout|null=null;
  constructor(@Inject(Db) db:Db,@Optional() @Inject('AUTH_MAILER') mailer?:AuthMailer){
    const logger=new Logger(PluginNotifications.name);
    super(new PostgresNotificationDeliveryStore(db),{
      pushPublicKey:()=>vapidConfiguration()?.publicKey||null,
      preparePush:()=>{const vapid=vapidConfiguration();if(!vapid)return false;webpush.setVapidDetails(vapid.subject,vapid.publicKey,vapid.privateKey);return true;},
      validateEndpoint:resolvePublicHttpsTarget,emailAvailable:()=>Boolean(mailer?.sendMessage),
      sendPush:async(subscription,payload)=>{
        const target=await resolvePublicHttpsTarget(subscription.endpoint),agent=pinnedHttpsAgent(target);
        try{return await webpush.sendNotification(subscription,payload,{TTL:3600,agent});}finally{agent.destroy();}
      },sendEmail:(to,subject,body)=>mailer!.sendMessage!([to],subject,body),
      pushError:error=>({statusCode:typeof error==='object'&&error!==null&&'statusCode' in error?Number((error as {statusCode?:unknown}).statusCode):0,unsafe:error instanceof UnsafeHttpsTargetError}),
      origin:webOrigin,reject:(message,status)=>{throw new HttpException({message},status);},warn:message=>logger.warn(message),
    });
    this.logger=logger;
  }
  onModuleInit(){
    this.emailTimer=setInterval(()=>this.runNotificationEmailWorker(),60_000);this.emailTimer.unref();this.runNotificationEmailWorker();
    this.pushTimer=setInterval(()=>this.runNotificationPushWorker(),30_000);this.pushTimer.unref();this.runNotificationPushWorker();
  }
  onModuleDestroy(){if(this.emailTimer)clearInterval(this.emailTimer);if(this.pushTimer)clearInterval(this.pushTimer);}
  private runNotificationPushWorker(){void this.dispatchNotificationPushes().catch((error:unknown)=>this.logger.error(`Não foi possível processar a fila push (${error instanceof Error?error.name:'erro'}).`));}
  private runNotificationEmailWorker(){void this.dispatchNotificationEmails().catch((error:unknown)=>this.logger.error(`Não foi possível processar a fila de e-mails (${error instanceof Error?error.name:'erro'}).`));}
}
