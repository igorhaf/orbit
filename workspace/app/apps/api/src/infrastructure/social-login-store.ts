import type {PoolClient} from 'pg';
import type {Db} from '../db';
import type {LoginAccount} from '../ports/account-auth';
import type {SocialFlow,SocialIdentityTransaction,SocialLoginStore,VerifiedSocialIdentity} from '../ports/social-login';

class PostgresSocialIdentityTransaction implements SocialIdentityTransaction {
  constructor(private readonly client:PoolClient){}
  async lockIdentity(issuer:string,subject:string){
    await this.client.query("SELECT pg_advisory_xact_lock(hashtextextended($1,0))",[`oauth-identity:${issuer}:${subject}`]);
  }
  async linked(issuer:string,subject:string){
    return (await this.client.query<LoginAccount>(
      `SELECT u.id,u.name,u.email,u.avatar_url,u.preferences,u.is_root,u.disabled,u.email_verified,u.session_version,u.mfa_enabled
       FROM auth_social_identities s JOIN users u ON u.id=s.user_id
       WHERE s.issuer=$1 AND s.subject=$2 FOR UPDATE OF u`,[issuer,subject])).rows[0]||null;
  }
  async matchVerifiedEmail(email:string){
    return (await this.client.query<LoginAccount>(
      `SELECT id,name,email,avatar_url,preferences,is_root,disabled,email_verified,session_version,mfa_enabled
       FROM users WHERE lower(email)=$1 AND email_verified=true AND NOT disabled ORDER BY id LIMIT 2 FOR UPDATE`,[email])).rows;
  }
  async link(accountId:string,identity:VerifiedSocialIdentity,provider:string){
    await this.client.query("INSERT INTO auth_social_identities(user_id,issuer,subject,email) VALUES($1,$2,$3,$4)",[accountId,identity.issuer,identity.subject,identity.email]);
    await this.client.query("INSERT INTO access_audit(actor_id,action,target) VALUES($1,'account.social_identity.linked',$2)",[accountId,provider]);
  }
}
export class PostgresSocialLoginStore implements SocialLoginStore {
  constructor(private readonly db:Db){}
  async saveFlow(hash:string,provider:string,flow:SocialFlow){
    await this.db.query("DELETE FROM auth_social_states WHERE expires_at < now() OR consumed_at IS NOT NULL");
    await this.db.query(
      `INSERT INTO auth_social_states(state_hash,provider,nonce,code_verifier,expires_at)
       VALUES($1,$2,$3,$4,now()+interval '10 minutes')`,[hash,provider,flow.nonce,flow.code_verifier]);
  }
  async consumeFlow(hash:string,provider:string){
    // One atomic statement: concurrent callbacks cannot both consume the flow.
    return (await this.db.query<SocialFlow>(
      `UPDATE auth_social_states SET consumed_at=now() WHERE state_hash=$1 AND provider=$2
       AND consumed_at IS NULL AND expires_at>clock_timestamp() RETURNING nonce,code_verifier`,[hash,provider]))[0]||null;
  }
  async transaction<T>(run:(tx:SocialIdentityTransaction)=>Promise<T>){
    const client=await this.db.pool.connect();
    try{await client.query("BEGIN");const result=await run(new PostgresSocialIdentityTransaction(client));await client.query("COMMIT");return result;}
    catch(error){await client.query("ROLLBACK").catch(()=>undefined);throw error;}
    finally{client.release();}
  }
}
