import type { PoolClient } from 'pg';
import type { DatabasePort } from '../database-port';
import type { MigrationRow, AuditRow, Classification } from '../domain/card-migration';
import type { MigrationStore, MigrationTransaction } from '../ports/card-migration';
const rowsSql = `SELECT c.id,c.title,c.description,c.card_revision AS revision,cpl.card_type_id,b.id AS board_id,b.title AS board_title,COALESCE(b.description,'') AS board_description,pe.id AS environment_id,pe.name AS environment_name,b.is_inbox,b.is_collection
    FROM cards c JOIN lists l ON l.id=c.list_id JOIN boards b ON b.id=l.board_id LEFT JOIN project_environments pe ON pe.id=b.project_environment_id LEFT JOIN card_plugin_layouts cpl ON cpl.card_id=c.id
    WHERE c.kind IN ('normal','template') AND NOT EXISTS(SELECT 1 FROM vault_items v WHERE v.card_id=c.id) AND ($1::uuid IS NULL OR b.id=$1) ORDER BY b.title,c.position,c.created_at,c.id`;
const eventsSql =
  'SELECT DISTINCT ON (card_id) id,card_id,card_revision,board_id,context_hash,current_type_id,event,status,suggested_type_id,reason FROM card_type_audit_events WHERE card_id=ANY($1::uuid[]) ORDER BY card_id,id DESC';
export class MigrationRepository implements MigrationStore {
  constructor(private db: DatabasePort) {}
  async board(id: string) {
    return Boolean(await this.db.one('SELECT id FROM boards WHERE id=$1', [id]));
  }
  rows(board: string | null) {
    return this.db.query<MigrationRow>(rowsSql, [board]);
  }
  events(ids: string[]) {
    return this.db.query<AuditRow>(eventsSql, [ids]);
  }
  async actorEmail(id: string) {
    return (await this.db.one<{ email: string }>('SELECT email FROM users WHERE id=$1', [id]))?.email;
  }
  async transaction<T>(op: (tx: MigrationTransaction) => Promise<T>) {
    const client = await this.db.pool.connect();
    try {
      await client.query('BEGIN');
      await client.query('SET TRANSACTION ISOLATION LEVEL SERIALIZABLE');
      const result = await op(new LockedInventory(client));
      await client.query('COMMIT');
      return result;
    } catch (error) {
      await client.query('ROLLBACK').catch(() => undefined);
      throw error;
    } finally {
      client.release();
    }
  }
}
class LockedInventory implements MigrationTransaction {
  constructor(private client: PoolClient) {}
  async board(id: string) {
    return Boolean((await this.client.query('SELECT id FROM boards WHERE id=$1 FOR UPDATE', [id])).rows.length);
  }
  async rows(board: string | null) {
    return (await this.client.query<MigrationRow>(rowsSql + ' FOR UPDATE OF c', [board])).rows;
  }
  async events(ids: string[]) {
    return (await this.client.query<AuditRow>(eventsSql, [ids])).rows;
  }
  async audited(row: MigrationRow, hash: string, entry: Classification, actor: string) {
    await this.client.query(
      "INSERT INTO card_type_audit_events(card_id,card_revision,board_id,context_hash,current_type_id,status,suggested_type_id,reason,event,actor_id) VALUES($1,$2,$3,$4,$5,$6,$7,$8,'audited',$9)",
      [
        row.id,
        row.revision,
        row.board_id,
        hash,
        row.card_type_id,
        entry.status,
        entry.suggestedTypeId,
        entry.reason,
        actor,
      ],
    );
  }
  async classify(id: string, typeId: string, manual: boolean) {
    const sql = manual
      ? 'INSERT INTO card_plugin_layouts(card_id,card_type_id) VALUES($1,$2) ON CONFLICT(card_id) DO UPDATE SET card_type_id=EXCLUDED.card_type_id,updated_at=now()'
      : 'INSERT INTO card_plugin_layouts(card_id,card_type_id) VALUES($1,$2) ON CONFLICT(card_id) DO UPDATE SET card_type_id=EXCLUDED.card_type_id WHERE card_plugin_layouts.card_type_id IS NULL';
    await this.client.query(sql, [id, typeId]);
  }
  async resolve(row: MigrationRow, hash: string, typeId: string, actor: string) {
    const id = row.id;
    await this.client.query(
      "INSERT INTO card_type_audit_events(card_id,card_revision,board_id,context_hash,current_type_id,status,suggested_type_id,reason,event,actor_id) VALUES($1,$2,$3,$4,$5,'resolved',$6,'Classificação manual aplicada','resolved',$7)",
      [id, row.revision, row.board_id, hash, typeId, typeId, actor],
    );
  }
}
