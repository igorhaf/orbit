-- Cards reference the existing Rumo listing record; OLX remains an optional adapter.
ALTER TABLE rumo_sale_listings
  ADD COLUMN marketplace_state text NOT NULL DEFAULT 'draft'
  CHECK (marketplace_state IN ('draft','publication_pending','publication_failed','published','negotiation','sold','expired','archived'));

CREATE TABLE rumo_marketplace_card_links (
  card_id uuid PRIMARY KEY REFERENCES cards(id) ON DELETE CASCADE,
  listing_id uuid NOT NULL,
  owner_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT rumo_marketplace_card_links_listing_fk
    FOREIGN KEY (listing_id, owner_id)
    REFERENCES rumo_sale_listings(id, owner_id) ON DELETE CASCADE,
  CONSTRAINT rumo_marketplace_card_links_listing_unique UNIQUE (listing_id)
);

CREATE INDEX rumo_marketplace_card_links_owner_idx
  ON rumo_marketplace_card_links(owner_id, updated_at DESC);
