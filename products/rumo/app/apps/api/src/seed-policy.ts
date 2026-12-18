import type {Pool} from 'pg';
import type {InstanceBranding} from './branding-seed';

export interface DatabaseSeedPolicy {
  branding?: {resolve:(env:NodeJS.ProcessEnv)=>InstanceBranding;update:'login'|'identity'};
  ensureGroup:(pool:Pool,userId:string)=>Promise<void>;
  associateBoards:(pool:Pool,userId:string)=>Promise<void>;
  ensureInbox:(pool:Pool,userId:string)=>Promise<void>;
}

export const defaultDatabaseSeedPolicy:DatabaseSeedPolicy={
  async ensureGroup(pool,userId){
    await pool.query(`INSERT INTO workspaces(owner_id,name)
     SELECT $1,'Meu espaço de trabalho'
     WHERE NOT EXISTS (SELECT 1 FROM workspaces WHERE owner_id=$1)`,[userId]);
  },
  async associateBoards(pool,userId){
    await pool.query(`UPDATE boards SET workspace_id=(SELECT id FROM workspaces WHERE owner_id=$1 ORDER BY created_at LIMIT 1)
     WHERE owner_id=$1 AND workspace_id IS NULL`,[userId]);
  },
  async ensureInbox(pool,userId){
    await pool.query(`INSERT INTO boards(title,background,owner_id,workspace_id,is_inbox)
     SELECT 'Inbox','blue',$1,w.id,true FROM workspaces w WHERE w.owner_id=$1
     ORDER BY w.created_at LIMIT 1
     ON CONFLICT (owner_id) WHERE is_inbox DO NOTHING`,[userId]);
  },
};
