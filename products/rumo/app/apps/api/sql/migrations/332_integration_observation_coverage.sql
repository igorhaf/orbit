-- Expand the optional observation contract without rewriting existing receipts.
ALTER TABLE integration_transport_observations
  DROP CONSTRAINT IF EXISTS integration_transport_observations_component_check,
  ADD CONSTRAINT integration_transport_observations_component_check CHECK (component IN (
    'trello','olx_official','rumo_finance','google_calendar','google_authorization','microsoft_graph','spider','olx_https','olx_browser')),
  DROP CONSTRAINT IF EXISTS integration_transport_observations_method_check,
  ADD CONSTRAINT integration_transport_observations_method_check CHECK (method IN ('GET','POST','PUT','DELETE','PATCH','BROWSER')),
  ADD COLUMN IF NOT EXISTS operation_result text;
ALTER TABLE integration_transport_observations
  DROP CONSTRAINT IF EXISTS integration_transport_browser_result_check,
  ADD CONSTRAINT integration_transport_browser_result_check CHECK (
    (component='olx_browser' AND method='BROWSER' AND operation_result IS NOT NULL AND
      operation_result IN ('published','intervention','failed','inconclusive') AND
      status_code IS NULL AND request_bytes IS NULL AND response_bytes IS NULL AND failed=(operation_result<>'published'))
    OR (component<>'olx_browser' AND method<>'BROWSER' AND operation_result IS NULL)
  );

-- One bounded, idempotent report per observed batch of collector losses.
CREATE TABLE IF NOT EXISTS integration_observation_losses (
  id uuid PRIMARY KEY,
  observed_at timestamptz NOT NULL,
  overload_count bigint NOT NULL CHECK (overload_count BETWEEN 0 AND 1000000000),
  invalid_count bigint NOT NULL CHECK (invalid_count BETWEEN 0 AND 1000000000),
  shutdown_count bigint NOT NULL CHECK (shutdown_count BETWEEN 0 AND 1000000000),
  unconfirmed_count bigint NOT NULL CHECK (unconfirmed_count BETWEEN 0 AND 1000000000),
  CHECK (overload_count+invalid_count+shutdown_count+unconfirmed_count>0)
);
CREATE INDEX IF NOT EXISTS integration_observation_losses_time_idx ON integration_observation_losses(observed_at,id);
COMMENT ON TABLE integration_observation_losses IS 'Operational loss reports only, retained for 30 days. Unconfirmed writes may already have reached storage.';
