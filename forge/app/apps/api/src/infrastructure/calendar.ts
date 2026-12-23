import type { PoolClient } from 'pg';
import type { DatabasePort } from '../database-port';
import type { CalendarStore, LinkTarget } from '../ports/calendar';
import { bad, mergeSettings, type MirrorSettings, type sourcePatch } from '../domain/calendar';
const listAccess =
  'SELECT l.board_id FROM lists l JOIN board_members m ON m.board_id=l.board_id WHERE l.id=$1 AND m.user_id=$2 AND l.archived_at IS NULL FOR SHARE OF l,m';
export class CalendarRepository implements CalendarStore {
  constructor(private readonly db: DatabasePort) {}
  private async transaction<T>(work: (client: PoolClient) => Promise<T>) {
    const client = await this.db.pool.connect();
    try {
      await client.query('BEGIN');
      const result = await work(client);
      await client.query('COMMIT');
      return result;
    } catch (error) {
      await client.query('ROLLBACK');
      throw error;
    } finally {
      client.release();
    }
  }
  async sources(ownerId: string) {
    return this.db.query(
      `SELECT s.id,s.provider_id,s.connection_id,s.external_id,s.name,s.time_zone,s.color,s.access_role,s.is_primary,s.selected,s.visible,s.is_default,s.capabilities,s.metadata,
      c.display_name AS connection_name,c.enabled AS connection_enabled,COALESCE(to_jsonb(st)-'source_id','{}'::jsonb) AS settings
      FROM calendar_sources s LEFT JOIN integration_connections c ON c.id=s.connection_id LEFT JOIN calendar_source_settings st ON st.source_id=s.id
      WHERE s.owner_id=$1 AND (s.provider_id='orbit_cards' OR s.provider_id NOT IN ('google_calendar','outlook_calendar') OR COALESCE((SELECT ps.enabled FROM plugin_settings ps WHERE ps.plugin_id=s.provider_id),true)) ORDER BY s.provider_id,c.created_at,s.is_primary DESC,s.name`,
      [ownerId],
    );
  }

