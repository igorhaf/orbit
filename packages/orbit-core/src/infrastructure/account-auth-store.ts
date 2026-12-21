import type {PoolClient} from 'pg';
import type {Db} from '../db';
import type {AccountAuthStore,AccountAuthTransaction,AdministrativeEmailAccount,EmailAccount,EmailToken,InviteAccount,PasswordToken,PasswordTokenPurpose,RecoveryAccount} from '../ports/account-auth';

class PostgresAccountAuthTransaction implements AccountAuthTransaction {
  constructor(private readonly client:PoolClient){}
  async lockInvitation(email:string,emailHash:string){
    await this.client.query('SELECT pg_advisory_xact_lock(hashtextextended($1,0))',[`account-invite:${emailHash}`]);
    return (await this.client.query<InviteAccount>('SELECT id,email_verified,is_root FROM users WHERE email=$1 FOR UPDATE',[email])).rows[0]||null;
  }
  async createInvitedUser(name:string,email:string,passwordHash:string){
    return (await this.client.query<{id:string}>('INSERT INTO users(name,email,password_hash,email_verified) VALUES($1,$2,$3,false) RETURNING id',[name,email,passwordHash])).rows[0].id;
  }
  async renameInvitedUser(userId:string,name:string){await this.client.query('UPDATE users SET name=$2 WHERE id=$1 AND NOT is_root',[userId,name]);}
  async grantRoles(userId:string,roles:string[]){await this.client.query('INSERT INTO access_grants(user_id,role_id) SELECT $1,role FROM unnest($2::text[]) AS role ON CONFLICT DO NOTHING',[userId,roles]);}
  async lockRecoveryAccount(userId:string){return (await this.client.query<RecoveryAccount>('SELECT id,email,disabled,is_root,email_verified FROM users WHERE id=$1 FOR UPDATE',[userId])).rows[0]||null;}
  async lockEmailAccount(userId:string){return (await this.client.query<EmailAccount>('SELECT email,password_hash,disabled FROM users WHERE id=$1 FOR UPDATE',[userId])).rows[0]||null;}
  async lockAdministrativeEmailAccount(userId:string){return (await this.client.query<AdministrativeEmailAccount>('SELECT email,is_root,disabled FROM users WHERE id=$1 FOR UPDATE',[userId])).rows[0]||null;}
  async emailConflict(email:string,userId:string){return Boolean((await this.client.query('SELECT id FROM users WHERE lower(email)=lower($1) AND id<>$2 LIMIT 1',[email,userId])).rows.length);}
  async replacePasswordToken(userId:string,tokenHash:string,purpose:PasswordTokenPurpose){
    // The caller locks the account first. A separate statement after acquiring
    // the row lock sees tokens committed by the previous owner of that lock.
    await this.client.query('UPDATE account_auth_tokens SET consumed_at=now() WHERE user_id=$1 AND purpose=$2 AND consumed_at IS NULL',[userId,purpose]);
    await this.client.query("INSERT INTO account_auth_tokens(user_id,token_hash,purpose,expires_at) VALUES($1,$2,$3,now()+interval '30 minutes')",[userId,tokenHash,purpose]);
  }
  async replaceEmailToken(userId:string,tokenHash:string,email:string){
    await this.client.query("UPDATE account_auth_tokens SET consumed_at=now() WHERE user_id=$1 AND purpose='change-email' AND consumed_at IS NULL",[userId]);
    await this.client.query("INSERT INTO account_auth_tokens(user_id,token_hash,purpose,target_email,expires_at) VALUES($1,$2,'change-email',$3,now()+interval '30 minutes')",[userId,tokenHash,email]);
  }
  async passwordToken(tokenHash:string){
    // Lock the account before its token, matching issuance and email change.
    const query=`SELECT t.id,t.user_id,t.purpose FROM account_auth_tokens t JOIN users u ON u.id=t.user_id
      WHERE t.token_hash=$1 AND t.purpose IN ('invite','verify','recover') AND t.consumed_at IS NULL AND t.expires_at>now() AND NOT u.disabled
      AND (NOT u.is_root OR (t.purpose='recover' AND u.email_verified))`;
    const owner=(await this.client.query<PasswordToken>(`${query} FOR UPDATE OF u`,[tokenHash])).rows[0];
    if(!owner)return null;
    return (await this.client.query<PasswordToken>(`${query} AND t.user_id=$2 FOR UPDATE OF t`,[tokenHash,owner.user_id])).rows[0]||null;
  }
  async emailToken(tokenHash:string){
    const query="SELECT t.id,t.user_id,t.target_email FROM account_auth_tokens t JOIN users u ON u.id=t.user_id WHERE t.token_hash=$1 AND t.purpose='change-email' AND t.consumed_at IS NULL AND t.expires_at>now() AND NOT u.disabled";
    const owner=(await this.client.query<EmailToken>(`${query} FOR UPDATE OF u`,[tokenHash])).rows[0];
    if(!owner)return null;
    return (await this.client.query<EmailToken>(`${query} AND t.user_id=$2 FOR UPDATE OF t`,[tokenHash,owner.user_id])).rows[0]||null;
  }
  async setPassword(userId:string,passwordHash:string,purpose:PasswordTokenPurpose){
    if(purpose==='recover')await this.client.query('UPDATE users SET password_hash=$2,session_version=session_version+1 WHERE id=$1',[userId,passwordHash]);
    else await this.client.query('UPDATE users SET password_hash=$2,email_verified=true,session_version=session_version+1 WHERE id=$1 AND NOT is_root',[userId,passwordHash]);
  }
  async setEmail(userId:string,email:string){await this.client.query('UPDATE users SET email=$2,email_verified=true,session_version=session_version+1 WHERE id=$1',[userId,email]);}
  async consumeToken(id:string){await this.client.query('UPDATE account_auth_tokens SET consumed_at=now() WHERE id=$1',[id]);}
  async consumeAll(userId:string){await this.client.query('UPDATE account_auth_tokens SET consumed_at=now() WHERE user_id=$1 AND consumed_at IS NULL',[userId]);}
  async audit(actorId:string,action:string,target?:string){
    if(target!==undefined)await this.client.query('INSERT INTO access_audit(actor_id,action,target) VALUES($1,$2,$3)',[actorId,action,target]);
    else await this.client.query('INSERT INTO access_audit(actor_id,action) VALUES($1,$2)',[actorId,action]);
  }
}
export class PostgresAccountAuthStore implements AccountAuthStore {
  constructor(private readonly db:Db){}
  async transaction<T>(operation:(tx:AccountAuthTransaction)=>Promise<T>):Promise<T>{
    const client=await this.db.pool.connect();
    try{await client.query('BEGIN');const result=await operation(new PostgresAccountAuthTransaction(client));await client.query('COMMIT');return result;}
    catch(error){await client.query('ROLLBACK');throw error;}finally{client.release();}
  }
  async rateLimit(emailHash:string){
    const [row]=await this.db.query<{requests:number}>(`INSERT INTO account_auth_limits(email_hash,window_started_at,requests) VALUES($1,now(),1)
      ON CONFLICT(email_hash) DO UPDATE SET window_started_at=CASE WHEN account_auth_limits.window_started_at < now()-interval '1 hour' THEN now() ELSE account_auth_limits.window_started_at END,
      requests=CASE WHEN account_auth_limits.window_started_at < now()-interval '1 hour' THEN 1 ELSE account_auth_limits.requests+1 END RETURNING requests`,[emailHash]);
    return Number(row?.requests||0);
  }
  inviteAccount(email:string){return this.db.one<InviteAccount>('SELECT id,email_verified,is_root FROM users WHERE email=$1',[email]);}
  recoveryAccount(email:string){return this.db.one<RecoveryAccount>('SELECT id,email,disabled,is_root,email_verified FROM users WHERE email=$1',[email]);}
  async invalidateToken(tokenHash:string,purpose?:'change-email'){
    if(purpose==='change-email')await this.db.query("UPDATE account_auth_tokens SET consumed_at=now() WHERE token_hash=$1 AND purpose='change-email'",[tokenHash]);
    else await this.db.query('UPDATE account_auth_tokens SET consumed_at=now() WHERE token_hash=$1',[tokenHash]);
  }
  async auditInvitation(actorId:string,userId:string){await this.db.query("INSERT INTO access_audit(actor_id,action,target) VALUES($1,'user.invited',$2)",[actorId,userId]);}
  isEmailConflict(error:unknown){return Boolean(error&&typeof error==='object'&&'code' in error&&error.code==='23505');}
}
