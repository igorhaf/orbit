import type {PoolClient} from 'pg';
import type {Db} from '../db';
import {PLUGIN_ID,type ProcessIdentity,type TunnelConfig} from '../cloudflare-tunnel/configuration';
import type {StoredTunnel,TunnelLease,TunnelStorage} from '../ports/cloudflare-tunnel';

const lockKey='orbit:cloudflare-tunnel';

class PostgresTunnelLease implements TunnelLease {
  private held=true;
  private readonly listener:()=>void;
  constructor(private readonly client:PoolClient,onLost:(lease:TunnelLease)=>void){
    this.listener=()=>{
      if(!this.held)return;
      this.held=false;this.client.removeListener('error',this.listener);
      this.client.release(true);onLost(this);
    };
    this.client.on('error',this.listener);
  }
  get active(){return this.held;}
  private assertActive(){if(!this.held)throw new Error('Lock do plugin perdido.');}
  async save(ownerId:string,encrypted:string,configuration:TunnelConfig){
    this.assertActive();
    const result=await this.client.query<StoredTunnel>("INSERT INTO integration_connections(owner_id,plugin_id,external_account_id,display_name,label,credentials_encrypted,metadata) VALUES($1,$2,'local','Cloudflare Tunnel','Cloudflare Tunnel',$3,$4::jsonb) ON CONFLICT(owner_id,plugin_id,external_account_id) DO UPDATE SET credentials_encrypted=excluded.credentials_encrypted,metadata=excluded.metadata,updated_at=now() RETURNING id,owner_id,credentials_encrypted,metadata",[ownerId,PLUGIN_ID,encrypted,JSON.stringify({configuration,runtime:null})]);
    return result.rows[0]||null;
  }
  async persistIdentity(rowId:string,identity:ProcessIdentity|null){
    this.assertActive();
    const result=await this.client.query("UPDATE integration_connections SET metadata=jsonb_set(metadata,'{runtime}',$2::jsonb),updated_at=now() WHERE id=$1 RETURNING id",[rowId,JSON.stringify(identity)]);
    return result.rows.length>0;
  }
  async release(){
    if(!this.held)return;
    this.held=false;this.client.removeListener('error',this.listener);
    try{await this.client.query('SELECT pg_advisory_unlock(hashtext($1))',[lockKey]);}
    catch{/* A disconnected session releases its advisory lock. */}
    finally{this.client.release();}
  }
}

export class PostgresTunnelStorage implements TunnelStorage {
  constructor(private readonly db:Db){}
  async enabled(){return (await this.db.one<{enabled:boolean}>('SELECT enabled FROM plugin_settings WHERE plugin_id=$1',[PLUGIN_ID]))?.enabled===true;}
  load(){return this.db.one<StoredTunnel>("SELECT id,owner_id,credentials_encrypted,metadata FROM integration_connections WHERE plugin_id=$1 AND external_account_id='local' ORDER BY created_at LIMIT 1",[PLUGIN_ID]);}
  async acquire(onLost:(lease:TunnelLease)=>void){
    const client=await this.db.pool.connect();
    try{
      const result=await client.query<{locked:boolean}>('SELECT pg_try_advisory_lock(hashtext($1)) AS locked',[lockKey]);
      if(!result.rows[0].locked){client.release();return null;}
      return new PostgresTunnelLease(client,onLost);
    }catch(error){client.release();throw error;}
  }
}
