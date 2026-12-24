-- Each signed HTTP request has a distinct receipt. Run IDs can span many requests.
ALTER TABLE integration_transport_observations ADD COLUMN IF NOT EXISTS gateway_run_id uuid;
ALTER TABLE integration_transport_observations ADD CONSTRAINT integration_transport_gateway_run_check
  CHECK (gateway_run_id IS NULL OR (component IN ('forge_gateway','workspace_gateway') AND method='POST'));
