ALTER TABLE rumo_sale_listings
  ADD COLUMN minimum_price_cents integer CHECK (minimum_price_cents IS NULL OR minimum_price_cents >= 0),
  ADD COLUMN effective_price_cents integer CHECK (effective_price_cents IS NULL OR effective_price_cents >= 0);
