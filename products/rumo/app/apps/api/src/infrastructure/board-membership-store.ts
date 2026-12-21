import type { BoardMembershipStore, BoardMembershipTransaction } from '../ports/board-membership';

type Row = Record<string, unknown>;
type Client = {
  query(text: string, values?: unknown[]): Promise<{ rows: Row[] }>;
  release(): void;
};
export type BoardMembershipDatabase = { pool: { connect(): Promise<unknown> } };

class PostgresBoardMembershipTransaction implements BoardMembershipTransaction {
  constructor(private readonly client: Client) {}

  async lockBoard(boardId: string) {
    const board = (await this.client.query(
      `SELECT b.owner_id,b.closed_at,b.is_collection,b.is_inbox,
        EXISTS(SELECT 1 FROM record_card_links rc WHERE rc.board_id=b.id) AS record_scoped
       FROM boards b WHERE b.id=$1 FOR UPDATE`, [boardId],
    )).rows[0];
    if (!board) return undefined;
    return { ownerId: String(board.owner_id), closed: Boolean(board.closed_at), collection: Boolean(board.is_collection),
      inbox: Boolean(board.is_inbox), recordScoped: Boolean(board.record_scoped) };
  }

  async findActiveAccounts(email: string) {
    const { rows } = await this.client.query(
      'SELECT id,name,email FROM users WHERE lower(email)=$1 AND NOT disabled LIMIT 2 FOR SHARE', [email],
    );
    return rows.map(row => ({ id: String(row.id), name: String(row.name), email: String(row.email) }));
  }

  async findRootFlag(accountId: string) {
    const row = (await this.client.query('SELECT is_root FROM users WHERE id=$1 FOR SHARE', [accountId])).rows[0];
    return row ? Boolean(row.is_root) : undefined;
  }

  async authorizedRole(boardId: string, accountId: string) {
    const row = (await this.client.query(
      'SELECT role FROM authorized_board_members WHERE board_id=$1 AND user_id=$2', [boardId, accountId],
    )).rows[0];
    return row ? String(row.role) : undefined;
  }

  async hasDirectMembership(boardId: string, accountId: string) {
    const { rows } = await this.client.query(
      'SELECT role FROM board_members WHERE board_id=$1 AND user_id=$2 FOR UPDATE', [boardId, accountId],
    );
    return rows.length > 0;
  }

  async insertDirectMembership(boardId: string, accountId: string) {
    const { rows } = await this.client.query(
      "INSERT INTO board_members(board_id,user_id,role) VALUES($1,$2,'member') ON CONFLICT DO NOTHING RETURNING user_id",
      [boardId, accountId],
    );
    return rows.length > 0;
  }

  async deleteDirectMembership(boardId: string, accountId: string) {
    const { rows } = await this.client.query(
      'DELETE FROM board_members WHERE board_id=$1 AND user_id=$2 RETURNING user_id', [boardId, accountId],
    );
    return rows.length > 0;
  }
}

export class PostgresBoardMembershipStore implements BoardMembershipStore {
  constructor(private readonly db: BoardMembershipDatabase) {}

  async transaction<T>(operation: (tx: BoardMembershipTransaction) => Promise<T>): Promise<T> {
    const client = await this.db.pool.connect() as Client;
    try {
      await client.query('BEGIN');
      const result = await operation(new PostgresBoardMembershipTransaction(client));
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
