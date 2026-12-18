import {defaultDatabaseSeedPolicy,type DatabaseSeedPolicy} from './seed-policy';
export const databaseSeedPolicy:DatabaseSeedPolicy={
  ...defaultDatabaseSeedPolicy,
  async ensureInbox(pool,userId){
    await pool.query(`INSERT INTO boards(title,background,owner_id,workspace_id,is_inbox,project_environment_id)
     SELECT 'Inbox','blue',$1,w.id,true,'orbit' FROM workspaces w WHERE w.owner_id=$1
     ORDER BY w.created_at LIMIT 1
     ON CONFLICT (owner_id) WHERE is_inbox DO NOTHING`,[userId]);
  },
};
