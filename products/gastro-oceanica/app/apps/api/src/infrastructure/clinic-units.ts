import type { PoolClient } from 'pg';
import type { Db } from '../db';
import type { Unit } from '../domain/clinic-units';
import type { UnitStore, UnitTransaction } from '../ports/clinic-units';
class Session implements UnitTransaction {
  constructor(private client: PoolClient) {}
  async unit(unitId: string) {
    return (
      await this.client.query<Unit>(
        'SELECT id,name,owner_id,is_matrix,is_enabled,archived_at,created_at,0::int AS board_count FROM workspaces WHERE id=$1 FOR UPDATE',
        [unitId],
      )
    ).rows[0];
  }
  async matrix() {
    return (
      await this.client.query<Unit>(
        'SELECT id,name,owner_id,is_matrix,is_enabled,archived_at,created_at,0::int AS board_count FROM workspaces WHERE is_matrix FOR UPDATE',
      )
    ).rows[0];
  }
  async target(targetId: string) {
    return (
      await this.client.query<{ id: string; is_root: boolean; disabled: boolean }>(
        'SELECT id,is_root,disabled FROM users WHERE id=$1 FOR UPDATE',
        [targetId],
      )
    ).rows[0];
  }
  async roles(roleIds: string[]) {
    return (
      await this.client.query<{ id: string }>('SELECT id FROM access_roles WHERE id=ANY($1::text[]) FOR KEY SHARE', [
        roleIds,
      ])
    ).rows;
  }
  async assign(unitId: string, targetId: string, roles: string[]) {
    await this.client.query(
      'INSERT INTO workspace_members(workspace_id,user_id,can_manage) VALUES($1,$2,false) ON CONFLICT(workspace_id,user_id) DO NOTHING',
      [unitId, targetId],
    );
    await this.client.query('UPDATE users SET session_version=session_version+1 WHERE id=$1', [targetId]);
    await this.client.query("DELETE FROM access_grants WHERE user_id=$1 AND scope_type='workspace' AND scope_id=$2", [
      targetId,
      unitId,
    ]);
    await this.client.query(
      "INSERT INTO access_grants(user_id,role_id,scope_type,scope_id) SELECT $1,role,'workspace',$2 FROM unnest($3::text[]) AS requested(role)",
      [targetId, unitId, roles],
    );
  }
  async remove(unitId: string, targetId: string) {
    await this.client.query('UPDATE users SET session_version=session_version+1 WHERE id=$1', [targetId]);
    await this.client.query('DELETE FROM workspace_members WHERE workspace_id=$1 AND user_id=$2', [unitId, targetId]);
    await this.client.query("DELETE FROM access_grants WHERE user_id=$1 AND scope_type='workspace' AND scope_id=$2", [
      targetId,
      unitId,
    ]);
  }
  async create(actor: string, name: string) {
    const row = (
      await this.client.query<Unit>(
        `INSERT INTO workspaces(owner_id,name,is_matrix,is_enabled)
        VALUES($1,$2,false,true) RETURNING id,name,owner_id,is_matrix,is_enabled,archived_at,created_at,0::int AS board_count`,
        [actor, name],
      )
    ).rows[0];
    await this.client.query(
      'INSERT INTO workspace_members(user_id,workspace_id,can_manage) VALUES($1,$2,true) ON CONFLICT DO NOTHING',
      [actor, row.id],
    );
    return row;
  }
  async update(unitId: string, name: string | null, requestedEnabled?: boolean) {
    const row = (
      await this.client.query<Unit>(
        `UPDATE workspaces SET name=COALESCE($2,name),is_enabled=COALESCE($3,is_enabled),
        archived_at=CASE WHEN $3::boolean THEN NULL ELSE archived_at END
        WHERE id=$1 RETURNING id,name,owner_id,is_matrix,is_enabled,archived_at,created_at,0::int AS board_count`,
        [unitId, name, requestedEnabled ?? null],
      )
    ).rows[0];
    return row;
  }
  async activeCount() {
    return (
      await this.client.query<{ count: number }>(
        'SELECT count(*)::int AS count FROM workspaces WHERE is_enabled AND archived_at IS NULL',
      )
    ).rows[0].count;
  }
  async grants(id: string) {
    return (
      await this.client.query<{ count: number }>(
        "SELECT count(*)::int AS count FROM access_grants WHERE scope_type='workspace' AND scope_id=$1",
        [id],
      )
    ).rows[0].count;
  }
  async hasLinks(id: string) {
    // PostgreSQL quotes identifiers from the active schema. The workspace UUID stays bound.
    const { rows } = await this.client.query<{ relation: string }>(`
      SELECT DISTINCT format('%I.%I',table_schema,table_name) AS relation
      FROM information_schema.columns
      WHERE table_schema=current_schema() AND column_name='workspace_id'
        AND table_name NOT IN ('workspaces','boards') ORDER BY relation`);
    if (!rows.length) return false;
    const checks = rows.map(({ relation }) => `EXISTS(SELECT 1 FROM ${relation} WHERE workspace_id=$1)`);
    const linked = await this.client.query<{ found: boolean }>(`SELECT ${checks.join(' OR ')} AS found`, [id]);
    return linked.rows[0].found;
  }
  async replace(actor: string, previousId: string, targetId: string) {
    const moved = await this.client.query('UPDATE boards SET workspace_id=$2 WHERE workspace_id=$1', [
      previousId,
      targetId,
    ]);
    await this.client.query('UPDATE workspaces SET is_matrix=false,is_enabled=false WHERE id=$1', [previousId]);
    await this.client.query('UPDATE workspaces SET is_matrix=true WHERE id=$1', [targetId]);
    await this.client.query(
      'INSERT INTO access_audit(actor_id,action,target,scope_type,scope_id) VALUES($1,$2,$3,$4,$5)',
      [actor, 'gastro.unit.matrix.replaced', `${previousId}:${targetId}`, 'workspace', targetId],
    );
    return moved.rowCount ?? 0;
  }
}
export class ClinicUnitRepository implements UnitStore {
  constructor(private db: Db) {}
  async transaction<T>(lockUnits: boolean, work: (tx: UnitTransaction) => Promise<T>) {
    const client = await this.db.pool.connect();
    try {
      await client.query('BEGIN');
      if (lockUnits) await client.query("SELECT pg_advisory_xact_lock(hashtextextended('gastro-units',0))");

      const result = await work(new Session(client));
      await client.query('COMMIT');
      return result;
    } catch (error) {
      await client.query('ROLLBACK');
      throw error;
    } finally {
      client.release();
    }
  }
  visible(actor: string, root: boolean) {
    return Promise.all([
      this.db.one<{ active_unit_count: number }>(
        'SELECT count(*)::int AS active_unit_count FROM workspaces WHERE is_enabled AND archived_at IS NULL',
      ),
      this.db.query<Unit>(
        `SELECT w.id,w.name,w.owner_id,w.is_matrix,w.is_enabled,w.archived_at,w.created_at,
        (SELECT count(*)::int FROM boards WHERE workspace_id=w.id) AS board_count
        FROM workspaces w WHERE w.is_enabled AND w.archived_at IS NULL
        AND ($2::boolean OR w.owner_id=$1 OR EXISTS(SELECT 1 FROM workspace_members m WHERE m.user_id=$1 AND m.workspace_id=w.id))
        ORDER BY w.is_matrix DESC,w.created_at,w.id`,
        [actor, root],
      ),
    ]);
  }
  list() {
    return this.db.query<Unit>(`SELECT w.id,w.name,w.owner_id,w.is_matrix,w.is_enabled,w.archived_at,w.created_at,
      (SELECT count(*)::int FROM boards WHERE workspace_id=w.id) AS board_count,
      (SELECT count(*)::int FROM extension_records r WHERE r.workspace_id=w.id AND r.plugin_id='gastro-clinic' AND r.kind='patient') AS patient_count,
      (SELECT count(*)::int FROM extension_records r WHERE r.workspace_id=w.id AND r.plugin_id='gastro-clinic' AND r.kind='professional' AND r.state='active') AS professional_count
      FROM workspaces w ORDER BY w.is_matrix DESC,w.created_at,w.id`);
  }

