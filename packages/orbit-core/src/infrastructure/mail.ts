import type { DatabasePort } from '../database-port';
import type { MailBinding, MailStore } from '../ports/mail';
export class PostgresMailStore implements MailStore {
  constructor(private db: DatabasePort) {}
  connections(ownerId: string, aliases: string[]) {
    return this.db.query<{ id: string }>(
      'SELECT id,plugin_id,display_name,label,status,metadata,created_at FROM integration_connections WHERE owner_id=$1 AND enabled AND plugin_id=ANY($2::text[]) ORDER BY created_at',
      [ownerId, aliases],
    );
  }
  async auditDelivery(ownerId: string, succeeded: boolean) {
    const sql = succeeded
      ? "INSERT INTO access_audit(actor_id,action) VALUES($1,'mail.delivery.succeeded')"
      : "INSERT INTO access_audit(actor_id,action) VALUES($1,'mail.delivery.failed')";
    await this.db.query(sql, [ownerId]);
  }
  activeList(listId: string) {
    return this.db.one<{ board_id: string }>('SELECT board_id FROM lists WHERE id=$1 AND archived_at IS NULL', [
      listId,
    ]);
  }
  link({ ownerId, providerId, connectionId, resource }: MailBinding, cardId: string) {
    return this.db.one(
      `INSERT INTO external_resources(owner_id,plugin_id,connection_id,resource_type,external_id,external_parent_id,url,orbit_entity_type,orbit_entity_id,metadata)
       VALUES($1,$2,$3,$4,$5,$6,$7,'card',$8,$9)
       ON CONFLICT(owner_id,plugin_id,connection_id,resource_type,external_id) DO UPDATE SET orbit_entity_type='card',orbit_entity_id=$8,url=EXCLUDED.url,metadata=EXCLUDED.metadata,updated_at=now() RETURNING *`,
      [
        ownerId,
        providerId,
        connectionId,
        resource.resourceType,
        resource.externalId,
        resource.externalParentId,
        resource.url || null,
        cardId,
        JSON.stringify({
          subject: resource.subject,
          preview: resource.preview,
          sender: resource.sender,
          receivedAt: resource.receivedAt,
        }),
      ],
    );
  }

  async createCard({ ownerId, providerId, connectionId, resource }: MailBinding, listId: string) {
    const client = await this.db.pool.connect();
    try {
      await client.query('BEGIN');
      // Serialize only concurrent conversions of the same external resource.
      const key = JSON.stringify([
        'mail-card',
        ownerId.toLowerCase(),
        providerId,
        connectionId.toLowerCase(),
        resource.resourceType,
        resource.externalId,
      ]);
      await client.query('SELECT pg_advisory_xact_lock(hashtextextended($1,0))', [key]);
      const existing = await client.query(
        "SELECT orbit_entity_id FROM external_resources WHERE owner_id=$1 AND plugin_id=$2 AND connection_id=$3 AND resource_type=$4 AND external_id=$5 AND orbit_entity_type='card'",
        [ownerId, providerId, connectionId, resource.resourceType, resource.externalId],
      );
      if (existing.rows[0]) {
        await client.query('COMMIT');
        return { cardId: existing.rows[0].orbit_entity_id, created: false };
      }
      const card = (
        await client.query(
          'INSERT INTO cards(list_id,title,description,position) VALUES($1,$2,$3,COALESCE((SELECT max(position)+1 FROM cards WHERE list_id=$1),0)) RETURNING id',
          [listId, resource.subject.slice(0, 300), resource.preview.slice(0, 10_000)],
        )
      ).rows[0];
      await client.query(
        `INSERT INTO external_resources(owner_id,plugin_id,connection_id,resource_type,external_id,external_parent_id,url,orbit_entity_type,orbit_entity_id,metadata)
         VALUES($1,$2,$3,$4,$5,$6,$7,'card',$8,$9)`,
        [
          ownerId,
          providerId,
          connectionId,
          resource.resourceType,
          resource.externalId,
          resource.externalParentId,
          resource.url || null,
          card.id,
          JSON.stringify({
            subject: resource.subject,
            preview: resource.preview,
            sender: resource.sender,
            receivedAt: resource.receivedAt,
          }),
        ],
      );
      await client.query('COMMIT');
      return { cardId: card.id, created: true };
    } catch (error) {
      await client.query('ROLLBACK').catch(() => undefined);
      throw error;
    } finally {
      client.release();
    }
  }
}
