import type {PoolClient} from 'pg';
import type {DatabasePort} from '../database-port';
import type {AccessAccount,AccessBoardMembership,AccessGrant,AccessReject,AccessRole,AccessScope,AccessStore,AccessUpdate,StoredException,StoredPermission} from '../ports/access-engine';

export class PostgresAccessStore implements AccessStore {
  constructor(private readonly db:Pick<DatabasePort,'one'|'query'> & Partial<Pick<DatabasePort,'pool'>>,private readonly reject:AccessReject){}
  private async tx<T>(operation:(client:PoolClient)=>Promise<T>){
    if(!this.db.pool)throw new Error('Transação de acesso indisponível.');
    const client=await this.db.pool.connect();
    try{await client.query('BEGIN');const result=await operation(client);await client.query('COMMIT');return result;}
    catch(error){await client.query('ROLLBACK').catch(()=>undefined);throw error;}
    finally{client.release();}
  }
  role(id:string){return this.db.one<AccessRole>('SELECT id,name,permissions FROM access_roles WHERE id=$1',[id]);}
  roles(){return this.db.query<AccessRole>('SELECT * FROM access_roles ORDER BY name');}
  account(id:string){return this.db.one<AccessAccount>('SELECT id,name,email,is_root,disabled,session_version FROM users WHERE id=$1',[id]);}
  accountByEmail(email:string){return this.db.one<{id:string}>('SELECT id FROM users WHERE lower(email)=lower($1)',[email]);}
  target(id:string){return this.db.one<{id:string;is_root:boolean}>('SELECT id,is_root FROM users WHERE id=$1',[id]);}
  grants(user:string,type:string,scope:string,includeGlobal=false){
    const condition=includeGlobal?"((g.scope_type='global' AND g.scope_id='*') OR (g.scope_type=$2 AND g.scope_id=$3))":'g.scope_type=$2 AND g.scope_id=$3';
    return this.db.query<AccessGrant>(`SELECT g.role_id,r.name,r.permissions FROM access_grants g JOIN access_roles r ON r.id=g.role_id WHERE g.user_id=$1 AND ${condition}`,[user,type,scope]);
  }
  groups(user:string){return this.db.query<{permissions:string[]}>('SELECT g.permissions FROM access_groups g JOIN access_group_members m ON m.group_id=g.id WHERE m.user_id=$1',[user]);}
  exceptions(user:string){return this.db.query<StoredException>('SELECT permission_id,effect FROM access_user_exceptions WHERE user_id=$1',[user]);}
  settings(){return this.db.query<StoredPermission>('SELECT * FROM access_permission_settings');}
  disabled(permission?:string){return permission===undefined?this.db.query<{permission_id:string}>('SELECT permission_id FROM access_permission_settings WHERE NOT enabled'):this.db.query<{permission_id:string}>('SELECT permission_id FROM access_permission_settings WHERE permission_id=$1 AND NOT enabled',[permission]);}
  explicitDenied(user:string,permission?:string){
    return permission===undefined
      ?this.db.query<{permission_id:string}>("SELECT permission_id FROM access_user_exceptions WHERE user_id=$1 AND effect='deny' UNION SELECT permission_id FROM access_permission_settings WHERE NOT enabled",[user])
      :this.db.query<{permission_id:string}>("SELECT permission_id FROM access_user_exceptions WHERE user_id=$1 AND permission_id=$2 AND effect='deny'",[user,permission]);
  }
  async isAdmin(user:string){return Boolean(await this.db.one("SELECT user_id FROM access_grants WHERE user_id=$1 AND scope_type='global' AND role_id IN ('administrator','platform_admin')",[user]));}
  async initializeDefaults(read:string[],administration:string[]){
    await this.db.query("UPDATE access_roles SET permissions=$1,defaults_initialized=true WHERE id='user' AND NOT defaults_initialized",[read]);
    await this.db.query("UPDATE access_roles SET permissions=$1,defaults_initialized=true WHERE id IN ('administrator','platform_admin') AND NOT defaults_initialized",[administration]);
  }
  boardMembership(board:string,user:string){
    return this.db.one<AccessBoardMembership>("SELECT b.workspace_id,bm.role,b.is_inbox,b.owner_id,NOT EXISTS(SELECT 1 FROM plugin_settings WHERE plugin_id='workspaces' AND NOT enabled) AS workspaces_enabled FROM boards b LEFT JOIN board_members bm ON bm.board_id=b.id AND bm.user_id=$2 WHERE b.id=$1",[board,user]);
  }
  async audit(actor:string,action:string,target:string|null,scope:AccessScope|null){
    await this.db.query('INSERT INTO access_audit(actor_id,action,target,scope_type,scope_id) VALUES($1,$2,$3,$4,$5)',[actor,action,target,scope?.type??null,scope?.id??null]);
  }
  scopedAssignments(type:string,scope:string){return this.db.query(`SELECT u.id AS user_id,u.name,u.email,COALESCE(array_agg(g.role_id) FILTER(WHERE g.role_id IS NOT NULL),'{}') AS roles
   FROM users u LEFT JOIN access_grants g ON g.user_id=u.id AND g.scope_type=$1 AND g.scope_id=$2
   WHERE NOT u.disabled AND g.user_id IS NOT NULL GROUP BY u.id ORDER BY u.name`,[type,scope]);}
  private async lockTarget(client:PoolClient,user:string){
    const row=(await client.query<{is_root:boolean}>('SELECT is_root FROM users WHERE id=$1 FOR UPDATE',[user])).rows[0];
    if(!row)return this.reject('Usuário não encontrado.',404);
    if(row.is_root)return this.reject('A conta ROOT é protegida.');
  }
  private async grantRoles(client:PoolClient,user:string,roles:string[],type?:string,scope?:string){
    if(!roles.length)return;
    if(type===undefined)await client.query('INSERT INTO access_grants(user_id,role_id) SELECT $1,role FROM unnest($2::text[]) AS roles(role)',[user,roles]);
    else await client.query('INSERT INTO access_grants(user_id,role_id,scope_type,scope_id) SELECT $1,role,$3,$4 FROM unnest($2::text[]) AS roles(role)',[user,roles,type,scope]);
  }
  private async writeAudit(client:PoolClient,actor:string,action:string,target:string,scope?:AccessScope){
    if(scope)await client.query('INSERT INTO access_audit(actor_id,action,target,scope_type,scope_id) VALUES($1,$2,$3,$4,$5)',[actor,action,target,scope.type,scope.id]);
    else await client.query('INSERT INTO access_audit(actor_id,action,target) VALUES($1,$2,$3)',[actor,action,target]);
  }
  async assignScopedRoles(actor:string,user:string,type:string,scope:string,roles:string[]){
    await this.tx(async client=>{
      await this.lockTarget(client,user);
      await client.query('UPDATE users SET session_version=session_version+1 WHERE id=$1',[user]);
      await client.query('DELETE FROM access_grants WHERE user_id=$1 AND scope_type=$2 AND scope_id=$3',[user,type,scope]);
      await this.grantRoles(client,user,roles,type,scope);
      await this.writeAudit(client,actor,'role.scope.updated',`${type}:${scope}:${user}`,{type,id:scope});
    });
  }
  users(){return this.db.query(`SELECT u.id,u.name,u.email,u.is_root,u.disabled,u.created_at,COALESCE(array_agg(g.role_id) FILTER(WHERE g.role_id IS NOT NULL),'{}') AS roles FROM users u LEFT JOIN access_grants g ON g.user_id=u.id AND g.scope_type='global' GROUP BY u.id ORDER BY u.is_root DESC,u.name`);}
  createUser(actor:string,name:string,email:string,passwordHash:string,roles:string[]){
    return this.tx(async client=>{
      const user=(await client.query<{id:string}>('INSERT INTO users(name,email,password_hash) VALUES($1,$2,$3) RETURNING id',[name,email,passwordHash])).rows[0];
      await this.grantRoles(client,user.id,roles);
      await this.writeAudit(client,actor,'user.created',user.id);
      return user;
    });
  }
  async updateUser(actor:string,user:string,update:AccessUpdate){
    await this.tx(async client=>{
      await this.lockTarget(client,user);
      await client.query('UPDATE users SET name=COALESCE($2,name),disabled=COALESCE($3,disabled),password_hash=COALESCE($4,password_hash),session_version=session_version+1 WHERE id=$1',[user,update.name,update.disabled,update.passwordHash]);
      if(update.roles!==null){
        await client.query("DELETE FROM access_grants WHERE user_id=$1 AND scope_type='global'",[user]);
        await this.grantRoles(client,user,update.roles);
      }
      if(update.passwordHash)await client.query("INSERT INTO access_audit(actor_id,action,target) VALUES($1,'account.password.admin_changed',$2)",[actor,user]);
      if(update.name!==null||update.disabled!==null||update.roles!==null)await client.query("INSERT INTO access_audit(actor_id,action,target) VALUES($1,'account.access.admin_changed',$2)",[actor,user]);
      await this.writeAudit(client,actor,'user.updated',user);
    });
  }
  saveRole(actor:string,role:string,name:string,permissions:string[]){
    return this.tx(async client=>{
      // Acquire account locks first, as with scoped grants and editorial authorization.
      await client.query('SELECT id FROM users WHERE id IN (SELECT user_id FROM access_grants WHERE role_id=$1) AND NOT is_root ORDER BY id FOR UPDATE',[role]);
      await client.query('INSERT INTO access_roles(id,name,permissions) VALUES($1,$2,$3) ON CONFLICT(id) DO UPDATE SET name=$2,permissions=$3',[role,name,permissions]);
      const changed=(await client.query<{id:string}>('UPDATE users SET session_version=session_version+1 WHERE id IN (SELECT user_id FROM access_grants WHERE role_id=$1) AND NOT is_root RETURNING id',[role])).rows;
      await this.writeAudit(client,actor,'role.updated',role);
      return changed;
    });
  }
  isEmailConflict(error:unknown){return Boolean(error&&typeof error==='object'&&'code' in error&&error.code==='23505');}
}
