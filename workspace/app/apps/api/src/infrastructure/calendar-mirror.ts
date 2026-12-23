import type { DatabasePort } from '../database-port';
import type { MirrorSource, EventRow } from '../domain/calendar-mirror';
import type { MirrorStore, MirrorSession } from '../ports/calendar-mirror';
export class PostgresMirror implements MirrorStore {
  constructor(
    private readonly db: DatabasePort,
    private readonly provider: string,
  ) {}
  async transaction<T>(source: MirrorSource, work: (session: MirrorSession) => Promise<T>) {
    const { id, owner_id: owner, connection_id: connection } = source;
    const client = await this.db.pool.connect();
    async function one(sql: string, params: unknown[]): Promise<EventRow | undefined> {
      return (await client.query<EventRow>(sql, params)).rows[0];
    }
    async function required(sql: string, params: unknown[]) {
      const row = await one(sql, params);
      if (!row) throw new Error('Vínculo de calendário inválido ou sem acesso.');
      return row;
    }
    try {
      await client.query('BEGIN');
      // Serialize even the first two occurrences, when no card exists to lock yet.
      await required(
        'SELECT id FROM calendar_sources WHERE id=$1 AND owner_id=$2 AND connection_id=$3 AND provider_id=$4 FOR UPDATE',
        [id, owner, connection, this.provider],
      );
      const settings = (await one('SELECT * FROM calendar_source_settings WHERE source_id=$1', [id])) ?? {};
      const result = await work({
        settings,
        save: async (e) => {
          const previous = await one(
            'SELECT etag,status FROM calendar_items WHERE source_id=$1 AND external_id=$2 AND owner_id=$3 FOR UPDATE',
            [id, e.id, owner],
          );
          const resource = await required(
            `INSERT INTO external_resources(owner_id,plugin_id,connection_id,resource_type,external_id,external_parent_id,url,etag,metadata)
      VALUES($1,$2,$3,'calendar_event',$4,$5,$6,$7,$8) ON CONFLICT(owner_id,plugin_id,connection_id,resource_type,external_id) DO UPDATE SET external_parent_id=excluded.external_parent_id,url=excluded.url,etag=excluded.etag,metadata=excluded.metadata,updated_at=now() RETURNING id`,
            [
              owner,
              this.provider,
              connection,
              e.id,
              e.series || null,
              e.url || null,
              e.etag,
              JSON.stringify(e.resourceMetadata),
            ],
          );
          // The external resource key does not include the calendar. Never redirect another calendar's link.
          if (
            !previous &&
            (await one('SELECT id FROM calendar_items WHERE external_resource_id=$1 AND source_id<>$2 LIMIT 1', [
              resource.id,
              id,
            ]))
          )
            throw new Error('Evento externo já associado a outro calendário.');
          const row = await required(
            `INSERT INTO calendar_items(owner_id,source_id,resource_type,external_resource_id,external_id,title,description,start_at,end_at,all_day,time_zone,location,recurrence,attendees,conference,status,external_url,etag,series_external_id,occurrence_external_id,provider_updated_at,operation_id,metadata)
      VALUES($1,$2,'event',$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17,$18,$19,$20,$21,$22)
      ON CONFLICT(source_id,external_id) DO UPDATE SET title=excluded.title,description=excluded.description,start_at=excluded.start_at,end_at=excluded.end_at,all_day=excluded.all_day,time_zone=excluded.time_zone,location=excluded.location,recurrence=excluded.recurrence,attendees=excluded.attendees,conference=excluded.conference,status=excluded.status,external_url=excluded.external_url,etag=excluded.etag,series_external_id=excluded.series_external_id,occurrence_external_id=excluded.occurrence_external_id,provider_updated_at=excluded.provider_updated_at,operation_id=excluded.operation_id,metadata=excluded.metadata,updated_at=now() WHERE calendar_items.owner_id=excluded.owner_id RETURNING *`,
            [
              owner,
              id,
              resource.id,
              e.id,
              e.title,
              e.description,
              e.start,
              e.end,
              e.allDay,
              e.zone,
              e.location || null,
              JSON.stringify(e.recurrence),
              JSON.stringify(e.attendees),
              e.conference ? JSON.stringify(e.conference) : null,
              e.status,
              e.url || null,
              e.etag,
              e.series || null,
              e.occurrence || null,
              e.updated ? new Date(e.updated) : null,
              e.operationId || null,
              JSON.stringify(e.metadata),
            ],
          );
          return { row, changed: !previous || !e.etag || previous.etag !== e.etag || previous.status !== e.status };
        },
        cancel: (external, etag) =>
          one(
            "UPDATE calendar_items SET status='cancelled',etag=$3,provider_updated_at=now(),updated_at=now() WHERE source_id=$1 AND external_id=$2 AND owner_id=$4 RETURNING *",
            [id, external, etag, owner],
          ),
        remove: (item, operation) =>
          one(
            "UPDATE calendar_items SET status='cancelled',operation_id=$2,updated_at=now() WHERE id=$1 AND source_id=$3 AND owner_id=$4 RETURNING *",
            [item, operation, id, owner],
          ),
        missing: async (start, end, seen) =>
          (
            await client.query<EventRow>(
              `UPDATE calendar_items SET status='cancelled',provider_updated_at=now(),updated_at=now()
 WHERE source_id=$1 AND start_at<$3 AND COALESCE(end_at,start_at)>=$2 AND status<>'cancelled'
 AND NOT(external_id=ANY($4::text[])) AND owner_id=$5 RETURNING *`,
              [id, start, end, seen, owner],
            )
          ).rows,
        findSeries: async (series) => {
          const prior = await one(
            `SELECT i.card_id FROM calendar_items i JOIN cards c ON c.id=i.card_id JOIN lists l ON l.id=c.list_id JOIN board_members m ON m.board_id=l.board_id AND m.user_id=i.owner_id
 WHERE i.owner_id=$1 AND i.source_id=$2 AND (i.series_external_id=$3 OR i.external_id=$3) AND i.resource_type='event'
 ORDER BY i.start_at,i.id LIMIT 1 FOR SHARE OF c,l,m`,
            [owner, id, series],
          );
          return prior ? String(prior.card_id) : undefined;
        },
        create: async (item, list, board) => {
          await required(
            'SELECT l.id FROM lists l JOIN board_members m ON m.board_id=l.board_id WHERE l.id=$1 AND m.user_id=$2 AND l.archived_at IS NULL AND ($3::uuid IS NULL OR l.board_id=$3) FOR UPDATE OF l FOR SHARE OF m',
            [list, owner, board],
          );
          const card = await required(
            'INSERT INTO cards(list_id,title,description,position,schedule_start_at,schedule_end_at,schedule_all_day,schedule_time_zone) VALUES($1,$2,$3,COALESCE((SELECT max(position)+1 FROM cards WHERE list_id=$1),0),$4,$5,$6,$7) RETURNING id',
            [list, item.title, item.description || '', item.start_at, item.end_at, item.all_day, item.time_zone],
          );
          return String(card.id);
        },
        link: async (item, card) => {
          await required(
            'UPDATE calendar_items SET card_id=$2 WHERE id=$1 AND owner_id=$3 AND source_id=$4 RETURNING id',
            [item.id, card, owner, id],
          );
          await required(
            "UPDATE external_resources SET orbit_entity_type='card',orbit_entity_id=$2,updated_at=now() WHERE id=$1 AND owner_id=$3 AND connection_id=$4 AND plugin_id=$5 AND resource_type='calendar_event' AND external_id=$6 RETURNING id",
            [item.external_resource_id, card, owner, connection, this.provider, item.external_id],
          );
        },
        update: async (item, action) => {
          await required(
            'SELECT c.id FROM cards c JOIN lists l ON l.id=c.list_id JOIN board_members m ON m.board_id=l.board_id WHERE c.id=$1 AND m.user_id=$2 FOR UPDATE OF c FOR SHARE OF l,m',
            [item.card_id, owner],
          );
          await client.query(
            `UPDATE cards SET title=CASE WHEN $2 THEN $3 ELSE title END,description=CASE WHEN $4 THEN $5 ELSE description END,schedule_start_at=$6,schedule_end_at=$7,schedule_all_day=$8,schedule_time_zone=$9,archived_at=CASE WHEN $10 AND $11 THEN now() ELSE archived_at END,updated_at=now() WHERE id=$1 AND (($2 AND title IS DISTINCT FROM $3) OR ($4 AND description IS DISTINCT FROM $5) OR schedule_start_at IS DISTINCT FROM $6 OR schedule_end_at IS DISTINCT FROM $7 OR schedule_all_day IS DISTINCT FROM $8 OR schedule_time_zone IS DISTINCT FROM $9 OR ($10 AND $11 AND archived_at IS NULL))`,
            [
              item.card_id,
              action.title,
              item.title,
              action.description,
              item.description || '',
              item.start_at,
              item.end_at,
              item.all_day,
              item.time_zone,
              action.archive,
              item.status === 'cancelled',
            ],
          );
        },
      });
      await client.query('COMMIT');
      return result;
    } catch (error) {
      await client.query('ROLLBACK');
      throw error;
    } finally {
      client.release();
    }
  }
}
