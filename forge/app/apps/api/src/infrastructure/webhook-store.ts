import type {DatabasePort} from '../database-port';
import type {WebhookDelivery,WebhookStore,WebhookSubscription} from '../ports/webhook-delivery';
import {CLAIM_WEBHOOK_DELIVERIES_SQL} from '../plugins/webhook-delivery-claim';

export class PostgresWebhookStore implements WebhookStore {
  constructor(private db:Pick<DatabasePort,'query'|'one'>){}
  async workspaceExists(workspace:string){return Boolean(await this.db.one('SELECT id FROM workspaces WHERE id=$1 AND archived_at IS NULL',[workspace]));}
  async canManage(user:string,workspace:string){return Boolean(await this.db.one('SELECT user_id FROM workspace_members WHERE workspace_id=$1 AND user_id=$2 AND can_manage',[workspace,user]));}
  subscriptions(workspace:string){return this.db.query<WebhookSubscription>('SELECT id,endpoint,event_types,active,created_at FROM webhook_subscriptions WHERE workspace_id=$1 ORDER BY created_at DESC',[workspace]);}
  deliveries(subscription:string){return this.db.query('SELECT d.id,e.event_type,d.status,d.attempt_count,d.last_error,d.created_at,d.updated_at FROM webhook_deliveries d JOIN webhook_events e ON e.id=d.event_id WHERE d.subscription_id=$1 ORDER BY d.created_at DESC LIMIT 20',[subscription]);}
  create(workspace:string,endpoint:string,events:string[],encryptedSecret:string,user:string){return this.db.one<{id:string}>('INSERT INTO webhook_subscriptions(workspace_id,endpoint,event_types,secret_ciphertext,created_by) VALUES($1,$2,$3,$4,$5) RETURNING id',[workspace,endpoint,events,encryptedSecret,user]);}
  current(subscription:string,workspace:string){return this.db.one<{endpoint:string;event_types:string[]}>('SELECT endpoint,event_types FROM webhook_subscriptions WHERE id=$1 AND workspace_id=$2',[subscription,workspace]);}
  async update(subscription:string,workspace:string,endpoint:string,events:string[],active:unknown){await this.db.query('UPDATE webhook_subscriptions SET endpoint=$3,event_types=$4,active=COALESCE($5,active) WHERE id=$1 AND workspace_id=$2',[subscription,workspace,endpoint,events,active]);}
  async remove(subscription:string,workspace:string){await this.db.query('DELETE FROM webhook_subscriptions WHERE id=$1 AND workspace_id=$2',[subscription,workspace]);}
  claim(){return this.db.query<WebhookDelivery>(CLAIM_WEBHOOK_DELIVERIES_SQL);}
  async delivered(id:string,attempt:number){await this.db.query("UPDATE webhook_deliveries SET status='delivered',last_error=NULL,updated_at=now() WHERE id=$1 AND status='sending' AND attempt_count=$2",[id,attempt]);}
  async failed(id:string,attempt:number,status:'dead_letter'|'pending',delay:number,code:string){await this.db.query("UPDATE webhook_deliveries SET status=$3,available_at=now()+($4::int*interval '1 second'),last_error=$5,updated_at=now() WHERE id=$1 AND status='sending' AND attempt_count=$2",[id,attempt,status,delay,code]);}
}
