import type { Db } from '../db';
import type { CatalogStore, SaleImage } from '../ports/rumo-olx-catalog';
import { productKeys, listingKeys, type ListingSnapshot, type Payload, type Reject } from '../domain/rumo-olx-catalog';
export class PostgresOlxCatalog implements CatalogStore {
  constructor(
    private readonly db: Db,
    private readonly fail: Reject,
  ) {}
  products(owner: string) {
    return this.db.query(
      'SELECT id,name,product_type,category,brand,model,condition,characteristics,notes,postal_code,original_price_cents,asking_price_cents,availability,created_at,updated_at FROM rumo_sale_products WHERE owner_id=$1 ORDER BY updated_at DESC LIMIT 500',
      [owner],
    );
  }
  listings(owner: string) {
    return this.db.query(
      'SELECT id,product_id,platform,title,description,price_cents,external_category,external_attributes,selected_image_ids,local_state,external_state,external_id,external_url,external_snapshot,sync_state,last_sync,created_at,updated_at FROM rumo_sale_listings WHERE owner_id=$1 ORDER BY updated_at DESC LIMIT 500',
      [owner],
    );
  }
  externalListing(owner: string, id: string) {
    return this.db.one(
      'SELECT id FROM rumo_sale_listings WHERE owner_id=$1 AND id=$2 AND external_id IS NOT NULL AND external_url IS NOT NULL',
      [owner, id],
    );
  }
  link(owner: string, listingId: string, externalId: string, externalUrl: string) {
    return this.db.one(
      "UPDATE rumo_sale_listings l SET external_id=$3,external_url=$4,external_state='pending_verification',external_snapshot=NULL,sync_state='unknown',updated_at=now() WHERE l.owner_id=$1 AND l.id=$2 AND l.platform='olx' AND l.external_id IS NULL AND NOT EXISTS(SELECT 1 FROM rumo_sale_listings d WHERE d.owner_id=l.owner_id AND d.platform='olx' AND d.external_id=$3 AND d.id<>l.id) AND NOT EXISTS(SELECT 1 FROM rumo_sale_operations o WHERE o.owner_id=l.owner_id AND o.listing_id=l.id AND o.state IN ('queued','running','awaiting_confirmation','intervention','inconclusive')) RETURNING id,product_id,platform,title,description,price_cents,external_category,external_attributes,selected_image_ids,local_state,external_state,external_id,external_url,external_snapshot,sync_state,created_at,updated_at",
      [owner, listingId, externalId, externalUrl],
    );
  }
  settings(owner: string) {
    return this.db.one<{ sync_interval_minutes: number }>(
      'SELECT sync_interval_minutes FROM rumo_olx_settings WHERE owner_id=$1',
      [owner],
    );
  }
  saveSettings(owner: string, value: number) {
    return this.db.one(
      'INSERT INTO rumo_olx_settings(owner_id,sync_interval_minutes) VALUES($1,$2) ON CONFLICT(owner_id) DO UPDATE SET sync_interval_minutes=$2,updated_at=now() RETURNING sync_interval_minutes',
      [owner, value],
    );
  }
  aiImages(owner: string, id: string) {
    return this.db.query<{ file_name: string; mime_type: string; data: Buffer }>(
      "SELECT file_name,mime_type,data FROM rumo_sale_images WHERE owner_id=$1 AND product_id=$2 AND mime_type IN ('image/jpeg','image/png','image/webp') ORDER BY created_at,id LIMIT 3",
      [owner, id],
    );
  }
  facts(owner: string, id: string) {
    return this.db.one(
      'SELECT name,product_type,category,brand,model,condition,characteristics,notes,asking_price_cents FROM rumo_sale_products WHERE owner_id=$1 AND id=$2',
      [owner, id],
    );
  }
  product(owner: string, productId: string) {
    return this.db.one('SELECT id FROM rumo_sale_products WHERE owner_id=$1 AND id=$2', [owner, productId]);
  }
  observations(owner: string, productId: string) {
    return this.db.query(
      'SELECT id,external_listing_id,source_url,title,price_cents,item_condition,region,observed_at FROM rumo_sale_price_observations WHERE owner_id=$1 AND product_id=$2 ORDER BY observed_at DESC LIMIT 100',
      [owner, productId],
    );
  }
  summary(owner: string, productId: string) {
    return this.db.query<{
      region: string | null;
      count: string;
      minimum: number | null;
      median: number | null;
      maximum: number | null;
      oldest: string | null;
    }>(
      "SELECT o.region,count(*)::text count,min(o.price_cents)::int minimum,percentile_cont(0.5) WITHIN GROUP(ORDER BY o.price_cents)::int median,max(o.price_cents)::int maximum,min(o.observed_at)::text oldest FROM rumo_sale_price_observations o JOIN rumo_sale_products p ON p.id=o.product_id AND p.owner_id=o.owner_id WHERE o.owner_id=$1 AND o.product_id=$2 AND o.observed_at>=now()-interval '90 days' AND (p.condition IS NULL OR o.item_condition IS NULL OR lower(p.condition)=lower(o.item_condition)) AND NOT EXISTS(SELECT 1 FROM rumo_sale_listings l WHERE l.owner_id=o.owner_id AND l.external_id=o.external_listing_id) GROUP BY o.region ORDER BY o.region NULLS LAST",
      [owner, productId],
    );
  }
  addObservation(
    owner: string,
    productId: string,
    externalId: string,
    sourceUrl: string,
    title: string,
    priceCents: number,
    b: Payload,
  ) {
    return this.db.one(
      'INSERT INTO rumo_sale_price_observations(owner_id,product_id,external_listing_id,source_url,title,price_cents,item_condition,region,observed_at) SELECT $1,p.id,$3,$4,$5,$6,$7,$8,COALESCE($9::timestamptz,now()) FROM rumo_sale_products p WHERE p.id=$2 AND p.owner_id=$1 ON CONFLICT(owner_id,product_id,source_url) DO NOTHING RETURNING id,external_listing_id,source_url,title,price_cents,item_condition,region,observed_at',
      [
        owner,
        productId,
        externalId,
        sourceUrl,
        title,
        priceCents,
        b.item_condition ?? null,
        b.region ?? null,
        b.observed_at ?? null,
      ],
    );
  }
  deleteObservation(owner: string, observationId: string) {
    return this.db.one('DELETE FROM rumo_sale_price_observations WHERE owner_id=$1 AND id=$2 RETURNING id', [
      owner,
      observationId,
    ]);
  }
  overview(owner: string) {
    return this.db.one<{
      products: string;
      drafts: string;
      published: string;
      sold: string;
      conversations: string;
      unread: string;
      operations_pending: string;
      operations_failed: string;
      last_sync: string | null;
    }>(
      `SELECT
   (SELECT count(*) FROM rumo_sale_products WHERE owner_id=$1) products,
   (SELECT count(*) FROM rumo_sale_listings WHERE owner_id=$1 AND local_state IN ('draft','incomplete')) drafts,
   (SELECT count(*) FROM rumo_sale_listings WHERE owner_id=$1 AND external_state='published') published,
   (SELECT count(*) FROM rumo_sale_products WHERE owner_id=$1 AND availability='sold') sold,
   (SELECT count(*) FROM rumo_olx_conversations WHERE owner_id=$1) conversations,
   (SELECT count(*) FROM rumo_olx_messages m JOIN rumo_olx_conversations c ON c.id=m.conversation_id AND c.owner_id=m.owner_id WHERE m.owner_id=$1 AND m.direction='incoming' AND (c.last_read_at IS NULL OR m.created_at>c.last_read_at)) unread,
   (SELECT count(*) FROM rumo_sale_operations WHERE owner_id=$1 AND state IN ('queued','running','awaiting_confirmation')) operations_pending,
   (SELECT count(*) FROM rumo_sale_operations WHERE owner_id=$1 AND state IN ('intervention','failed','inconclusive')) operations_failed,
   (SELECT max(last_sync) FROM rumo_sale_listings WHERE owner_id=$1) last_sync`,
      [owner],
    );
  }
  images(owner: string, productId: string) {
    return this.db.query(
      'SELECT id,file_name,mime_type,size_bytes,created_at FROM rumo_sale_images WHERE owner_id=$1 AND product_id=$2 ORDER BY created_at,id',
      [owner, productId],
    );
  }
  image(owner: string, id: string) {
    return this.db.one<{ id: string; file_name: string; mime_type: string; data: Buffer }>(
      'SELECT id,file_name,mime_type,data FROM rumo_sale_images WHERE owner_id=$1 AND id=$2',
      [owner, id],
    );
  }
  deleteImage(owner: string, id: string) {
    return this.db.one(
      `DELETE FROM rumo_sale_images i WHERE i.owner_id=$1 AND i.id=$2 AND NOT EXISTS(SELECT 1 FROM rumo_sale_listings l JOIN rumo_sale_operations o ON o.listing_id=l.id WHERE l.owner_id=$1 AND l.product_id=i.product_id AND i.id=ANY(l.selected_image_ids) AND o.state IN ('queued','running','awaiting_confirmation','intervention','inconclusive')) RETURNING i.id`,
      [owner, id],
    );
  }
  createProduct(owner: string, b: Payload) {
    const fields = Object.keys(b);
    const allowed: readonly string[] = productKeys;
    if (!fields.length || fields.some((field) => !allowed.includes(field))) return this.fail('Campo não permitido.');
    return this.db.one(
      `INSERT INTO rumo_sale_products(owner_id,${fields.join(',')}) VALUES ($1,${fields.map((_, i) => '$' + (i + 2)).join(',')}) RETURNING id,name,product_type,category,brand,model,condition,characteristics,notes,postal_code,original_price_cents,asking_price_cents,availability,created_at,updated_at`,
      [owner, ...fields.map((k) => b[k])],
    );
  }
  updateProduct(owner: string, id: string, b: Payload) {
    const fields = Object.keys(b);
    const allowed: readonly string[] = productKeys;
    if (!fields.length || fields.some((field) => !allowed.includes(field))) return this.fail('Campo não permitido.');
    return this.db.one(
      `UPDATE rumo_sale_products SET ${fields.map((k, i) => `${k}=$${i + 3}`).join(',')},updated_at=now() WHERE owner_id=$1 AND id=$2 AND NOT EXISTS(SELECT 1 FROM rumo_sale_listings l JOIN rumo_sale_operations o ON o.listing_id=l.id WHERE l.owner_id=$1 AND l.product_id=$2 AND o.state IN ('queued','running','awaiting_confirmation','intervention','inconclusive')) RETURNING id,name,product_type,category,brand,model,condition,characteristics,notes,postal_code,original_price_cents,asking_price_cents,availability,created_at,updated_at`,
      [owner, id, ...fields.map((k) => b[k])],
    );
  }
  createListing(owner: string, b: Payload) {
    const fields = Object.keys(b);
    const allowed: readonly string[] = listingKeys;
    if (!fields.length || fields.some((field) => !allowed.includes(field))) return this.fail('Campo não permitido.');
    return this.db.one(
      `INSERT INTO rumo_sale_listings(owner_id,${fields.join(',')}) SELECT $1,${fields.map((_, i) => '$' + (i + 2)).join(',')} WHERE EXISTS(SELECT 1 FROM rumo_sale_products WHERE id=$${fields.indexOf('product_id') + 2} AND owner_id=$1) RETURNING id,product_id,platform,title,description,price_cents,external_category,external_attributes,selected_image_ids,local_state,external_state,external_id,external_url,last_sync,created_at,updated_at`,
      [owner, ...fields.map((k) => b[k])],
    );
  }
  updateListing(owner: string, id: string, b: Payload) {
    const fields = Object.keys(b);
    const allowed: readonly string[] = listingKeys;
    if (!fields.length || fields.some((field) => !allowed.includes(field))) return this.fail('Campo não permitido.');
    return this.db.one(
      `UPDATE rumo_sale_listings SET ${fields.map((k, i) => `${k}=$${i + 3}`).join(',')},updated_at=now() WHERE owner_id=$1 AND id=$2 AND NOT EXISTS(SELECT 1 FROM rumo_sale_operations o WHERE o.owner_id=$1 AND o.listing_id=$2 AND o.state IN ('queued','running','awaiting_confirmation','intervention','inconclusive')) ${'product_id' in b ? `AND EXISTS(SELECT 1 FROM rumo_sale_products WHERE id=$${fields.indexOf('product_id') + 3} AND owner_id=$1)` : ''} RETURNING id,product_id,platform,title,description,price_cents,external_category,external_attributes,selected_image_ids,local_state,external_state,external_id,external_url,last_sync,created_at,updated_at`,
      [owner, id, ...fields.map((k) => b[k])],
    );
  }
  readiness(owner: string, id: string) {
    return this.db.one<ListingSnapshot>(
      'SELECT l.id,l.title,l.description,l.price_cents,l.external_category,l.selected_image_ids,p.availability,stats.image_count,stats.image_bytes,stats.image_max_bytes FROM rumo_sale_listings l JOIN rumo_sale_products p ON p.id=l.product_id AND p.owner_id=l.owner_id CROSS JOIN LATERAL ( SELECT count(*)::int image_count,COALESCE(sum(i.size_bytes),0)::int image_bytes,COALESCE(max(i.size_bytes),0)::int image_max_bytes FROM rumo_sale_images i WHERE i.owner_id=l.owner_id AND i.product_id=l.product_id AND i.id=ANY(l.selected_image_ids) ) stats WHERE l.owner_id=$1 AND l.id=$2',
      [owner, id],
    );
  }
  async addImage(owner: string, productId: string, file: SaleImage) {
    const client = await this.db.pool.connect();
    try {
      await client.query('BEGIN');
      const product = await client.query('SELECT id FROM rumo_sale_products WHERE id=$1 AND owner_id=$2 FOR UPDATE', [
        productId,
        owner,
      ]);
      if (!product.rowCount) this.fail('Produto não encontrado.', 404);
      const count = await client.query<{ count: string }>(
        'SELECT count(*)::text count FROM rumo_sale_images WHERE owner_id=$1 AND product_id=$2',
        [owner, productId],
      );
      if (Number(count.rows[0].count) >= 20) this.fail('O produto aceita até 20 imagens.', 409);
      const result = await client.query(
        'INSERT INTO rumo_sale_images(owner_id,product_id,file_name,mime_type,size_bytes,data,sha256) VALUES($1,$2,$3,$4,$5,$6,$7) ON CONFLICT(product_id,sha256) DO NOTHING RETURNING id,file_name,mime_type,size_bytes,created_at',
        [owner, productId, file.file_name, file.mime_type, file.size_bytes, file.data, file.sha256],
      );
      if (!result.rowCount) this.fail('Esta imagem já foi adicionada.', 409);
      await client.query('COMMIT');
      return result.rows[0];
    } catch (error) {
      await client.query('ROLLBACK');
      throw error;
    } finally {
      client.release();
    }
  }
}
