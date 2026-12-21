CREATE TABLE IF NOT EXISTS provider_process_observations (
  id uuid PRIMARY KEY,
  source text NOT NULL CHECK (source IN ('technical','prompt','assistance')),
  run_id uuid,
  card_id uuid,
  project_id uuid,
  actor_id uuid,
  card_revision bigint CHECK (card_revision >= 0),
  agent text CHECK (length(agent) <= 160),
  model text CHECK (length(model) <= 160),
  effort text CHECK (length(effort) <= 160),
  turn integer CHECK (turn >= 0),
  status text NOT NULL CHECK (status IN ('completed','failed','interrupted')),
  duration_ms integer NOT NULL CHECK (duration_ms BETWEEN 0 AND 1000000000),
  resources jsonb,
  observed_at timestamptz NOT NULL DEFAULT now(),
  CHECK (resources IS NULL OR jsonb_typeof(resources)='object' AND resources->>'source'='linux-command-rusage')
);
CREATE INDEX IF NOT EXISTS provider_process_observations_time_idx ON provider_process_observations(observed_at,id);
CREATE INDEX IF NOT EXISTS provider_process_observations_card_idx ON provider_process_observations(card_id,observed_at);
CREATE INDEX IF NOT EXISTS provider_process_observations_run_idx ON provider_process_observations(run_id,observed_at);
COMMENT ON TABLE provider_process_observations IS 'Content-free resource observations for local provider CLI processes; remote model resource consumption is unknown. Retained for 30 days.';