  async updateSource(ownerId: string, id: string, patch: ReturnType<typeof sourcePatch>) {
    await this.transaction(async (client) => {
      // Serialize changes of the default per owner before locking any individual source.
      if (patch.isDefault) await client.query('SELECT id FROM users WHERE id=$1 FOR NO KEY UPDATE', [ownerId]);
      const source = await client.query('SELECT id FROM calendar_sources WHERE id=$1 AND owner_id=$2 FOR UPDATE', [
        id,
        ownerId,
      ]);
      if (!source.rowCount) bad('Calendário não encontrado.', 404);
      if (patch.settings) {
        const previous = (
          await client.query<MirrorSettings>('SELECT * FROM calendar_source_settings WHERE source_id=$1 FOR UPDATE', [
            id,
          ])
        ).rows[0];
        const next = mergeSettings(previous, patch);
        if (next.target_list_id) {
          const list = (await client.query<{ board_id: string }>(listAccess, [next.target_list_id, ownerId])).rows[0];
          if (!list) bad('Lista não encontrada.', 404);
          if (next.target_board_id && next.target_board_id !== list.board_id)
            bad('A lista selecionada precisa pertencer ao quadro de destino.');
        }
        await client.query(
          `INSERT INTO calendar_source_settings(source_id,auto_create_cards,target_board_id,target_list_id,update_linked_cards,archive_cancelled_cards,recurring_strategy)
 VALUES($1,$2,$3,$4,$5,$6,$7) ON CONFLICT(source_id) DO UPDATE SET auto_create_cards=EXCLUDED.auto_create_cards,
 target_board_id=EXCLUDED.target_board_id,target_list_id=EXCLUDED.target_list_id,update_linked_cards=EXCLUDED.update_linked_cards,
 archive_cancelled_cards=EXCLUDED.archive_cancelled_cards,recurring_strategy=EXCLUDED.recurring_strategy,updated_at=now()`,
          [
            id,
            next.auto_create_cards,
            next.target_board_id,
            next.target_list_id,
            next.update_linked_cards,
            next.archive_cancelled_cards,
            next.recurring_strategy,
          ],
        );
      }
      if (patch.isDefault)
        await client.query('UPDATE calendar_sources SET is_default=false WHERE owner_id=$1 AND id<>$2 AND is_default', [
          ownerId,
          id,
        ]);
      if (patch.selected !== undefined || patch.visible !== undefined || patch.isDefault !== undefined)
        await client.query(
          'UPDATE calendar_sources SET selected=COALESCE($3,selected),visible=COALESCE($4,visible),is_default=COALESCE($5,is_default),updated_at=now() WHERE id=$1 AND owner_id=$2',
          [id, ownerId, patch.selected ?? null, patch.visible ?? null, patch.isDefault ?? null],
        );
    });
  }
  source(owner: string, id: string) {
    return this.db.one<{ provider_id: string }>(
      'SELECT provider_id FROM calendar_sources WHERE id=$1 AND owner_id=$2',
      [id, owner],
    );
  }
  itemProvider(owner: string, id: string) {
    return this.db.one<{ provider_id: string }>(
      `SELECT s.provider_id FROM calendar_items i JOIN calendar_sources s ON i.source_id=s.id AND s.owner_id=i.owner_id WHERE i.id=$1 AND i.owner_id=$2`,
      [id, owner],
    );
  }
  selected(ownerId: string, requested: string[]) {
    return this.db.query<{ id: string; provider_id: string }>(
      'SELECT id,provider_id FROM calendar_sources WHERE owner_id=$1 AND selected AND visible' +
        (requested.length ? ' AND id=ANY($2::uuid[])' : ''),
      requested.length ? [ownerId, requested] : [ownerId],
    );
  }
  availabilitySources(ownerId: string, sourceIds: string[]) {
    return this.db.query<{ provider_id: string; id: string }>(
      'SELECT id,provider_id FROM calendar_sources WHERE owner_id=$1 AND id=ANY($2::uuid[])',
      [ownerId, sourceIds],
    );
  }
  link(ownerId: string, itemId: string, target: LinkTarget | null) {
    return this.transaction(async (client) => {
      const item = (
        await client.query<{
          external_resource_id: string | null;
          title: string;
          description: string | null;
          start_at: Date;
          end_at: Date | null;
          all_day: boolean;
          time_zone: string | null;
        }>(
          'SELECT external_resource_id,title,description,start_at,end_at,all_day,time_zone FROM calendar_items WHERE id=$1 AND owner_id=$2 FOR UPDATE',
          [itemId, ownerId],
        )
      ).rows[0];
      if (!item) bad('Evento não encontrado.', 404);
      let cardId: string | null = null;
      if (target && 'cardId' in target) {
        cardId = target.cardId;
        const result = await client.query('UPDATE cards SET due_date=$2,updated_at=now() WHERE id=$1', [
          cardId,
          item.start_at,
        ]);
        if (!result.rowCount) bad('Cartão não encontrado.', 404);
      } else if (target) {
        const listId = target.listId;
        if (!(await client.query(listAccess, [listId, ownerId])).rowCount) bad('Lista não encontrada.', 404);
        cardId = (
          await client.query<{ id: string }>(
            `INSERT INTO cards(list_id,title,description,due_date,position,schedule_start_at,schedule_end_at,schedule_all_day,schedule_time_zone) VALUES($1,$2,$3,$4,COALESCE((SELECT max(position)+1 FROM cards WHERE list_id=$1),0),$5,$6,$7,$8) RETURNING id`,
            [
              listId,
              !target.title ? 'Novo cartão' : item.title,
              !target.description ? '' : item.description || '',
              item.start_at,
              item.start_at,
              item.end_at,
              item.all_day,
              item.time_zone,
            ],
          )
        ).rows[0].id;
      }
      if (item.external_resource_id) {
        const result = await client.query(
          `UPDATE external_resources SET orbit_entity_type=CASE WHEN $2::uuid IS NULL THEN NULL ELSE 'card' END,
 orbit_entity_id=$2,updated_at=now() WHERE id=$1 AND owner_id=$3`,
          [item.external_resource_id, cardId, ownerId],
        );
        if (!result.rowCount) bad('Recurso externo não encontrado.', 404);
      }
      await client.query('UPDATE calendar_items SET card_id=$2,updated_at=now() WHERE id=$1 AND owner_id=$3', [
        itemId,
        cardId,
        ownerId,
      ]);
      return cardId;
    });
  }
}
