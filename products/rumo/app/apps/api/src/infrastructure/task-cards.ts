import type { DatabasePort } from '../database-port';
import type { CardsHostTransaction, CardsHostAdapter } from '../plugins/cards-host.contract';
import type { TaskRow } from '../domain/task-completion';
import type { TaskWrite, TaskStore, Candidate } from '../ports/task-cards';
import { enqueueOperationalDomainEvent } from '../plugins/prompts/operational-agent-events';

export class TaskRepository implements TaskStore {
  constructor(
    private db: DatabasePort,
    private host: CardsHostAdapter,
  ) {}
  task(cardId: string) {
    return this.db.one<TaskRow>(
      `SELECT c.id,c.card_revision,c.list_id,l.board_id,c.title,c.description,c.due_date,c.start_date,c.reminder_minutes,c.recurrence,c.position,
      COALESCE(layout.data->'rumo-tasks-cards'->>'status','open') AS task_status,layout.card_type_id
      FROM cards c JOIN lists l ON l.id=c.list_id LEFT JOIN card_plugin_layouts layout ON layout.card_id=c.id
      WHERE c.id=$1 AND c.archived_at IS NULL`,
      [cardId],
    );
  }
  candidates(period: { start: Date; end: Date }) {
    return this.db.query<Candidate>(
      `SELECT c.id,l.board_id,c.title,c.due_date,c.recurrence,
      COALESCE(layout.data->'rumo-tasks-cards'->>'status','open') AS task_status
      FROM cards c JOIN lists l ON l.id=c.list_id JOIN card_plugin_layouts layout ON layout.card_id=c.id
      WHERE c.archived_at IS NULL AND layout.card_type_id='rumo-task' AND COALESCE(layout.data->'rumo-tasks-cards'->>'status','open')='open'
        AND c.due_date IS NOT NULL AND c.due_date<$1::timestamptz
        AND c.due_date>=($2::timestamptz-interval '90 days')
      ORDER BY c.due_date,c.position,c.id LIMIT 100`,
      [period.end.toISOString(), period.start.toISOString()],
    );
  }
  occurrence(cardId: string, sourceRevision: number) {
    return this.db.one<{ generated_card_id: string | null; next_due_at: Date | null }>(
      'SELECT generated_card_id,next_due_at FROM rumo_task_occurrences WHERE source_card_id=$1 AND source_card_revision=$2',
      [cardId, sourceRevision],
    );
  }
  transaction<T>(op: (tx: TaskWrite) => Promise<T>) {
    return this.host.transaction((client) => op(new TaskWriter(client)));
  }
}
class TaskWriter implements TaskWrite {
  constructor(private client: CardsHostTransaction) {}
  async lock(cardId: string) {
    const client = this.client;
    return (
      await client.query<TaskRow>(
        `SELECT c.id,c.card_revision,c.list_id,l.board_id,c.title,c.description,c.due_date,c.start_date,c.reminder_minutes,c.recurrence,c.position,
        COALESCE(layout.data->'rumo-tasks-cards'->>'status','open') AS task_status,layout.card_type_id
        FROM cards c JOIN lists l ON l.id=c.list_id JOIN card_plugin_layouts layout ON layout.card_id=c.id
        WHERE c.id=$1 AND c.archived_at IS NULL FOR UPDATE OF c`,
        [cardId],
      )
    ).rows[0];
  }
  async prior(cardId: string, expected: number) {
    const client = this.client;
    return (
      await client.query<{ generated_card_id: string | null; next_due_at: Date | null }>(
        'SELECT generated_card_id,next_due_at FROM rumo_task_occurrences WHERE source_card_id=$1 AND source_card_revision=$2',
        [cardId, expected],
      )
    ).rows[0];
  }
  async complete(cardId: string) {
    const client = this.client;
    await client.query(
      `UPDATE card_plugin_layouts SET data=jsonb_set(data,'{rumo-tasks-cards,status}','"completed"'::jsonb,true),updated_at=now() WHERE card_id=$1`,
      [cardId],
    );
  }
  async repeat(locked: TaskRow, nextDue: Date) {
    const cardId = locked.id,
      client = this.client;
    const inserted = (
      await client.query<{ id: string }>(
        `INSERT INTO cards(list_id,title,description,position,due_date,reminder_minutes,recurrence,completed,kind)
          SELECT $1,$2,$3,COALESCE(MAX(position)+1,0),$4,$5,$6,false,'normal' FROM cards WHERE list_id=$1 AND archived_at IS NULL RETURNING id`,
        [locked.list_id, locked.title, locked.description, nextDue, locked.reminder_minutes, locked.recurrence],
      )
    ).rows[0];
    if (!inserted) throw new Error('Não foi possível criar a próxima ocorrência da tarefa.');
    const nextId = inserted.id;
    await client.query(
      `INSERT INTO card_plugin_layouts(card_id,plugin_ids,data,card_type_id)
          SELECT $1,plugin_ids,jsonb_set(data,'{rumo-tasks-cards,status}','"open"'::jsonb,true),card_type_id
          FROM card_plugin_layouts WHERE card_id=$2`,
      [nextId, cardId],
    );
    await client.query(
      'INSERT INTO card_assignees(card_id,user_id) SELECT $1,user_id FROM card_assignees WHERE card_id=$2 ON CONFLICT DO NOTHING',
      [nextId, cardId],
    );
    await client.query(
      'INSERT INTO card_labels(card_id,label_id) SELECT $1,label_id FROM card_labels WHERE card_id=$2 ON CONFLICT DO NOTHING',
      [nextId, cardId],
    );
    const groups = (
      await client.query<{ id: string; title: string; position: number }>(
        'SELECT id,title,position FROM checklists WHERE card_id=$1 ORDER BY position',
        [cardId],
      )
    ).rows;
    for (const group of groups) {
      const copy = (
        await client.query<{ id: string }>(
          'INSERT INTO checklists(card_id,title,position) VALUES($1,$2,$3) RETURNING id',
          [nextId, group.title, group.position],
        )
      ).rows[0];
      if (copy)
        await client.query(
          `INSERT INTO checklist_items(card_id,checklist_id,text,completed,position,due_date)
            SELECT $1,$2,text,false,position,due_date FROM checklist_items WHERE checklist_id=$3 ORDER BY position,id`,
          [nextId, copy.id, group.id],
        );
    }
    return nextId;
  }
  async save(cardId: string, ownerId: string, expected: number, nextDue: Date | null, nextId: string | null) {
    const client = this.client;
    await client.query(
      'INSERT INTO rumo_task_occurrences(source_card_id,source_card_revision,next_due_at,generated_card_id) VALUES($1,$2,$3,$4)',
      [cardId, expected, nextDue, nextId],
    );
    await enqueueOperationalDomainEvent(client, {
      ownerId,
      namespace: 'rumo-assistant',
      eventType: 'rumo.task.completed',
      eventKey: `${cardId}:${expected}`,
      resourceId: cardId,
      resourceRevision: expected,
    });
  }
}
