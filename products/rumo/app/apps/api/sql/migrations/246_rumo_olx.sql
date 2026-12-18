-- Private Rumo marketplace data. Does not connect to OLX or migrate external data.
CREATE TABLE rumo_sale_products (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  name text NOT NULL CHECK (length(name) BETWEEN 1 AND 160),
  category text, brand text, model text, condition text, notes text,
  asking_price_cents integer CHECK (asking_price_cents IS NULL OR asking_price_cents >= 0),
  availability text NOT NULL DEFAULT 'available' CHECK (availability IN ('available','reserved','sold','unavailable')),
  created_at timestamptz NOT NULL DEFAULT now(), updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE(id, owner_id)
);
CREATE TABLE rumo_sale_listings (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(), owner_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  product_id uuid NOT NULL, platform text NOT NULL DEFAULT 'olx' CHECK (platform='olx'),
  title text NOT NULL DEFAULT '', description text NOT NULL DEFAULT '',
  price_cents integer CHECK (price_cents IS NULL OR price_cents >= 0),
  local_state text NOT NULL DEFAULT 'draft' CHECK (local_state IN ('draft','incomplete')),
  external_state text, external_id text, external_url text, last_sync timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(), updated_at timestamptz NOT NULL DEFAULT now(),
  FOREIGN KEY(product_id,owner_id) REFERENCES rumo_sale_products(id,owner_id) ON DELETE CASCADE,
  UNIQUE(owner_id,platform,external_id)
);
CREATE INDEX rumo_sale_products_owner_idx ON rumo_sale_products(owner_id,updated_at DESC);
CREATE INDEX rumo_sale_listings_owner_idx ON rumo_sale_listings(owner_id,updated_at DESC);
