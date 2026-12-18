import {resolveGastroBrandingSeed} from './branding-defaults';
import {defaultDatabaseSeedPolicy,type DatabaseSeedPolicy} from './seed-policy';
export const databaseSeedPolicy:DatabaseSeedPolicy={
  ...defaultDatabaseSeedPolicy,
  branding:{resolve:resolveGastroBrandingSeed,update:'identity'},
  async ensureGroup(pool,userId){
    await pool.query(`INSERT INTO workspaces(owner_id,name,is_matrix,is_enabled)
     SELECT $1,'Matriz',true,true
     WHERE NOT EXISTS (SELECT 1 FROM workspaces)`,[userId]);
  },
  async associateBoards(pool,userId){
    await pool.query(`UPDATE boards SET workspace_id=COALESCE(
       (SELECT id FROM workspaces WHERE owner_id=$1 AND is_enabled AND archived_at IS NULL ORDER BY created_at LIMIT 1),
       (SELECT id FROM workspaces WHERE is_matrix AND is_enabled AND archived_at IS NULL LIMIT 1))
     WHERE owner_id=$1 AND workspace_id IS NULL`,[userId]);
  },
  async ensureInbox(pool,userId){
    await pool.query(`INSERT INTO boards(title,background,owner_id,workspace_id,is_inbox)
     SELECT 'Inbox','blue',$1,w.id,true FROM workspaces w WHERE w.id=COALESCE(
       (SELECT id FROM workspaces WHERE owner_id=$1 AND is_enabled AND archived_at IS NULL ORDER BY created_at LIMIT 1),
       (SELECT id FROM workspaces WHERE is_matrix AND is_enabled AND archived_at IS NULL LIMIT 1))
     ON CONFLICT (owner_id) WHERE is_inbox DO NOTHING`,[userId]);
  },
};
