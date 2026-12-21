import type {DatabasePort} from '../database-port';
import type {ExternalAccount,ExternalCardResource,ExternalIntegrationId,GitHubDeliveryStore,IntegrationConnectionStore} from '../ports/external-integration';

export class PostgresExternalIntegrationStore implements IntegrationConnectionStore,GitHubDeliveryStore {
  constructor(private db:Pick<DatabasePort,'one'|'query'>){}
  connections(ownerId:string,provider:ExternalIntegrationId){
    return this.db.query('SELECT id,display_name,label,status,metadata,created_at FROM integration_connections WHERE owner_id=$1 AND plugin_id=$2 AND enabled ORDER BY created_at',[ownerId,provider]);
  }
  async storeState(provider:ExternalIntegrationId,hash:string,ownerId:string,redirectUri:string){
    await this.db.query("INSERT INTO oauth_states(state_hash,owner_id,plugin_id,redirect_uri,expires_at) VALUES($1,$2,$3,$4,now()+interval '10 minutes')",[hash,ownerId,provider,redirectUri]);
  }
  consumeState(provider:ExternalIntegrationId,hash:string){
    return this.db.one<{owner_id:string;redirect_uri:string}>('UPDATE oauth_states SET used_at=now() WHERE state_hash=$1 AND plugin_id=$2 AND used_at IS NULL AND expires_at>now() RETURNING owner_id,redirect_uri',[hash,provider]);
  }
  upsertConnection(provider:ExternalIntegrationId,ownerId:string,account:ExternalAccount){
    return this.db.one(`INSERT INTO integration_connections(owner_id,plugin_id,external_account_id,display_name,label,credentials_encrypted,metadata) VALUES($1,$2,$3,$4,$4,$5,$6)
      ON CONFLICT(owner_id,plugin_id,external_account_id) DO UPDATE SET display_name=EXCLUDED.display_name,label=EXCLUDED.label,credentials_encrypted=EXCLUDED.credentials_encrypted,enabled=true,status='active',metadata=EXCLUDED.metadata,updated_at=now() RETURNING id`,[ownerId,provider,account.externalId,account.displayName,account.credentials,JSON.stringify(account.metadata)]);
  }
  linkCard(provider:ExternalIntegrationId,ownerId:string,connectionId:string,cardId:string,resource:ExternalCardResource){
    return this.db.one(`INSERT INTO external_resources(owner_id,plugin_id,connection_id,resource_type,external_id,external_parent_id,url,etag,orbit_entity_type,orbit_entity_id,metadata) VALUES($1,$2,$3,$4,$5,$6,$7,$8,'card',$9,$10)
      ON CONFLICT(owner_id,plugin_id,connection_id,resource_type,external_id) DO UPDATE SET orbit_entity_type='card',orbit_entity_id=$9,url=EXCLUDED.url,etag=EXCLUDED.etag,metadata=EXCLUDED.metadata,updated_at=now() RETURNING *`,[ownerId,provider,connectionId,resource.resourceType,resource.externalId,resource.externalParentId,resource.url,resource.etag,cardId,JSON.stringify(resource.metadata)]);
  }
  cardContent(cardId:string){return this.db.one<{title:string;description:string}>('SELECT title,description FROM cards WHERE id=$1',[cardId]);}
  async claimDelivery(delivery:string,event:string,action:string|null){
    return Boolean(await this.db.one('INSERT INTO github_webhook_deliveries(delivery_id,event_name,action) VALUES($1,$2,$3) ON CONFLICT DO NOTHING RETURNING delivery_id',[delivery,event,action]));
  }
  linkedResources(type:string,externalId:string){
    return this.db.query<{owner_id:string;connection_id:string;orbit_entity_id:string}>(`SELECT er.owner_id,er.connection_id,er.orbit_entity_id FROM external_resources er JOIN cards c ON c.id=er.orbit_entity_id WHERE er.plugin_id='github' AND er.resource_type=$1 AND er.external_id=$2 AND er.orbit_entity_type='card'`,[type,externalId]);
  }
  async refreshResource(ownerId:string,resource:ExternalCardResource){
    await this.db.query("UPDATE external_resources SET url=$2,etag=$3,metadata=$4,updated_at=now() WHERE owner_id=$1 AND plugin_id='github' AND resource_type=$5 AND external_id=$6",[ownerId,resource.url,resource.etag,JSON.stringify(resource.metadata),resource.resourceType,resource.externalId]);
  }
  async completeDelivery(delivery:string){await this.db.query('UPDATE github_webhook_deliveries SET processed_at=now() WHERE delivery_id=$1',[delivery]);}
  async failDelivery(delivery:string,error:string){await this.db.query('UPDATE github_webhook_deliveries SET error=$2 WHERE delivery_id=$1',[delivery,error]);}
}
