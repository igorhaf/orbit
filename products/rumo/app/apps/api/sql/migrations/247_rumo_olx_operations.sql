-- Local operation ledger. Never stores OAuth access tokens, cookies or raw responses.
CREATE UNIQUE INDEX rumo_sale_listings_id_owner_idx ON rumo_sale_listings(id, owner_id);
CREATE TABLE rumo_sale_operations (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 owner_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
 listing_id uuid NOT NULL,
 request_id uuid NOT NULL,
 kind text NOT NULL CHECK(kind IN ('publish','update','sync')),
 state text NOT NULL DEFAULT 'queued' CHECK(state IN ('queued','running','awaiting_confirmation','intervention','completed','failed','cancelled','inconclusive')),
 attempts integer NOT NULL DEFAULT 0 CHECK(attempts BETWEEN 0 AND 3),
 lease_id uuid, lease_until timestamptz,
 correlation_id text CHECK(correlation_id IS NULL OR length(correlation_id) BETWEEN 1 AND 128),
 error_code text CHECK(error_code IS NULL OR error_code ~ '^[A-Z][A-Z0-9_]{0,63}$'),
 created_at timestamptz NOT NULL DEFAULT now(), started_at timestamptz, finished_at timestamptz, updated_at timestamptz NOT NULL DEFAULT now(),
 FOREIGN KEY(listing_id,owner_id) REFERENCES rumo_sale_listings(id,owner_id) ON DELETE CASCADE,
 UNIQUE(owner_id,request_id),
 CHECK ((state = 'running' AND lease_id IS NOT NULL AND lease_until IS NOT NULL) OR (state <> 'running' AND lease_id IS NULL AND lease_until IS NULL))
);
-- An uncertain operation blocks subsequent writes for this listing until reconciled.
CREATE UNIQUE INDEX rumo_sale_operations_active_listing_idx ON rumo_sale_operations(listing_id) WHERE state IN ('queued','running','awaiting_confirmation','intervention','inconclusive');
CREATE INDEX rumo_sale_operations_queue_idx ON rumo_sale_operations(created_at) WHERE state='queued';
CREATE INDEX rumo_sale_operations_owner_idx ON rumo_sale_operations(owner_id,created_at DESC);
CREATE TABLE rumo_sale_operation_events (
 id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
 operation_id uuid NOT NULL REFERENCES rumo_sale_operations(id) ON DELETE CASCADE,
 state text NOT NULL CHECK(state IN ('queued','running','awaiting_confirmation','intervention','completed','failed','cancelled','inconclusive')),
 error_code text CHECK(error_code IS NULL OR error_code ~ '^[A-Z][A-Z0-9_]{0,63}$'),
 created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX rumo_sale_operation_events_operation_idx ON rumo_sale_operation_events(operation_id,id);
