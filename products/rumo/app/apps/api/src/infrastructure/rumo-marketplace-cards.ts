import { MarketplaceError, type ListingSummary, type Negotiation } from '../domain/rumo-marketplace-cards';
import type { MarketplaceStore } from '../ports/rumo-marketplace-cards';
import type { DatabasePort } from '../database-port';
import type { CardsHostAdapter, CardsHostTransaction } from '../plugins/cards-host.contract';
const linkedListing = `SELECT l.id,l.product_id,l.title,l.description,l.price_cents,l.minimum_price_cents,l.effective_price_cents,l.external_category,l.external_attributes,l.selected_image_ids,
          p.condition,l.local_state,l.external_state,l.marketplace_state,l.sync_state,l.external_id,l.external_url,l.last_sync,l.updated_at
       FROM rumo_marketplace_card_links link
       JOIN rumo_sale_listings l ON l.id=link.listing_id AND l.owner_id=link.owner_id
       JOIN rumo_sale_products p ON p.id=l.product_id AND p.owner_id=l.owner_id
       WHERE link.card_id=$1 AND link.owner_id=$2`;
export class PostgresMarketplaceCards implements MarketplaceStore {
  constructor(
    private readonly db: DatabasePort,
    private readonly host: Pick<CardsHostAdapter, 'transaction'>,
  ) {}
  async listings(ownerId: string) {
    return this.db.query<ListingSummary>(
      `SELECT l.id,l.product_id,l.title,l.description,l.price_cents,l.minimum_price_cents,l.effective_price_cents,l.external_category,l.external_attributes,l.selected_image_ids,
          p.condition,l.local_state,l.external_state,l.marketplace_state,l.sync_state,l.external_id,l.external_url,l.last_sync,l.updated_at
       FROM rumo_sale_listings l JOIN rumo_sale_products p ON p.id=l.product_id AND p.owner_id=l.owner_id
       WHERE l.owner_id=$1 ORDER BY l.updated_at DESC LIMIT 200`,
      [ownerId],
    );
  }

  async products(ownerId: string) {
    return this.db.query<{ id: string; name: string; condition: string | null; asking_price_cents: number | null }>(
      `SELECT id,name,condition,asking_price_cents FROM rumo_sale_products
       WHERE owner_id=$1 AND availability IN ('available','reserved')
       ORDER BY updated_at DESC LIMIT 200`,
      [ownerId],
    );
  }
  async create(cardId: string, ownerId: string, productId: string) {
    try {
      await this.host.transaction(async (client: CardsHostTransaction) => {
        const listing = await client.query<ListingSummary>(
          `INSERT INTO rumo_sale_listings(owner_id,product_id,title,description,price_cents,local_state)
         SELECT p.owner_id,p.id,p.name,
           concat_ws(E'\\n',NULLIF(concat_ws(' ',p.brand,p.model),''),NULLIF(p.condition,''),NULLIF(p.notes,'')),
           p.asking_price_cents,'draft'
         FROM rumo_sale_products p WHERE p.id=$1 AND p.owner_id=$2
         RETURNING id,title,price_cents,local_state,external_state,marketplace_state,sync_state,
           external_id,external_url,last_sync,updated_at`,
          [productId, ownerId],
        );
        const created = listing.rows[0];
        if (!created) throw new MarketplaceError('Produto local não encontrado.', 404);
        await client.query('INSERT INTO rumo_marketplace_card_links(card_id,listing_id,owner_id) VALUES($1,$2,$3)', [
          cardId,
          created.id,
          ownerId,
        ]);
        return created;
      });
    } catch (error) {
      if (error instanceof MarketplaceError) throw error;
      if (error && typeof error === 'object' && 'code' in error && error.code === '23505')
        throw new MarketplaceError('O cartão ou produto já está vinculado a outro anúncio.', 409);
      throw error;
    }
  }
  get(cardId: string, ownerId: string) {
    return this.db.one<ListingSummary>(linkedListing, [cardId, ownerId]);
  }
  async productImages(productId: string, ownerId: string) {
    const images = await this.db.query<{
      id: string;
      file_name: string;
      mime_type: string;
      size_bytes: number;
      created_at: Date;
    }>(
      `SELECT i.id,i.file_name,i.mime_type,i.size_bytes,i.created_at FROM rumo_sale_images i
       JOIN rumo_sale_products p ON p.id=i.product_id AND p.owner_id=i.owner_id
       WHERE i.owner_id=$1 AND i.product_id=$2 ORDER BY i.created_at,i.id`,
      [ownerId, productId],
    );
    return images;
  }

