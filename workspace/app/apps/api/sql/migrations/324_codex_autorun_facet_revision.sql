ALTER TABLE codex_autorun_queue
  ADD COLUMN IF NOT EXISTS development_facet_revision bigint CHECK (development_facet_revision > 0),
  ADD COLUMN IF NOT EXISTS development_facet_captured_at timestamptz;
