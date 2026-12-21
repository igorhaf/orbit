import type {Db} from '../db';
import type {WorkspaceBoardLocation,WorkspaceGroupStore,WorkspaceResourceOption,WorkspaceResourceRow,WorkspaceResourceType,WorkspaceRow} from '../ports/workspace-groups';

// Physical storage mapping belongs to the host. The application uses resource types.
const resources:Record<WorkspaceResourceType,{table:string;title:string}>={
  vault:{table:'vault_items',title:'title'},
  notebooks:{table:'notebooks',title:'title'},
  projects:{table:'ai_projects',title:'name'},
};

export class PostgresWorkspaceGroupStore implements WorkspaceGroupStore {
  constructor(private readonly db:Db){}

  list(user:string,root:boolean){
    return this.db.query(`SELECT w.id,w.name,w.owner_id,w.archived_at,w.created_at,(SELECT count(*)::int FROM boards WHERE workspace_id=w.id) AS board_count FROM workspaces w WHERE $2 OR w.owner_id=$1 OR EXISTS(SELECT 1 FROM workspace_members m WHERE m.user_id=$1 AND m.workspace_id=w.id) ORDER BY w.created_at`,[user,root]);
  }
  read(workspace:string){return this.db.one<WorkspaceRow>('SELECT * FROM workspaces WHERE id=$1',[workspace]);}
  members(workspace:string){
    return this.db.query(`SELECT u.id,u.name,u.email,u.is_root,CASE WHEN m.can_manage THEN 'workspace_admin' ELSE 'reader' END AS role_id,CASE WHEN m.can_manage THEN 'Administrador do grupo' ELSE 'Membro' END AS role_name FROM workspace_members m JOIN users u ON u.id=m.user_id WHERE m.workspace_id=$1 ORDER BY u.name`,[workspace]);
  }
  boards(workspace:string){return this.db.query('SELECT id,title,closed_at FROM boards WHERE workspace_id=$1 ORDER BY created_at',[workspace]);}
  async hasMember(workspace:string,user:string){return Boolean(await this.db.one('SELECT user_id FROM workspace_members WHERE workspace_id=$1 AND user_id=$2',[workspace,user]));}
  async hasManager(workspace:string,user:string){return Boolean(await this.db.one('SELECT user_id FROM workspace_members WHERE workspace_id=$1 AND user_id=$2 AND can_manage',[workspace,user]));}
  async activeScope(workspace:string){return Boolean(await this.db.one('SELECT w.id FROM workspaces w WHERE w.id=$1 AND w.archived_at IS NULL AND NOT EXISTS(SELECT 1 FROM plugin_settings WHERE plugin_id=$2 AND NOT enabled)',[workspace,'workspaces']));}
  async visibleResources(user:string,type:string){
    return (await this.db.query<{resource_id:string}>(`SELECT r.resource_id FROM workspace_resources r JOIN workspaces w ON w.id=r.workspace_id JOIN workspace_members m ON m.workspace_id=w.id AND m.user_id=$1 WHERE r.resource_type=$2 AND w.archived_at IS NULL AND NOT EXISTS(SELECT 1 FROM plugin_settings WHERE plugin_id='workspaces' AND NOT enabled)`,[user,type])).map(row=>row.resource_id);
  }
  async resourceAccess(user:string,type:string,key:string,write:boolean){
    return Boolean(await this.db.one(`SELECT r.resource_id FROM workspace_resources r JOIN workspaces w ON w.id=r.workspace_id JOIN workspace_members m ON m.workspace_id=w.id AND m.user_id=$1 WHERE r.resource_type=$2 AND r.resource_id=$3 AND (NOT $4::boolean OR r.can_edit) AND w.archived_at IS NULL AND NOT EXISTS(SELECT 1 FROM plugin_settings WHERE plugin_id='workspaces' AND NOT enabled)`,[user,type,key,write]));
  }
  resourceOptions(user:string,type:WorkspaceResourceType,root:boolean){
    const {table,title}=resources[type];
    return this.db.query<WorkspaceResourceOption>(`SELECT id,${title} AS title FROM ${table} WHERE owner_id=$1 OR $2`,[user,root]);
  }
  sharedResources(workspace:string){return this.db.query<WorkspaceResourceRow>('SELECT * FROM workspace_resources WHERE workspace_id=$1',[workspace]);}
  resourceTitle(type:WorkspaceResourceType,key:string){
    const {table,title}=resources[type];
    return this.db.one<{title:string}>(`SELECT ${title} AS title FROM ${table} WHERE id=$1`,[key]);
  }
  resourceOwner(type:WorkspaceResourceType,key:string){
    return this.db.one<{owner_id:string}>(`SELECT owner_id FROM ${resources[type].table} WHERE id=$1`,[key]);
  }
  async shareResource(workspace:string,type:WorkspaceResourceType,key:string,canEdit:boolean){
    await this.db.query('INSERT INTO workspace_resources(workspace_id,resource_type,resource_id,can_edit) VALUES($1,$2,$3,$4) ON CONFLICT(workspace_id,resource_type,resource_id) DO UPDATE SET can_edit=$4',[workspace,type,key,canEdit]);
  }
  async unshareResource(workspace:string,type:string,key:string){await this.db.query('DELETE FROM workspace_resources WHERE workspace_id=$1 AND resource_type=$2 AND resource_id=$3',[workspace,type,key]);}
  async create(user:string,name:string):Promise<WorkspaceRow>{
    const client=await this.db.pool.connect();
    try{
      await client.query('BEGIN');
      const row=(await client.query<WorkspaceRow>('INSERT INTO workspaces(owner_id,name) VALUES($1,$2) RETURNING *',[user,name])).rows[0];
      await client.query('INSERT INTO workspace_members(user_id,workspace_id,can_manage) VALUES($1,$2,true)',[user,row.id]);
      await client.query('COMMIT');
      return row;
    }catch(error){await client.query('ROLLBACK');throw error;}finally{client.release();}
  }
  update(workspace:string,name:string|null,archived:boolean|null){
    return this.db.one<WorkspaceRow>('UPDATE workspaces SET name=COALESCE($2,name),archived_at=CASE WHEN $3::boolean IS NULL THEN archived_at WHEN $3 THEN now() ELSE NULL END WHERE id=$1 RETURNING *',[workspace,name,archived]);
  }
  async nonRootMembers(workspace:string|null){
    return (await this.db.query<{user_id:string}>('SELECT m.user_id FROM workspace_members m JOIN users u ON u.id=m.user_id WHERE m.workspace_id=$1 AND NOT u.is_root',[workspace])).map(row=>row.user_id);
  }
  activeUsers(){return this.db.query('SELECT id,name,email,is_root FROM users WHERE NOT disabled ORDER BY name');}
  owner(workspace:string){return this.db.one<{owner_id:string}>('SELECT owner_id FROM workspaces WHERE id=$1',[workspace]);}
  async removeMember(workspace:string,target:string){await this.db.query('DELETE FROM workspace_members WHERE workspace_id=$1 AND user_id=$2',[workspace,target]);}
  async setMember(workspace:string,target:string,canManage:boolean){
    await this.db.query('INSERT INTO workspace_members(workspace_id,user_id,can_manage) VALUES($1,$2,$3) ON CONFLICT(workspace_id,user_id) DO UPDATE SET can_manage=$3',[workspace,target,canManage]);
  }
  boardLocation(board:string){return this.db.one<WorkspaceBoardLocation>('SELECT workspace_id,owner_id FROM boards WHERE id=$1',[board]);}
  async moveBoard(board:string,workspace:string,expected:WorkspaceBoardLocation){
    // Do not reuse authorization against a source that changed in the meantime.
    return Boolean(await this.db.one('UPDATE boards SET workspace_id=$2 WHERE id=$1 AND workspace_id IS NOT DISTINCT FROM $3::uuid AND owner_id IS NOT DISTINCT FROM $4::uuid RETURNING id',[board,workspace,expected.workspace_id,expected.owner_id]));
  }
}