  owner(unitId: string) {
    return this.db.one<{ id: string; owner_id: string }>('SELECT id,owner_id FROM workspaces WHERE id=$1', [unitId]);
  }
  members(unitId: string, owner: string) {
    return this.db.query(
      `SELECT u.id AS user_id,u.name,u.email,
      COALESCE(array_agg(DISTINCT g.role_id ORDER BY g.role_id) FILTER (WHERE g.role_id IS NOT NULL),'{}'::text[]) AS role_ids
      FROM users u LEFT JOIN workspace_members m ON m.user_id=u.id AND m.workspace_id=$1
      LEFT JOIN access_grants g ON g.user_id=u.id AND g.scope_type='workspace' AND g.scope_id=$1::uuid::text
      WHERE (m.user_id IS NOT NULL OR u.id=$2) AND NOT u.disabled
      GROUP BY u.id ORDER BY u.name`,
      [unitId, owner],
    );
  }
  available() {
    return this.db.query('SELECT id,name,email FROM users WHERE NOT disabled AND NOT is_root ORDER BY name');
  }
  active() {
    return this.db.query<{ id: string }>(
      'SELECT id FROM workspaces WHERE is_enabled AND archived_at IS NULL ORDER BY is_matrix DESC,created_at,id LIMIT 2',
    );
  }
  authorized(unitId: string, actor: string) {
    return this.db.one(
      'SELECT id FROM workspaces WHERE id=$1 AND (owner_id=$2 OR EXISTS(SELECT 1 FROM workspace_members WHERE workspace_id=$1 AND user_id=$2))',
      [unitId, actor],
    );
  }
}
