CREATE TABLE rumo_olx_settings (
  owner_id uuid PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
  sync_interval_minutes integer NOT NULL DEFAULT 0
    CHECK (sync_interval_minutes = 0 OR sync_interval_minutes BETWEEN 15 AND 10080),
  updated_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE rumo_sale_listings ADD COLUMN scheduled_sync_at timestamptz;
