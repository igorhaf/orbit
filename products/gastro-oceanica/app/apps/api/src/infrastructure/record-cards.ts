import type { PoolClient } from 'pg';
import type { Db } from '../db';
import type { RecordTransaction, RecordTransactions, TemplateCard } from '../ports/record-cards';
import { RecordConflict, type CardLink, type RecordIdentity, type Model } from '../domain/record-cards';
class Session implements RecordTransaction {
  constructor(
    private client: PoolClient,
    private requiresEnvironment: boolean,
  ) {}
  async lock(plugin: string, record: RecordIdentity) {
    const row = (
      await this.client.query<{ created_by: string; state: string; revision: number }>(
        'SELECT created_by,state,revision FROM extension_records WHERE id=$1 AND plugin_id=$2 AND workspace_id=$3 AND kind=$4 FOR UPDATE',
        [record.id, plugin, record.workspace_id, record.kind],
      )
    ).rows[0];
    if (!row || row.state !== record.state || row.revision !== record.revision)
      throw new RecordConflict('Registro alterado. Reabra o cartão.');
    return row.created_by;
  }
  async link(record: string) {
    return (
      await this.client.query<CardLink>('SELECT * FROM record_card_links WHERE record_id=$1 FOR UPDATE', [record])
    ).rows[0];
  }
  async create(
    record: string,
    owner: string,
    title: string,
    label: string,
    description?: string,
    environment?: string,
  ) {
    if (this.requiresEnvironment && !environment)
      throw new RecordConflict('O plugin deve definir o projeto deste quadro.');
    const values = [
      title.slice(0, 160),
      owner,
      'Colaboração vinculada a registro; acesso herdado do registro original.',
    ];
    const board = (
      await this.client.query<{ id: string }>(
        this.requiresEnvironment
          ? "INSERT INTO boards(title,owner_id,background,description,project_environment_id) VALUES($1,$2,'blue',$3,$4) RETURNING id"
          : "INSERT INTO boards(title,owner_id,background,description) VALUES($1,$2,'blue',$3) RETURNING id",
        this.requiresEnvironment ? [...values, environment] : values,
      )
    ).rows[0];
    const list = (
      await this.client.query<{ id: string }>(
        'INSERT INTO lists(board_id,title,position) VALUES($1,$2,0) RETURNING id',
        [board.id, label],
      )
    ).rows[0];
    const card = (
      await this.client.query<{ id: string }>(
        "INSERT INTO cards(list_id,title,description,position,kind) VALUES($1,$2,$3,0,'normal') RETURNING id",
        [
          list.id,
          title.slice(0, 300),
          description ||
            'Anotações de acompanhamento. Os documentos e as decisões formais permanecem nos registros vinculados.',
        ],
      )
    ).rows[0];
    return (
      await this.client.query<CardLink>(
        'INSERT INTO record_card_links(record_id,card_id,board_id) VALUES($1,$2,$3) RETURNING *',
        [record, card.id, board.id],
      )
    ).rows[0];
  }
  async primary(link: CardLink) {
    const row = (
      await this.client.query<{ list_id: string }>(
        'SELECT c.list_id FROM boards b JOIN lists l ON l.board_id=b.id JOIN cards c ON c.list_id=l.id WHERE b.id=$1 AND c.id=$2 FOR UPDATE OF b,l,c',
        [link.board_id, link.card_id],
      )
    ).rows[0];
    if (!row) throw new RecordConflict('Cartão fora do quadro do registro.');
    return row.list_id;
  }
  async phases(board: string) {
    return (
      await this.client.query<{ phase_id: string; list_id: string }>(
        'SELECT phase_id,list_id FROM record_board_phases WHERE board_id=$1 FOR UPDATE',
        [board],
      )
    ).rows;
  }
  async bind(board: string, phase: string, title: string, position: number, bind: boolean, list?: string) {
    if (!list)
      list = (
        await this.client.query<{ id: string }>(
          'INSERT INTO lists(board_id,title,position) VALUES($1,$2,$3) RETURNING id',
          [board, title, position],
        )
      ).rows[0].id;
    else {
      const row = (
        await this.client.query<{ title: string; position: number }>(
          'SELECT title,position FROM lists WHERE id=$1 AND board_id=$2 FOR UPDATE',
          [list, board],
        )
      ).rows[0];
      if (!row) throw new RecordConflict('Fase fora do quadro do registro.');
      if (row.title !== title || Number(row.position) !== position)
        await this.client.query('UPDATE lists SET title=$2,position=$3 WHERE id=$1', [list, title, position]);
    }
    if (bind)
      await this.client.query('INSERT INTO record_board_phases(board_id,phase_id,list_id) VALUES($1,$2,$3)', [
        board,
        phase,
        list,
      ]);
    return list;
  }
  async move(card: string, list: string) {
    await this.client.query('UPDATE cards SET list_id=$2 WHERE id=$1', [card, list]);
  }
  async previous(board: string, key: string) {
    const row = (
      await this.client.query<TemplateCard & { template_id: string; board_id: string }>(
        'SELECT u.template_id,c.id,c.url_token,l.board_id FROM record_board_template_uses u JOIN cards c ON c.id=u.card_id JOIN lists l ON l.id=c.list_id WHERE u.board_id=$1 AND u.operation_key=$2 FOR UPDATE',
        [board, key],
      )
    ).rows[0];
    if (!row) return;
    if (row.board_id !== board) throw new RecordConflict('Modelo fora do quadro do registro.');
    return { template_id: row.template_id, id: row.id, url_token: row.url_token };
  }
  async instantiate(link: CardLink, template: Model, key: string, user: string, structured: boolean) {
    const board = link.board_id,
      client = this.client;
    const phase = (
      await client.query<{ list_id: string }>(
        'SELECT p.list_id FROM record_board_phases p JOIN lists l ON l.id=p.list_id AND l.board_id=p.board_id WHERE p.board_id=$1 AND p.phase_id=$2 FOR UPDATE',
        [board, template.phase],
      )
    ).rows[0];
    if (!phase) throw new RecordConflict('A fase do modelo ainda não foi configurada.');
    const result = (
      await client.query<TemplateCard>(
        "INSERT INTO cards(list_id,title,description,position,kind) VALUES($1,$2,$3,COALESCE((SELECT max(position)+1 FROM cards WHERE list_id=$1),0),'normal') RETURNING id,url_token",
        [phase.list_id, template.name, template.description],
      )
    ).rows[0];
    const checklist = (
      await client.query<{ id: string }>(
        "INSERT INTO checklists(card_id,title,position) VALUES($1,'Checklist',0) RETURNING id",
        [result.id],
      )
    ).rows[0];
    if (template.checklist.length)
      await client.query(
        'INSERT INTO checklist_items(card_id,checklist_id,text,position) SELECT $1,$2,item.value,(item.ordinality-1)::int FROM unnest($3::text[]) WITH ORDINALITY AS item(value,ordinality)',
        [result.id, checklist.id, template.checklist],
      );
    if (structured)
      await client.query('INSERT INTO structured_view_parents(card_id,parent_card_id) VALUES($1,$2)', [
        result.id,
        link.card_id,
      ]);
    await client.query(
      'INSERT INTO record_board_template_uses(board_id,operation_key,template_id,card_id,created_by) VALUES($1,$2,$3,$4,$5)',
      [board, key, template.id, result.id, user],
    );
    return result;
  }
}
type Mapping = { record_id: string; card_id: string; board_id: string; plugin_id: string; kind: string };
export class RecordCardsRepository implements RecordTransactions {
  constructor(
    private db: Db,
    private requiresEnvironment: boolean,
  ) {}
  async transaction<T>(run: (tx: RecordTransaction) => Promise<T>) {
    const client = await this.db.pool.connect();
    try {
      await client.query('BEGIN');
      const result = await run(new Session(client, this.requiresEnvironment));
      await client.query('COMMIT');
      return result;
    } catch (error) {
      await client.query('ROLLBACK');
      throw error;
    } finally {
      client.release();
    }
  }
  // Read operations
  async mapping(board: string): Promise<Mapping | null> {
    return this.db.one<Mapping>(
      'SELECT link.*,r.plugin_id,r.kind FROM record_card_links link JOIN extension_records r ON r.id=link.record_id WHERE link.board_id=$1',
      [board],
    );
  }

