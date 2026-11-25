type Row = Record<string, unknown>;
type QueryResult = { rows: Row[] };
type Client = {
  query(text: string, values?: unknown[]): Promise<QueryResult>;
  release(): void;
};

export type BoardMembershipDatabase = { pool: { connect(): Promise<unknown> } };

export type BoardMembershipInviteResult =
  | { ok: true; added: boolean; member: { id: string; name: string; email: string; role: string } }
  | { ok: false; status: number; message: string };

export type BoardMembershipRemovalResult =
  | { ok: true; removed: true; accessRemains: boolean }
  | { ok: false; status: number; message: string };

export type BoardMembershipHost = {
  db: BoardMembershipDatabase;
  canManage: (boardId: string, actorId: string, allowClosed: boolean) => Promise<boolean>;
  canReadBoard: (userId: string) => Promise<boolean>;
  record: (actorId: string, boardId: string, kind: 'member_added' | 'member_removed') => Promise<void>;
};

class InviteAbort extends Error {
  constructor(readonly status: number, message: string) { super(message); }
}

function normalizedEmail(value: unknown): string | null {
  if (typeof value !== 'string') return null;
  const email = value.trim().normalize('NFKC').toLowerCase();
  if (email.length > 320 || !/^[^\s@]+@[^\s@.]+(?:\.[^\s@.]+)+$/.test(email)) return null;
  return email;
}

/** Adds an existing active account to one ordinary board, without changing workspace membership or roles. */
export class BoardMembershipService {
  constructor(private readonly host: BoardMembershipHost) {}

  async inviteExistingAccount(boardId: string, actorId: string, rawEmail: unknown): Promise<BoardMembershipInviteResult> {
    const email = normalizedEmail(rawEmail);
    if (!email) return { ok: false, status: 400, message: 'Informe um e-mail válido.' };
    if (!await this.host.canManage(boardId, actorId, false))
      return { ok: false, status: 403, message: 'Sem permissão para compartilhar este quadro.' };

    const client = await this.host.db.pool.connect() as Client;
    let result: BoardMembershipInviteResult | undefined;
    let added = false;
    try {
      await client.query('BEGIN');
      const board = (await client.query(
        `SELECT b.closed_at,b.is_collection,b.is_inbox,
          EXISTS(SELECT 1 FROM record_card_links rc WHERE rc.board_id=b.id) AS record_scoped
         FROM boards b WHERE b.id=$1 FOR UPDATE`, [boardId],
      )).rows[0];
      if (!board) throw new InviteAbort(404, 'Quadro não encontrado.');
      if (board.closed_at) throw new InviteAbort(409, 'Este quadro está fechado. Reabra-o para compartilhar.');
      if (board.is_collection || board.is_inbox || board.record_scoped)
        throw new InviteAbort(409, 'Este tipo de quadro não aceita membros diretos.');

      const matches = (await client.query(
        'SELECT id,name,email FROM users WHERE lower(email)=$1 AND NOT disabled LIMIT 2 FOR SHARE', [email],
      )).rows;
      if (!matches.length) throw new InviteAbort(404, 'Não foi encontrada uma conta ativa com esse e-mail.');
      if (matches.length !== 1) throw new InviteAbort(409, 'O e-mail corresponde a mais de uma conta ativa.');
      const target = matches[0];
      if (target.id === actorId) throw new InviteAbort(409, 'Você já tem acesso a este quadro.');
      if (!await this.host.canReadBoard(String(target.id)))
        throw new InviteAbort(403, 'A conta precisa ter a permissão geral de leitura de quadros antes de ser compartilhada.');

      const existing = (await client.query(
        'SELECT role FROM authorized_board_members WHERE board_id=$1 AND user_id=$2', [boardId, target.id],
      )).rows[0];
      if (existing) {
        await client.query('COMMIT');
        result = { ok: true, added: false, member: {
          id: String(target.id), name: String(target.name), email: String(target.email), role: String(existing.role),
        } };
      } else {
        const insertion = await client.query(
          "INSERT INTO board_members(board_id,user_id,role) VALUES($1,$2,'member') ON CONFLICT DO NOTHING RETURNING user_id",
          [boardId, target.id],
        );
        added = insertion.rows.length > 0;
        const authorized = (await client.query(
          'SELECT role FROM authorized_board_members WHERE board_id=$1 AND user_id=$2', [boardId, target.id],
        )).rows[0];
        if (!authorized) throw new InviteAbort(503, 'A autorização de membros por quadro ainda não está disponível neste banco.');
        await client.query('COMMIT');
        result = { ok: true, added, member: {
          id: String(target.id), name: String(target.name), email: String(target.email), role: String(authorized.role),
        } };
      }
    } catch (error) {
      await client.query('ROLLBACK').catch(() => undefined);
      if (error instanceof InviteAbort) result = { ok: false, status: error.status, message: error.message };
      else throw error;
    } finally {
      client.release();
    }

    if (result?.ok && added) await this.host.record(actorId, boardId, 'member_added');
    return result || { ok: false, status: 500, message: 'Não foi possível compartilhar este quadro.' };
  }

