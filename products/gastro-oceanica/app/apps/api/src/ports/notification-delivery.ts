import type {PluginNotificationInput,PluginNotificationPublication} from '../plugins/notification-contract';
export type NotificationChannel='push'|'email';
export type NotificationDelivery={id:string;user_id:string;attempt_count:number;title:string;body:string;target_url:string|null};
export type PushSubscription={endpoint:string;keys:{p256dh:string;auth:string}};
export type PushNotificationDelivery=NotificationDelivery&{subscription_id:string;endpoint:string;p256dh:string;auth:string};
export type EmailNotificationDelivery=NotificationDelivery&{email:string;name:string};
export const PLUGIN_NOTIFICATION_PUBLISHER=Symbol.for('orbit.plugin-notification-publisher');
export interface PluginNotificationPublisher {publish(pluginId:string,userId:string,input:PluginNotificationInput):Promise<unknown>;}

export interface NotificationPublicationStore {
  notificationsEnabled(userId:string):Promise<boolean>;
  insert(params:PluginNotificationPublication):Promise<Record<string,unknown>|null>;
}
export interface NotificationDeliveryStore extends NotificationPublicationStore {
  subscribed(userId:string):Promise<boolean>;
  subscribe(userId:string,subscription:PushSubscription):Promise<boolean>;
  unsubscribe(userId:string,endpoint:string):Promise<void>;
  expire(channel:NotificationChannel):Promise<void>;
  cancelPendingPushes():Promise<void>;
  claimPushes():Promise<PushNotificationDelivery[]>;
  claimEmails():Promise<EmailNotificationDelivery[]>;
  pushEnabled(userId:string):Promise<boolean>;
  emailAccount(userId:string):Promise<{email:string;name:string}|null>;
  removeSubscription(subscriptionId:string):Promise<void>;
  cancel(channel:NotificationChannel,id:string):Promise<void>;
  sent(channel:NotificationChannel,id:string):Promise<void>;
  retry(channel:NotificationChannel,id:string,state:'pending'|'failed',delay:number):Promise<void>;
}
export interface NotificationDeliveryHost {
  pushPublicKey():string|null;
  preparePush():boolean;
  validateEndpoint(endpoint:string):Promise<unknown>;
  emailAvailable():boolean;
  sendPush(subscription:PushSubscription,payload:string):Promise<unknown>;
  sendEmail(to:string,subject:string,body:string):Promise<unknown>;
  pushError(error:unknown):{statusCode:number;unsafe:boolean};
  origin():string;
  reject(message:string,status:number):never;
  warn(message:string):void;
}