  async edit(cardId: string, ownerId: string, expectedId: string, patch: Record<string, unknown>) {
    const mappings: Record<string, string> = {
      title: 'title',
      description: 'description',
      price_cents: 'price_cents',
      minimum_price_cents: 'minimum_price_cents',
      effective_price_cents: 'effective_price_cents',
      external_category: 'external_category',
      external_attributes: 'external_attributes',
      selected_image_ids: 'selected_image_ids',
    };
    await this.host.transaction(async (client: CardsHostTransaction) => {
      const locked = (await client.query<ListingSummary>(linkedListing + ' FOR UPDATE OF link,l,p', [cardId, ownerId]))
        .rows[0];
      if (!locked || locked.id !== expectedId) throw new MarketplaceError('O anúncio mudou. Atualize o cartão.', 409);
      const listing = locked;
      const active = (
        await client.query<{ active: boolean }>(
          `SELECT EXISTS(SELECT 1 FROM rumo_sale_operations WHERE owner_id=$1 AND listing_id=$2
        AND state IN ('queued','running','awaiting_confirmation','intervention','inconclusive')) AS active`,
          [ownerId, listing.id],
        )
      ).rows[0]?.active;
      if (active) throw new MarketplaceError('O anúncio tem uma operação ativa e não pode ser editado.', 409);
      if (Array.isArray(patch.selected_image_ids)) {
        const count =
          (
            await client.query<{ count: number }>(
              `SELECT count(*)::int AS count FROM rumo_sale_images
          WHERE owner_id=$1 AND product_id=$2 AND id=ANY($3::uuid[])`,
              [ownerId, locked.product_id, patch.selected_image_ids],
            )
          ).rows[0]?.count || 0;
        if (count !== patch.selected_image_ids.length)
          throw new MarketplaceError('Uma ou mais fotos não pertencem ao produto deste anúncio.', 400);
      }
      const listingFields = Object.keys(patch).filter((key) => Object.hasOwn(mappings, key));
      const changes: Record<string, { before: unknown; after: unknown }> = {};
      for (const key of listingFields)
        changes[key] = { before: listing[key as keyof ListingSummary] ?? null, after: patch[key] ?? null };
      if (listingFields.length) {
        const assignments = listingFields.map((key, index) => `${mappings[key]}=$${index + 3}`).join(',');
        await client.query(
          `UPDATE rumo_sale_listings SET ${assignments},updated_at=now() WHERE id=$1 AND owner_id=$2`,
          [
            listing.id,
            ownerId,
            ...listingFields.map((key) => (key === 'external_attributes' ? JSON.stringify(patch[key]) : patch[key])),
          ],
        );
      }
      if ('condition' in patch) {
        const product = await client.query(
          `UPDATE rumo_sale_products SET condition=$3,updated_at=now() WHERE id=$1 AND owner_id=$2 RETURNING id`,
          [locked.product_id, ownerId, patch.condition],
        );
        if (product.rows.length === 0) throw new MarketplaceError('Produto do anúncio não encontrado.', 404);
        changes.condition = { before: listing.condition, after: patch.condition };
      }
      await client.query(
        `INSERT INTO rumo_marketplace_card_history(listing_id,card_id,owner_id,actor_id,event_type,changes)
        VALUES($1,$2,$3,$3,'listing_updated',$4::jsonb)`,
        [listing.id, cardId, ownerId, JSON.stringify(changes)],
      );
    });
  }
  async owns(listingId: string, ownerId: string) {
    const owned = await this.db.one('SELECT id FROM rumo_sale_listings WHERE id=$1 AND owner_id=$2', [
      listingId,
      ownerId,
    ]);
    return !!owned;
  }
  async link(cardId: string, listingId: string, ownerId: string) {
    try {
      const saved = await this.db.one(
        `INSERT INTO rumo_marketplace_card_links(card_id,listing_id,owner_id)
         VALUES($1,$2,$3)
         ON CONFLICT(card_id) DO UPDATE SET listing_id=EXCLUDED.listing_id,updated_at=now()
         WHERE rumo_marketplace_card_links.owner_id=EXCLUDED.owner_id
         RETURNING card_id`,
        [cardId, listingId, ownerId],
      );
      return !!saved;
    } catch (error) {
      if (error instanceof MarketplaceError) throw error;
      if (error && typeof error === 'object' && 'code' in error && error.code === '23505')
        throw new MarketplaceError('Este anúncio já está vinculado a outro cartão.', 409);
      throw error;
    }
  }
  async transition(cardId: string, ownerId: string, expectedState: string, nextState: string, listingId: string) {
    const changed = await this.db.one(
      `WITH changed AS (
       UPDATE rumo_sale_listings l SET marketplace_state=$4,updated_at=now()
       FROM (SELECT * FROM rumo_marketplace_card_links WHERE card_id=$1 AND owner_id=$2 AND listing_id=$5 FOR UPDATE) link
       WHERE link.card_id=$1 AND link.owner_id=$2 AND l.id=link.listing_id AND l.owner_id=link.owner_id
         AND l.marketplace_state=$3 RETURNING l.id,l.owner_id,l.marketplace_state
       )
       INSERT INTO rumo_marketplace_card_history(listing_id,card_id,owner_id,actor_id,event_type,from_state,to_state)
       SELECT changed.id,$1,changed.owner_id,$2,'state_transition',$3,changed.marketplace_state FROM changed
       RETURNING id`,
      [cardId, ownerId, expectedState, nextState, listingId],
    );
    return !!changed;
  }
  async history(cardId: string, ownerId: string) {
    return this.db.query(
      `SELECT h.id,h.event_type,h.from_state,h.to_state,h.amount_cents,h.message,h.changes,h.created_at
       FROM rumo_marketplace_card_history h
       JOIN rumo_marketplace_card_links link ON link.listing_id=h.listing_id AND link.card_id=h.card_id AND link.owner_id=h.owner_id
       WHERE h.card_id=$1 AND h.owner_id=$2 ORDER BY h.created_at DESC,h.id DESC LIMIT 100`,
      [cardId, ownerId],
    );
  }

  negotiate(cardId: string, ownerId: string, listingId: string, { kind, amount, message }: Negotiation) {
    return this.db.one(
      `INSERT INTO rumo_marketplace_card_history(listing_id,card_id,owner_id,actor_id,event_type,amount_cents,message)
       SELECT listing_id,card_id,owner_id,owner_id,$4,$5,$6 FROM (SELECT * FROM rumo_marketplace_card_links WHERE listing_id=$1 AND card_id=$2 AND owner_id=$3 FOR UPDATE) link RETURNING id,event_type,amount_cents,message,created_at`,
      [listingId, cardId, ownerId, kind, amount ?? null, message],
    );
  }
  async unlink(cardId: string, ownerId: string) {
    await this.db.query('DELETE FROM rumo_marketplace_card_links WHERE card_id=$1 AND owner_id=$2', [cardId, ownerId]);
  }
}