  byRecord(record: string) {
    return this.db.one<Mapping>(
      'SELECT link.* FROM record_card_links link JOIN cards c ON c.id=link.card_id JOIN lists l ON l.id=c.list_id AND l.board_id=link.board_id WHERE link.record_id=$1',
      [record],
    );
  }
  candidates() {
    return this.db.query<Mapping>(
      'SELECT link.*,r.plugin_id,r.kind FROM record_card_links link JOIN extension_records r ON r.id=link.record_id ORDER BY link.created_at DESC LIMIT 500',
    );
  }
  phases(board: string) {
    return this.db.query<{ phase_id: string; list_id: string }>(
      'SELECT p.phase_id,p.list_id FROM record_board_phases p JOIN lists l ON l.id=p.list_id AND l.board_id=p.board_id WHERE p.board_id=$1',
      [board],
    );
  }
  members(map: Mapping) {
    return this.db.query<{ id: string; name: string; email: string; avatar_url: string | null }>(
      `SELECT DISTINCT u.id,u.name,u.email,u.avatar_url FROM users u WHERE NOT u.disabled AND (u.is_root OR u.id=(SELECT created_by FROM extension_records WHERE id=$1) OR EXISTS(SELECT 1 FROM access_grants g JOIN access_roles r ON r.id=g.role_id WHERE g.user_id=u.id AND ((g.scope_type='extension_record' AND g.scope_id=$1::text) OR (g.scope_type='global' AND $2=ANY(r.permissions))))) ORDER BY u.name`,
      [map.record_id, `plugin.${map.plugin_id}.manage`],
    );
  }
  boards(ids: string[]) {
    return this.db.query<{ id: string; card_count: number }>(
      `SELECT b.*,(SELECT count(*)::int FROM cards c JOIN lists l ON l.id=c.list_id WHERE l.board_id=b.id AND c.archived_at IS NULL) AS card_count FROM boards b WHERE b.id=ANY($1::uuid[]) AND b.closed_at IS NULL`,
      [ids],
    );
  }
  cards(links: Mapping[]) {
    return this.db.query<{
      id: string;
      url_token: string;
      title: string;
      due_date: string | null;
      completed: boolean;
      comments: number;
      pending_items: number;
      description: string;
      schedule_start_at: Date | null;
      schedule_end_at: Date | null;
      schedule_all_day: boolean;
      schedule_time_zone: string;
    }>(
      `
 SELECT c.id,c.url_token,c.title,c.due_date,c.completed,c.description,c.schedule_start_at,c.schedule_end_at,c.schedule_all_day,c.schedule_time_zone,
 (SELECT count(*)::int FROM comments WHERE card_id=c.id) AS comments,
 (SELECT count(*)::int FROM checklist_items WHERE card_id=c.id AND NOT completed) AS pending_items
 FROM unnest($1::uuid[],$2::uuid[],$3::uuid[]) AS allowed(card_id,board_id,record_id)
 JOIN record_card_links rc USING(card_id,board_id,record_id)
 JOIN cards c ON c.id=rc.card_id JOIN lists l ON l.id=c.list_id AND l.board_id=rc.board_id
 WHERE c.archived_at IS NULL`,
      [links.map((x) => x.card_id), links.map((x) => x.board_id), links.map((x) => x.record_id)],
    );
  }
  remind(user: string, cards: { id: string; board_id: string; record_id: string }[]) {
    return this.db.query(
      `INSERT INTO notifications(plugin_id,user_id,board_id,card_id,kind,title,body,due_at)
 SELECT 'record-cards',$1,rc.board_id,c.id,'due',CASE WHEN c.due_date<now() THEN 'Cartão vencido' ELSE 'Prazo próximo' END,c.title,c.due_date
 FROM unnest($2::uuid[],$3::uuid[],$4::uuid[]) AS allowed(card_id,board_id,record_id)
 JOIN record_card_links rc USING(card_id,board_id,record_id)
 JOIN cards c ON c.id=rc.card_id JOIN lists l ON l.id=c.list_id AND l.board_id=rc.board_id
 WHERE c.archived_at IS NULL AND c.due_date IS NOT NULL AND c.reminder_minutes IS NOT NULL AND c.due_date<=now()+c.reminder_minutes*interval '1 minute' ON CONFLICT DO NOTHING`,
      [user, cards.map((x) => x.id), cards.map((x) => x.board_id), cards.map((x) => x.record_id)],
    );
  }
  async resourceBoard(kind: string, key: string) {
    let board: string | null = null;
    if (!board) {
      const tables: Record<string, string> = {
        cards: 'cards',
        comments: 'comments',
        checklists: 'checklists',
        'checklist-items': 'checklist_items',
        checklist: 'checklist_items',
        'card-attachments': 'attachments',
        'comment-attachments': 'comment_attachments',
      };
      if (kind === 'lists' || kind === 'labels')
        board = (await this.db.one(`SELECT board_id FROM ${kind} WHERE id=$1`, [key]))?.board_id;
      else if (tables[kind]) {
        const join =
          kind === 'cards'
            ? ''
            : kind === 'comment-attachments'
              ? 'JOIN comments cm ON cm.id=r.comment_id JOIN cards c ON c.id=cm.card_id'
              : 'JOIN cards c ON c.id=r.card_id';
        board = (
          await this.db.one(
            `SELECT l.board_id FROM ${tables[kind]} r ${join} JOIN lists l ON l.id=${kind === 'cards' ? 'r.list_id' : 'c.list_id'} WHERE r.id=$1`,
            [key],
          )
        )?.board_id;
      }
    }
    return board;
  }
  linkedBoard(list: string) {
    return this.db.one(
      'SELECT rc.board_id FROM record_card_links rc JOIN lists l ON l.board_id=rc.board_id WHERE l.id=$1',
      [list],
    );
  }
  sameBoard(card: string, board: string) {
    return this.db.one('SELECT 1 FROM cards c JOIN lists l ON l.id=c.list_id WHERE c.id=$1 AND l.board_id=$2', [
      card,
      board,
    ]);
  }
  linkedCards(ids: string[]) {
    return this.db.one(
      'SELECT 1 FROM cards c JOIN lists l ON l.id=c.list_id JOIN record_card_links rc ON rc.board_id=l.board_id WHERE c.id=ANY($1::uuid[]) LIMIT 1',
      [ids],
    );
  }
  samePhase(board: string, list: string) {
    return this.db.one(
      'SELECT 1 FROM record_board_phases p JOIN lists l ON l.id=p.list_id AND l.board_id=p.board_id WHERE p.board_id=$1 AND p.list_id=$2',
      [board, list],
    );
  }
}
