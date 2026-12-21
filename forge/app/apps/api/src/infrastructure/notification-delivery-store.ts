import type {DatabasePort} from '../database-port';
import type {PluginNotificationPublication} from '../plugins/notification-contract';
import type {NotificationChannel,NotificationDeliveryStore,PushNotificationDelivery,EmailNotificationDelivery,PushSubscription} from '../ports/notification-delivery';

export class PostgresNotificationDeliveryStore implements NotificationDeliveryStore {
  constructor(private db:Pick<DatabasePort,'one'|'query'>){}
  async subscribed(userId:string){return Boolean((await this.db.one<{subscribed:boolean}>('SELECT EXISTS(SELECT 1 FROM notification_push_subscriptions WHERE user_id=$1) AS subscribed',[userId]))?.subscribed);}
  async subscribe(userId:string,subscription:PushSubscription){
    return Boolean(await this.db.one<{user_id:string}>(`INSERT INTO notification_push_subscriptions(user_id,endpoint,p256dh,auth)
       VALUES($1,$2,$3,$4) ON CONFLICT(endpoint) DO UPDATE
       SET p256dh=EXCLUDED.p256dh,auth=EXCLUDED.auth,updated_at=now()
       WHERE notification_push_subscriptions.user_id=EXCLUDED.user_id
       RETURNING user_id`,[userId,subscription.endpoint,subscription.keys.p256dh,subscription.keys.auth]));
  }
  async unsubscribe(userId:string,endpoint:string){await this.db.query('DELETE FROM notification_push_subscriptions WHERE user_id=$1 AND endpoint=$2',[userId,endpoint]);}
  async expire(channel:NotificationChannel){await this.db.query(`UPDATE notification_${channel}_deliveries SET status='failed',updated_at=now()
       WHERE status='sending' AND attempt_count>=5 AND updated_at<=now()-INTERVAL '5 minutes'`);}
  async cancelPendingPushes(){await this.db.query("UPDATE notification_push_deliveries SET status='cancelled',updated_at=now() WHERE status='pending'");}
  claimPushes(){return this.db.query<PushNotificationDelivery>(`WITH due AS (
         SELECT d.id FROM notification_push_deliveries d
         JOIN notification_push_subscriptions s ON s.id=d.subscription_id
         JOIN users u ON u.id=d.user_id
         WHERE (d.status='pending' AND d.available_at<=now()
             OR d.status='sending' AND d.updated_at<=now()-INTERVAL '5 minutes')
           AND d.attempt_count<5 AND u.disabled=false
           AND COALESCE((u.preferences->>'notifications')::boolean,true)
         ORDER BY d.available_at,d.created_at LIMIT 25 FOR UPDATE OF d SKIP LOCKED
       )
       UPDATE notification_push_deliveries d
       SET status='sending',attempt_count=d.attempt_count+1,updated_at=now()
       FROM due,notifications n,notification_push_subscriptions s,users u
       WHERE d.id=due.id AND n.id=d.notification_id AND s.id=d.subscription_id AND u.id=d.user_id
       RETURNING d.id,d.subscription_id,d.user_id,d.attempt_count,s.endpoint,s.p256dh,s.auth,n.title,n.body,n.target_url`);}
  claimEmails(){return this.db.query<EmailNotificationDelivery>(`WITH due AS (
         SELECT d.id FROM notification_email_deliveries d
         JOIN notifications n ON n.id=d.notification_id
         JOIN users u ON u.id=d.user_id
         WHERE (d.status='pending' AND d.available_at<=now()
             OR d.status='sending' AND d.updated_at<=now()-INTERVAL '5 minutes')
           AND d.attempt_count<5 AND u.disabled=false AND u.email_verified=true
           AND COALESCE((u.preferences->>'notifications')::boolean,true)
           AND COALESCE((u.preferences->>'emailNotifications')::boolean,false)
         ORDER BY d.available_at,d.created_at
         LIMIT 25 FOR UPDATE OF d SKIP LOCKED
       )
       UPDATE notification_email_deliveries d
       SET status='sending',attempt_count=d.attempt_count+1,updated_at=now()
       FROM due,notifications n,users u
       WHERE d.id=due.id AND n.id=d.notification_id AND u.id=d.user_id
       RETURNING d.id,d.user_id,d.attempt_count,n.title,n.body,n.target_url,u.email,u.name`);}
  async pushEnabled(userId:string){return Boolean((await this.db.one<{enabled:boolean}>("SELECT COALESCE((preferences->>'notifications')::boolean,true) AS enabled FROM users WHERE id=$1 AND disabled=false",[userId]))?.enabled);}
  emailAccount(userId:string){return this.db.one<{email:string;name:string}>(`SELECT email,name FROM users WHERE id=$1 AND disabled=false AND email_verified=true
           AND COALESCE((preferences->>'notifications')::boolean,true)
           AND COALESCE((preferences->>'emailNotifications')::boolean,false)`,[userId]);}
  async removeSubscription(subscriptionId:string){await this.db.query('DELETE FROM notification_push_subscriptions WHERE id=$1',[subscriptionId]);}
  async cancel(channel:NotificationChannel,id:string){await this.db.query(`UPDATE notification_${channel}_deliveries SET status='cancelled',updated_at=now() WHERE id=$1 AND status='sending'`,[id]);}
  async sent(channel:NotificationChannel,id:string){await this.db.query(`UPDATE notification_${channel}_deliveries SET status='sent',sent_at=now(),updated_at=now() WHERE id=$1 AND status='sending'`,[id]);}
  async retry(channel:NotificationChannel,id:string,state:'pending'|'failed',delay:number){await this.db.query(`UPDATE notification_${channel}_deliveries SET status=$2,available_at=now()+($3::int * INTERVAL '1 second'),updated_at=now() WHERE id=$1 AND status='sending'`,[id,state,delay]);}
  async notificationsEnabled(userId:string){return Boolean((await this.db.one<{enabled:boolean}>("SELECT COALESCE((preferences->>'notifications')::boolean,true) AS enabled FROM users WHERE id=$1",[userId]))?.enabled);}
  insert(notification:PluginNotificationPublication){
    return this.db.one(`INSERT INTO notifications(plugin_id,user_id,board_id,card_id,kind,title,body,target_url)
         VALUES($1,$2,$3,$4,$5,$6,$7,$8) RETURNING id,plugin_id,user_id,kind,title,body,target_url,created_at`,[notification.pluginId,notification.userId,notification.boardId,notification.cardId,notification.kind,notification.title,notification.body,notification.targetUrl]);
  }
}
