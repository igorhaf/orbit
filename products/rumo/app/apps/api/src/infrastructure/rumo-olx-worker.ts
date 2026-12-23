import type { Db } from '../db';
import { decryptVaultPayload } from '../vault-crypto';
import type { ClaimedOperation, Listing, OlxWorkerStore } from '../ports/rumo-olx-worker';
export class PostgresOlxWorkerStore implements OlxWorkerStore {
  constructor(private readonly db: Db) {}
  async enqueueScheduledSyncs() {
    await this.db.query(`WITH due AS (
   SELECT l.id,l.owner_id,s.sync_interval_minutes FROM rumo_sale_listings l JOIN rumo_olx_settings s ON s.owner_id=l.owner_id
   WHERE s.sync_interval_minutes>=15 AND l.external_id IS NOT NULL AND l.external_url IS NOT NULL
    AND COALESCE(l.last_sync,l.created_at)<=now()-(s.sync_interval_minutes*interval '1 minute')
    AND (l.scheduled_sync_at IS NULL OR l.scheduled_sync_at<=now()-(s.sync_interval_minutes*interval '1 minute'))
    AND NOT EXISTS(SELECT 1 FROM rumo_sale_operations o WHERE o.listing_id=l.id AND o.owner_id=l.owner_id AND o.state IN ('queued','running','awaiting_confirmation','intervention','inconclusive'))
   ORDER BY COALESCE(l.last_sync,l.created_at),l.id LIMIT 20 FOR UPDATE OF l SKIP LOCKED
  ), created AS (
   INSERT INTO rumo_sale_operations(owner_id,listing_id,request_id,kind)
   SELECT owner_id,id,gen_random_uuid(),'sync' FROM due WHERE true
   ON CONFLICT DO NOTHING RETURNING id,listing_id,owner_id,state
  ), marked AS (
   UPDATE rumo_sale_listings l SET scheduled_sync_at=now() FROM created c WHERE l.id=c.listing_id AND l.owner_id=c.owner_id RETURNING l.id
  ), event AS (INSERT INTO rumo_sale_operation_events(operation_id,state) SELECT id,state FROM created)
  SELECT id FROM created`);
  }

  async listing(operation: ClaimedOperation) {
    return this.db.one<Listing>(
      'SELECT l.id,l.product_id,l.title,l.description,l.price_cents,l.external_category,l.external_attributes,l.selected_image_ids,l.local_state,l.external_state,l.external_id,l.external_url,p.availability FROM rumo_sale_listings l JOIN rumo_sale_products p ON p.id=l.product_id AND p.owner_id=l.owner_id WHERE l.id=$1 AND l.owner_id=$2',
      [operation.listing_id, operation.owner_id],
    );
  }
  async session(owner: string): ReturnType<OlxWorkerStore['session']> {
    const entry = await this.db.one<{ encrypted_state: string | null; state: string }>(
      'SELECT encrypted_state,state FROM rumo_olx_sessions WHERE owner_id=$1',
      [owner],
    );

    if (!entry?.encrypted_state || entry.state !== 'valid') return { state: 'required' };
    try {
      return { state: 'valid', value: decryptVaultPayload(entry.encrypted_state) };
    } catch {
      return { state: 'unavailable' };
    }
  }
}
