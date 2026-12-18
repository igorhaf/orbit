CREATE TABLE rumo_sale_images (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 owner_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
 product_id uuid NOT NULL,
 file_name text NOT NULL,
 mime_type text NOT NULL CHECK (mime_type IN ('image/jpeg','image/png','image/webp')),
 size_bytes integer NOT NULL CHECK (size_bytes > 0 AND size_bytes <= 8388608),
 data bytea NOT NULL,
 sha256 text NOT NULL,
 created_at timestamptz NOT NULL DEFAULT now(),
 FOREIGN KEY (product_id,owner_id) REFERENCES rumo_sale_products(id,owner_id) ON DELETE CASCADE,
 UNIQUE (product_id,sha256)
);
CREATE INDEX rumo_sale_images_owner_product_idx ON rumo_sale_images(owner_id,product_id,created_at);
