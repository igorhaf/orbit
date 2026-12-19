CREATE TABLE IF NOT EXISTS context_retrieval_observations (
  id uuid PRIMARY KEY,
  queue text NOT NULL CHECK (queue IN ('card_runs','card_ai_runs')),
  run_id uuid,
  card_id uuid NOT NULL,
  project_id uuid NOT NULL,
  card_revision bigint,
  component text NOT NULL CHECK (component IN ('lexical','semantic')),
  purpose text NOT NULL CHECK (purpose IN ('initial','dynamic','compaction')),
  model text,
  status text NOT NULL CHECK (status IN ('recorded','error','unavailable')),
  duration_ms integer NOT NULL CHECK (duration_ms >= 0),
  counters jsonb NOT NULL CHECK (jsonb_typeof(counters)='object'),
  observed_at timestamptz NOT NULL DEFAULT now(),
  CHECK ((component='lexical' AND model IS NULL) OR (component='semantic' AND model IS NOT NULL))
);
CREATE INDEX IF NOT EXISTS context_retrieval_observations_time_idx ON context_retrieval_observations(observed_at,id);
CREATE INDEX IF NOT EXISTS context_retrieval_observations_card_idx ON context_retrieval_observations(card_id,observed_at);
CREATE INDEX IF NOT EXISTS context_retrieval_observations_run_idx ON context_retrieval_observations(run_id,observed_at);
COMMENT ON TABLE context_retrieval_observations IS 'Operational counters only; separated from deterministic context manifests; 30-day rolling retention.';
