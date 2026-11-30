import {seedCollections} from './plugins/collections/collections.seed';
import 'dotenv/config';
import { Pool } from 'pg';
import { ensureBootstrapRoot } from './access/bootstrap-root';
import { resolveRumoBrandingSeed } from './branding-defaults';

export async function seedDatabase(pool: Pool) {
  const brand = resolveRumoBrandingSeed(process.env);
  await pool.query(`INSERT INTO instance_branding(id,app_name,icon_kind,custom_icon_data,login_tagline,login_description,login_benefits) VALUES(true,$1,$2,$3,$4,$5,$6::jsonb) ON CONFLICT(id) DO UPDATE SET app_name=EXCLUDED.app_name,icon_kind=EXCLUDED.icon_kind,custom_icon_data=EXCLUDED.custom_icon_data,login_tagline=EXCLUDED.login_tagline,login_description=EXCLUDED.login_description,login_benefits=EXCLUDED.login_benefits WHERE NOT instance_branding.login_content_customized`,[brand.app_name,brand.icon_kind,brand.custom_icon_data,brand.login_tagline,brand.login_description,JSON.stringify(brand.login_benefits)]);
  const user = await ensureBootstrapRoot(pool);
  await pool.query(
    `INSERT INTO workspaces(owner_id,name)
     SELECT $1,'Meu espaço de trabalho'
     WHERE NOT EXISTS (SELECT 1 FROM workspaces WHERE owner_id=$1)`,
    [user.id],
  );
  if (process.env.ORBIT_SEED_DEFAULT_BOARDS === 'false') return;
  await pool.query(
    `UPDATE boards SET workspace_id=(SELECT id FROM workspaces WHERE owner_id=$1 ORDER BY created_at LIMIT 1)
     WHERE owner_id=$1 AND workspace_id IS NULL`,
    [user.id],
  );
  await pool.query(
    `INSERT INTO boards(title,background,owner_id,workspace_id,is_inbox)
     SELECT 'Inbox','blue',$1,w.id,true FROM workspaces w WHERE w.owner_id=$1
     ORDER BY w.created_at LIMIT 1
     ON CONFLICT (owner_id) WHERE is_inbox DO NOTHING`,
    [user.id],
  );
  await pool.query(
    `INSERT INTO board_members(board_id,user_id,role)
     SELECT b.id,$1,'owner' FROM boards b WHERE b.owner_id=$1 AND b.is_inbox
     ON CONFLICT(board_id,user_id) DO NOTHING`,
    [user.id],
  );
  await pool.query(
    `INSERT INTO lists(board_id,title,position)
     SELECT b.id,'Inbox',0 FROM boards b WHERE b.owner_id=$1 AND b.is_inbox
     AND NOT EXISTS (SELECT 1 FROM lists l WHERE l.board_id=b.id)`,
    [user.id],
  );
  await seedCollections(pool,user.id);
}

async function main() {
  const pool = new Pool({ connectionString: process.env.DATABASE_URL });
  try {
    await seedDatabase(pool);
    console.log('Database seed is ready.');
  } finally { await pool.end(); }
}

if (require.main === module) main().catch(error => { console.error(error); process.exit(1); });
