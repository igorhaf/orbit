ALTER TABLE codex_autorun_queue
  ADD COLUMN IF NOT EXISTS run_id uuid REFERENCES card_runs(id),
  ADD COLUMN IF NOT EXISTS error_stage text,
  ADD COLUMN IF NOT EXISTS error text,
  ADD COLUMN IF NOT EXISTS updated_at timestamptz NOT NULL DEFAULT now();
CREATE INDEX IF NOT EXISTS codex_autorun_queue_pending_idx ON codex_autorun_queue(status, created_at) WHERE status IN ('queued','running');
