ALTER TABLE rumo_sale_products ADD COLUMN product_type text;
ALTER TABLE rumo_sale_products ADD COLUMN characteristics text;
ALTER TABLE rumo_sale_products ADD COLUMN original_price_cents integer CHECK (original_price_cents IS NULL OR original_price_cents >= 0);
ALTER TABLE rumo_sale_listings ADD COLUMN external_category text;
ALTER TABLE rumo_sale_listings ADD COLUMN external_attributes jsonb NOT NULL DEFAULT '{}'::jsonb CHECK(jsonb_typeof(external_attributes)='object');
ALTER TABLE rumo_sale_listings ADD COLUMN selected_image_ids uuid[] NOT NULL DEFAULT '{}';
