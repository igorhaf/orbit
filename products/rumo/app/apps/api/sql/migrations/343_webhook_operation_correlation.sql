-- Capture the local webhook delivery identity from the worker claim.
-- Existing uncorrelated attempts remain unknown and retain their receipt IDs.
ALTER TABLE integration_transport_observations ADD COLUMN IF NOT EXISTS operation_id uuid;
ALTER TABLE integration_transport_observations
  ADD CONSTRAINT integration_transport_operation_check CHECK (operation_id IS NULL OR component='webhooks');
CREATE UNIQUE INDEX IF NOT EXISTS integration_transport_webhook_attempt_idx
  ON integration_transport_observations(operation_id,attempt) WHERE operation_id IS NOT NULL AND component='webhooks';
COMMENT ON COLUMN integration_transport_observations.operation_id IS 'Local webhook delivery ID from the worker claim; NULL for legacy or uncorrelated attempts. Product scope is the isolated runtime database.';
