-- Operational metadata only. Never retain request URLs, headers, bodies or credentials.
CREATE TABLE IF NOT EXISTS integration_transport_observations (
  id uuid PRIMARY KEY,
  component text NOT NULL CHECK (component IN ('trello','olx_official','rumo_finance')),
  method text NOT NULL CHECK (method IN ('GET','POST','PUT','DELETE','PATCH')),
  attempt integer NOT NULL CHECK (attempt BETWEEN 1 AND 100),
  observed_at timestamptz NOT NULL,
  duration_ms integer NOT NULL CHECK (duration_ms BETWEEN 0 AND 1000000000),
  status_code integer CHECK (status_code BETWEEN 100 AND 599),
  request_bytes bigint CHECK (request_bytes BETWEEN 0 AND 1000000000),
  response_bytes bigint CHECK (response_bytes BETWEEN 0 AND 1000000000),
  failed boolean NOT NULL
);
CREATE INDEX IF NOT EXISTS integration_transport_observations_time_idx
  ON integration_transport_observations(observed_at,id);
CREATE INDEX IF NOT EXISTS integration_transport_observations_component_idx
  ON integration_transport_observations(component,observed_at);
COMMENT ON TABLE integration_transport_observations IS 'Transport attempt metadata, 30-day rolling retention; no provider content or identity.';
