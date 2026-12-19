-- Independent operational telemetry, outside business and immutable audit evidence.
CREATE TABLE runtime_resource_samples (
  instance_id uuid NOT NULL,
  bucket timestamptz NOT NULL,
  observed_at timestamptz NOT NULL,
  rss_bytes bigint NOT NULL CHECK (rss_bytes >= 0),
  cpu_micros bigint NOT NULL CHECK (cpu_micros >= 0),
  io_read_bytes bigint CHECK (io_read_bytes >= 0),
  io_write_bytes bigint CHECK (io_write_bytes >= 0),
  db_blocks_read bigint CHECK (db_blocks_read >= 0),
  db_blocks_hit bigint CHECK (db_blocks_hit >= 0),
  db_stats_reset timestamptz,
  PRIMARY KEY (instance_id, bucket),
  CHECK ((io_read_bytes IS NULL) = (io_write_bytes IS NULL)),
  CHECK ((db_blocks_read IS NULL) = (db_blocks_hit IS NULL))
);
CREATE INDEX runtime_resource_samples_observed_idx ON runtime_resource_samples (observed_at);
