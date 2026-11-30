ALTER TABLE gastro_inventory_products
  ADD COLUMN minimum integer NOT NULL DEFAULT 0 CHECK (minimum >= 0);
