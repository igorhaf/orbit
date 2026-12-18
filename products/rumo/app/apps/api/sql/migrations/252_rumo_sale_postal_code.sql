-- Optional location detail scoped to the Rumo product owner.
ALTER TABLE rumo_sale_products
  ADD COLUMN postal_code text CHECK (postal_code IS NULL OR postal_code ~ '^[0-9]{8}$');
