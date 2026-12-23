import type { DatabasePort } from '../database-port';
import type { ChatStore, ReplyListing } from '../ports/rumo-olx-chat';
import type { IncomingEvent } from '../domain/rumo-olx-chat';
export class PostgresOlxChat implements ChatStore {
  constructor(private readonly db: DatabasePort) {}
  conversations(owner: string) {
    return this.db.query(
      `SELECT c.id,c.listing_id,c.external_id,c.counterpart,c.last_read_at,c.updated_at,
  (SELECT count(*)::int FROM rumo_olx_messages m WHERE m.owner_id=c.owner_id AND m.conversation_id=c.id AND m.direction='incoming' AND (c.last_read_at IS NULL OR m.created_at>c.last_read_at)) unread
  FROM rumo_olx_conversations c WHERE c.owner_id=$1 ORDER BY c.updated_at DESC LIMIT 200`,
      [owner],
    );
  }
  assistantPendingContacts(owner: string) {
    return this.db.query(
      `SELECT c.id,c.listing_id,c.counterpart,c.updated_at,
 u.unread,u.latest_unread_message,u.latest_unread_at
 FROM rumo_olx_conversations c CROSS JOIN LATERAL (
 SELECT (count(*) OVER ())::int unread,left(m.body,320) latest_unread_message,m.created_at latest_unread_at
 FROM rumo_olx_messages m WHERE m.owner_id=c.owner_id AND m.conversation_id=c.id AND m.direction='incoming'
 AND (c.last_read_at IS NULL OR m.created_at>c.last_read_at)
 ORDER BY m.created_at DESC,m.id DESC LIMIT 1
 ) u WHERE c.owner_id=$1 ORDER BY c.updated_at DESC,c.id LIMIT 30`,
      [owner],
    );
  }
  async messages(owner: string, id: string) {
    return this.db.query(
      'SELECT id,direction,body,status,external_at,created_at FROM rumo_olx_messages WHERE owner_id=$1 AND conversation_id=$2 ORDER BY created_at,id LIMIT 500',
      [owner, id],
    );
  }
  listing(owner: string, id: string) {
    return this.db.one<ReplyListing>(
      'SELECT c.listing_id,p.name product_name,l.title,l.description,l.price_cents FROM rumo_olx_conversations c JOIN rumo_sale_listings l ON l.id=c.listing_id AND l.owner_id=c.owner_id JOIN rumo_sale_products p ON p.id=l.product_id AND p.owner_id=l.owner_id WHERE c.owner_id=$1 AND c.id=$2',
      [owner, id],
    );
  }
  recent(owner: string, id: string) {
    return this.db.query<{ direction: string; body: string }>(
      'SELECT direction,body FROM rumo_olx_messages WHERE owner_id=$1 AND conversation_id=$2 ORDER BY created_at DESC,id DESC LIMIT 20',
      [owner, id],
    );
  }
  draft(owner: string, id: string, text: string) {
    return this.db.one(
      `INSERT INTO rumo_olx_messages(owner_id,conversation_id,direction,body,status) SELECT $1,id,'outgoing',$3,'draft' FROM rumo_olx_conversations WHERE owner_id=$1 AND id=$2 RETURNING id,direction,body,status,created_at`,
      [owner, id, text],
    );
  }
  claim(owner: string, conversation: string, message: string, external: string) {
    return this.db.one<{ chat_id: string; body: string }>(
      `UPDATE rumo_olx_messages m SET status='queued',external_id=$4
 FROM rumo_olx_conversations c WHERE m.id=$1 AND m.owner_id=$2 AND m.conversation_id=$3
 AND c.id=m.conversation_id AND c.owner_id=m.owner_id AND m.direction='outgoing' AND m.status='draft'
 RETURNING m.body,c.external_id chat_id`,
      [message, owner, conversation, external],
    );
  }
  finish(owner: string, conversation: string, message: string, external: string, status: 'sent' | 'inconclusive') {
    return this.db.one(
      `UPDATE rumo_olx_messages SET status=$5,external_at=CASE WHEN $5='sent' THEN now() ELSE external_at END
 WHERE id=$1 AND owner_id=$2 AND conversation_id=$3 AND external_id=$4 AND direction='outgoing' AND status='queued'
 RETURNING id,status,external_at`,
      [message, owner, conversation, external, status],
    );
  }
  reconcile(owner: string, conversation: string, message: string, status: 'sent' | 'failed') {
    return this.db.one(
      "UPDATE rumo_olx_messages SET status=$4,external_at=CASE WHEN $4='sent' THEN COALESCE(external_at,now()) ELSE external_at END WHERE id=$1 AND owner_id=$2 AND conversation_id=$3 AND direction='outgoing' AND status='inconclusive' RETURNING id,status,external_at",
      [message, owner, conversation, status],
    );
  }
  async ingest(owner: string, value: IncomingEvent) {
    const { counterpart, externalAt } = value;
    const client = await this.db.pool.connect();
    try {
      await client.query('BEGIN');
      const conversation = await client.query<{ id: string }>(
        `INSERT INTO rumo_olx_conversations(owner_id,listing_id,external_id,counterpart) SELECT $1,l.id,$3,$4 FROM rumo_sale_listings l WHERE l.owner_id=$1 AND l.platform='olx' AND l.external_id=$2 ON CONFLICT(owner_id,external_id) DO UPDATE SET updated_at=rumo_olx_conversations.updated_at WHERE rumo_olx_conversations.listing_id=EXCLUDED.listing_id RETURNING id`,
        [owner, value.listId, value.chatId, counterpart],
      );
      if (!conversation.rows[0]) {
        await client.query('ROLLBACK');
        return 'unmatched' as const;
      }
      const inserted = await client.query<{ id: string }>(
        `INSERT INTO rumo_olx_messages(owner_id,conversation_id,external_id,direction,body,status,external_at) VALUES($1,$2,$3,'incoming',$4,'received',$5) ON CONFLICT(conversation_id,external_id) DO NOTHING RETURNING id`,
        [owner, conversation.rows[0].id, value.messageId, value.message, externalAt],
      );
      if (inserted.rows[0])
        await client.query(
          'UPDATE rumo_olx_conversations SET updated_at=now(),counterpart=COALESCE($3,counterpart) WHERE id=$1 AND owner_id=$2',
          [conversation.rows[0].id, owner, counterpart],
        );
      await client.query('COMMIT');
      return inserted.rows[0] ? ('inserted' as const) : ('duplicate' as const);
    } catch (error) {
      await client.query('ROLLBACK');
      throw error;
    } finally {
      client.release();
    }
  }
  markRead(owner: string, id: string) {
    return this.db.one(
      'UPDATE rumo_olx_conversations SET last_read_at=now() WHERE owner_id=$1 AND id=$2 RETURNING id,last_read_at',
      [owner, id],
    );
  }
}
