-- Public OLX reads are stored separately from user-authored listing fields.
ALTER TABLE rumo_sale_listings
  ADD COLUMN external_snapshot jsonb,
  ADD COLUMN sync_state text NOT NULL DEFAULT 'unknown'
    CHECK (sync_state IN ('unknown','partial','in_sync','divergent'));

ALTER TABLE rumo_sale_listings
  ADD CONSTRAINT rumo_sale_listings_external_snapshot_object
    CHECK (external_snapshot IS NULL OR jsonb_typeof(external_snapshot) = 'object');
