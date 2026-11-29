CREATE TABLE IF NOT EXISTS workspace_codex_runs (
  source_run_id uuid PRIMARY KEY,
  source_runtime text NOT NULL CHECK (source_runtime = 'prod'),
  source_card_id uuid NOT NULL,
  source_project_id uuid NOT NULL,
  actor_id uuid NOT NULL,
  forge_project_id uuid NOT NULL,
  card_revision integer NOT NULL CHECK (card_revision > 0),
  context_manifest_id uuid NOT NULL,
  context_manifest_hash char(64) NOT NULL,
  prompt_hash char(64) NOT NULL,
  dispatch_digest char(64) NOT NULL,
  input jsonb NOT NULL,
  status text NOT NULL DEFAULT 'queued' CHECK (status IN ('queued','running','success','failed','cancelled')),
  stage text NOT NULL DEFAULT 'queued',
  output jsonb,
  error text,
  cancel_requested boolean NOT NULL DEFAULT false,
  worker_id text,
  created_at timestamptz NOT NULL DEFAULT now(),
  started_at timestamptz,
  heartbeat_at timestamptz,
  finished_at timestamptz
);

CREATE INDEX IF NOT EXISTS workspace_codex_runs_queue
  ON workspace_codex_runs (created_at) WHERE status = 'queued';
CREATE INDEX IF NOT EXISTS workspace_codex_runs_actor_history
  ON workspace_codex_runs (actor_id, created_at DESC);

CREATE TABLE IF NOT EXISTS workspace_codex_run_logs (
  id bigserial PRIMARY KEY,
  source_run_id uuid NOT NULL REFERENCES workspace_codex_runs(source_run_id) ON DELETE CASCADE,
  stage text NOT NULL,
  message text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS workspace_codex_run_logs_run
  ON workspace_codex_run_logs (source_run_id, id);