  /** Revokes only the board_members grant; inherited workspace membership is never changed. */
  async removeDirectMember(boardId: string, actorId: string, targetId: string): Promise<BoardMembershipRemovalResult> {
    if (!await this.host.canManage(boardId, actorId, true))
      return { ok: false, status: 403, message: 'Sem permissão para gerenciar este quadro.' };

    const client = await this.host.db.pool.connect() as Client;
    let result: BoardMembershipRemovalResult | undefined;
    let removed = false;
    try {
      await client.query('BEGIN');
      const board = (await client.query(
        `SELECT b.owner_id,b.is_collection,b.is_inbox,
          EXISTS(SELECT 1 FROM record_card_links rc WHERE rc.board_id=b.id) AS record_scoped
         FROM boards b WHERE b.id=$1 FOR UPDATE`, [boardId],
      )).rows[0];
      if (!board) throw new InviteAbort(404, 'Quadro não encontrado.');
      if (board.is_collection || board.is_inbox || board.record_scoped)
        throw new InviteAbort(409, 'Este tipo de quadro não aceita membros diretos.');
      if (board.owner_id === targetId || actorId === targetId)
        throw new InviteAbort(409, 'O proprietário e o usuário atual não podem ser removidos por este fluxo.');

      const target = (await client.query(
        'SELECT is_root FROM users WHERE id=$1 FOR SHARE', [targetId],
      )).rows[0];
      if (!target) throw new InviteAbort(404, 'Conta não encontrada.');
      if (target.is_root) throw new InviteAbort(409, 'O acesso ROOT não é gerenciado por compartilhamentos de quadro.');

      const direct = (await client.query(
        'SELECT role FROM board_members WHERE board_id=$1 AND user_id=$2 FOR UPDATE', [boardId, targetId],
      )).rows[0];
      if (!direct) {
        const inherited = (await client.query(
          'SELECT role FROM authorized_board_members WHERE board_id=$1 AND user_id=$2', [boardId, targetId],
        )).rows[0];
        if (inherited) throw new InviteAbort(409, 'O acesso desta pessoa vem do workspace e não foi alterado.');
        throw new InviteAbort(404, 'Compartilhamento direto não encontrado.');
      }

      const deletion = await client.query(
        'DELETE FROM board_members WHERE board_id=$1 AND user_id=$2 RETURNING user_id', [boardId, targetId],
      );
      if (!deletion.rows.length) throw new InviteAbort(409, 'O compartilhamento mudou; atualize o quadro e tente novamente.');
      removed = true;
      const remaining = (await client.query(
        'SELECT role FROM authorized_board_members WHERE board_id=$1 AND user_id=$2', [boardId, targetId],
      )).rows[0];
      await client.query('COMMIT');
      result = { ok: true, removed: true, accessRemains: Boolean(remaining) };
    } catch (error) {
      await client.query('ROLLBACK').catch(() => undefined);
      if (error instanceof InviteAbort) result = { ok: false, status: error.status, message: error.message };
      else throw error;
    } finally {
      client.release();
    }

    if (result?.ok && removed) await this.host.record(actorId, boardId, 'member_removed');
    return result || { ok: false, status: 500, message: 'Não foi possível remover o compartilhamento.' };
  }
}
