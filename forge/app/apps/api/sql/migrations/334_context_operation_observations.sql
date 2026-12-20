CREATE TABLE IF NOT EXISTS context_operation_observations (
  id uuid PRIMARY KEY,
  component text NOT NULL CHECK (component IN ('pcr','ce')),
  project_id uuid NOT NULL,
  queue text CHECK (queue IN ('card_runs','card_ai_runs')),
  card_id uuid,
  run_id uuid,
  card_revision bigint,
  status text NOT NULL CHECK (status IN ('recorded','failed')),
  duration_ms integer NOT NULL CHECK (duration_ms BETWEEN 0 AND 1000000000),
  visible_sources integer CHECK (visible_sources BETWEEN 0 AND 1000000000),
  declared_references integer CHECK (declared_references BETWEEN 0 AND 1000000000),
  observed_at timestamptz NOT NULL DEFAULT now(),
  CHECK ((component='pcr' AND card_id IS NULL AND queue IS NULL AND run_id IS NULL AND card_revision IS NULL AND ((status='recorded' AND visible_sources IS NOT NULL AND declared_references IS NOT NULL) OR (status='failed' AND visible_sources IS NULL AND declared_references IS NULL))) OR (component='ce' AND card_id IS NOT NULL AND queue IS NOT NULL AND visible_sources IS NULL AND declared_references IS NULL))
);
CREATE INDEX IF NOT EXISTS context_operation_observations_time_idx ON context_operation_observations(observed_at,id);
CREATE INDEX IF NOT EXISTS context_operation_observations_card_idx ON context_operation_observations(card_id,observed_at);
CREATE INDEX IF NOT EXISTS context_operation_observations_run_idx ON context_operation_observations(run_id,observed_at);
COMMENT ON TABLE context_operation_observations IS 'Context catalog and resolution activity, identities and numeric metadata only; 30-day rolling retention.';
