CREATE TABLE IF NOT EXISTS plugin_operation_observations (
  id uuid PRIMARY KEY,
  plugin_id text NOT NULL CHECK (length(plugin_id) BETWEEN 1 AND 80 AND plugin_id ~ '^[a-z][a-z0-9]*([._-][a-z0-9]+)*$'),
  action_id text NOT NULL CHECK (length(action_id) BETWEEN 1 AND 80 AND action_id ~ '^[a-z][a-z0-9]*([._-][a-z0-9]+)*$'),
  project_id uuid,
  card_id uuid,
  run_id uuid,
  invoked boolean NOT NULL,
  status text NOT NULL CHECK (status IN ('recorded','failed','blocked','cancelled')),
  duration_ms integer NOT NULL CHECK (duration_ms BETWEEN 0 AND 1000000000),
  observed_at timestamptz NOT NULL DEFAULT now(),
  CHECK ((status IN ('recorded','failed') AND invoked) OR (status='blocked' AND NOT invoked) OR status='cancelled')
);
CREATE INDEX IF NOT EXISTS plugin_operation_observations_time_idx ON plugin_operation_observations(observed_at,id);
CREATE INDEX IF NOT EXISTS plugin_operation_observations_card_idx ON plugin_operation_observations(card_id,observed_at);
CREATE INDEX IF NOT EXISTS plugin_operation_observations_run_idx ON plugin_operation_observations(run_id,observed_at);
COMMENT ON TABLE plugin_operation_observations IS 'Plugin registry action outcomes; registered identifiers and operational metadata only, retained for 30 days.';
