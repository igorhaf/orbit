CREATE TABLE codex_reconciliation_runs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  actor_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  environment_id text NOT NULL,
  board_id uuid NOT NULL REFERENCES boards(id) ON DELETE CASCADE,
  request_key uuid NOT NULL,
  prompt_hash text NOT NULL CHECK (length(prompt_hash) = 64),
  status text NOT NULL CHECK (status IN ('applying', 'completed', 'partial', 'failed')),
  result jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE(actor_id, request_key)
);

CREATE INDEX codex_reconciliation_runs_board_recent
  ON codex_reconciliation_runs(actor_id, board_id, updated_at DESC);
