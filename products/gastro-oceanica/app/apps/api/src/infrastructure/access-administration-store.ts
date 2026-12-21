import type {PoolClient} from 'pg';
import type {DatabasePort} from '../database-port';
import type {AccessException} from '../domain/access-administration-policy';
import type {AccessAdministrationStore,AccessGroupTransaction} from '../ports/access-administration';

export class PostgresAccessAdministrationStore implements AccessAdministrationStore {
  constructor(private db:Pick<DatabasePort,'query'|'pool'>){}
  private async transaction<T>(operation:(client:PoolClient)=>Promise<T>){
    const client=await this.db.pool.connect();
    try{await client.query('BEGIN');const result=await operation(client);await client.query('COMMIT');return result;}
    catch(error){await client.query('ROLLBACK');throw error}finally{client.release()}
  }
  groups(){return this.db.query(`SELECT g.*,COALESCE(array_agg(m.user_id) FILTER(WHERE m.user_id IS NOT NULL),'{}') AS members FROM access_groups g LEFT JOIN access_group_members m ON m.group_id=g.id GROUP BY g.id ORDER BY g.name`)}
  groupTransaction<T>(operation:(tx:AccessGroupTransaction)=>Promise<T>){
    return this.transaction(client=>operation({
      write:async (name,permissions,key)=>key?(await client.query<{id:string}>('UPDATE access_groups SET name=$2,permissions=$3 WHERE id=$1 RETURNING id',[key,name,permissions])).rows[0]:(await client.query<{id:string}>('INSERT INTO access_groups(name,permissions) VALUES($1,$2) RETURNING id',[name,permissions])).rows[0],
      replaceMembers:async (groupId,members)=>{
        await client.query('DELETE FROM access_group_members WHERE group_id=$1',[groupId]);
        for(const member of new Set(members))await client.query('INSERT INTO access_group_members(group_id,user_id) VALUES($1,$2)',[groupId,member]);
      },
    }));
  }
  async deleteGroup(id:string){await this.db.query('DELETE FROM access_groups WHERE id=$1',[id])}
  invalidateNonRootSessions(){return this.db.query<{id:string}>('UPDATE users SET session_version=session_version+1 WHERE NOT is_root RETURNING id')}
  async writeSettings(ids:string[],enabled:boolean){
    await this.transaction(async client=>{
      for(const permission of ids)await client.query('INSERT INTO access_permission_settings(permission_id,enabled) VALUES($1,$2) ON CONFLICT(permission_id) DO UPDATE SET enabled=$2',[permission,enabled]);
    });
  }
  exceptions(user:string){return this.db.query('SELECT permission_id,effect FROM access_user_exceptions WHERE user_id=$1',[user])}
  async replaceExceptions(user:string,values:AccessException[]){
    await this.transaction(async client=>{
      // Follow editorial lock order and keep session invalidation atomic with the exceptions.
      await client.query('UPDATE users SET session_version=session_version+1 WHERE id=$1',[user]);
      await client.query('DELETE FROM access_user_exceptions WHERE user_id=$1',[user]);
      for(const row of values)await client.query('INSERT INTO access_user_exceptions(user_id,permission_id,effect) VALUES($1,$2,$3)',[user,row.permission_id,row.effect]);
    });
  }
}
