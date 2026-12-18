CREATE TABLE rumo_sale_price_observations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  product_id uuid NOT NULL,
  external_listing_id text NOT NULL CHECK (external_listing_id ~ '^[0-9]{1,32}$'),
  source_url text NOT NULL CHECK (length(source_url) BETWEEN 1 AND 2048),
  title text NOT NULL CHECK (length(title) BETWEEN 1 AND 300),
  price_cents integer NOT NULL CHECK (price_cents > 0),
  item_condition text,
  region text,
  observed_at timestamptz NOT NULL DEFAULT now(),
  created_at timestamptz NOT NULL DEFAULT now(),
  FOREIGN KEY(product_id,owner_id) REFERENCES rumo_sale_products(id,owner_id) ON DELETE CASCADE,
  UNIQUE(owner_id,product_id,source_url)
);

CREATE INDEX rumo_sale_price_observations_recent_idx
  ON rumo_sale_price_observations(owner_id,product_id,observed_at DESC);
