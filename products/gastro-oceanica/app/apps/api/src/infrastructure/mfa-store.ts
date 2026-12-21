import type {PoolClient} from 'pg';
import type {Db} from '../db';
import type {MfaAccount,MfaChallenge,MfaPasswordAccount,MfaPurpose,MfaStore,MfaTransaction} from '../ports/mfa';

class PostgresMfaTransaction implements MfaTransaction {
  constructor(private readonly client:PoolClient){}
  async lockAccount(userId:string){return (await this.client.query<MfaAccount>('SELECT email,email_verified,mfa_enabled,session_version FROM users WHERE id=$1 AND NOT disabled FOR UPDATE',[userId])).rows[0]||null;}
  async lockIssuance(userId:string,purpose:MfaPurpose){await this.client.query('SELECT pg_advisory_xact_lock(hashtextextended($1,0))',[`mfa:${userId}:${purpose}`]);}
  async prune(retentionDays:number){await this.client.query('DELETE FROM auth_mfa_challenges WHERE created_at < now()-make_interval(days => $1)',[retentionDays]);}
  async countRecent(userId:string,purpose:MfaPurpose){return Number((await this.client.query<{count:string}>("SELECT count(*)::text AS count FROM auth_mfa_challenges WHERE user_id=$1 AND purpose=$2 AND created_at>=now()-interval '1 hour'",[userId,purpose])).rows[0]?.count||0);}
  async replaceChallenge(id:string,userId:string,purpose:MfaPurpose,hash:string,version:number){
    await this.client.query('UPDATE auth_mfa_challenges SET consumed_at=now() WHERE user_id=$1 AND purpose=$2 AND consumed_at IS NULL',[userId,purpose]);
    await this.client.query("INSERT INTO auth_mfa_challenges(id,user_id,purpose,code_hash,session_version,expires_at) VALUES($1,$2,$3,$4,$5,now()+interval '10 minutes')",[id,userId,purpose,hash,version]);
  }
  private readonly challengeSql=`SELECT c.id,c.user_id,c.purpose,c.code_hash,c.attempts,c.expires_at,c.consumed_at,c.session_version AS challenge_session_version,
    u.name,u.email,u.avatar_url,u.preferences,u.is_root,u.disabled,u.email_verified,u.session_version,u.mfa_enabled
    FROM auth_mfa_challenges c JOIN users u ON u.id=c.user_id WHERE c.id=$1`;
  async lockChallengeOwner(id:string){return (await this.client.query<MfaChallenge>(`${this.challengeSql} FOR UPDATE OF u`,[id])).rows[0]||null;}
  async lockedChallenge(id:string,userId:string){return (await this.client.query<MfaChallenge>(`${this.challengeSql} AND c.user_id=$2 FOR UPDATE OF c`,[id,userId])).rows[0]||null;}
  async invalidAttempt(id:string,maximum:number){await this.client.query('UPDATE auth_mfa_challenges SET attempts=attempts+1,consumed_at=CASE WHEN attempts+1>=$2 THEN now() ELSE consumed_at END WHERE id=$1',[id,maximum]);}
  async consume(id:string){await this.client.query('UPDATE auth_mfa_challenges SET consumed_at=now() WHERE id=$1',[id]);}
  async changeState(userId:string,enabled:boolean){
    await this.client.query('UPDATE users SET mfa_enabled=$2 WHERE id=$1',[userId,enabled]);
    await this.client.query('UPDATE auth_mfa_challenges SET consumed_at=now() WHERE user_id=$1 AND consumed_at IS NULL',[userId]);
    await this.client.query('INSERT INTO access_audit(actor_id,action) VALUES($1,$2)',[userId,enabled?'account.mfa.enabled':'account.mfa.disabled']);
  }
}
export class PostgresMfaStore implements MfaStore {
  constructor(private readonly db:Db){}
  async transaction<T>(operation:(tx:MfaTransaction)=>Promise<T>):Promise<T>{
    const client=await this.db.pool.connect();
    try{await client.query('BEGIN');const result=await operation(new PostgresMfaTransaction(client));await client.query('COMMIT');return result;}
    catch(error){await client.query('ROLLBACK').catch(()=>undefined);throw error;}finally{client.release();}
  }
  passwordAccount(userId:string){return this.db.one<MfaPasswordAccount>('SELECT password_hash,mfa_enabled,email_verified,session_version FROM users WHERE id=$1 AND NOT disabled',[userId]);}
  challengePurpose(id:string,userId:string){return this.db.one<{purpose:'enable'|'disable'}>("SELECT purpose FROM auth_mfa_challenges WHERE id=$1 AND user_id=$2 AND purpose IN ('enable','disable') AND consumed_at IS NULL",[id,userId]);}
  status(userId:string){return this.db.one<{mfa_enabled:boolean}>('SELECT mfa_enabled FROM users WHERE id=$1 AND NOT disabled',[userId]);}
  async invalidate(id:string){await this.db.query('UPDATE auth_mfa_challenges SET consumed_at=now() WHERE id=$1',[id]);}
}
