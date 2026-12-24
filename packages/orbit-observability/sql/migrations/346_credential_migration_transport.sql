ALTER TABLE integration_transport_observations
  DROP CONSTRAINT IF EXISTS integration_transport_observations_component_check,
  ADD CONSTRAINT integration_transport_observations_component_check CHECK (component IN (
    'trello','olx_official','rumo_finance','google_calendar','google_authorization','microsoft_graph','spider','olx_https','olx_browser','olx_session','olx_session_check',
    'dropbox','github','gmail','outlook_mail','webhooks','google_drive','github_actions','gitlab_ci','bamboo','alexa_certificate','meta_whatsapp','usda_fooddata',
    'embedding_local','embedding_openai','forge_gateway','workspace_gateway','cloudflare_ready','credential_migration','credential_migration_api'));

ALTER TABLE integration_transport_observations
  DROP CONSTRAINT IF EXISTS integration_transport_operation_check,
  ADD CONSTRAINT integration_transport_operation_check CHECK (operation_id IS NULL OR component IN ('webhooks','credential_migration'));
ALTER TABLE integration_transport_observations
  DROP CONSTRAINT IF EXISTS credential_migration_metadata_check,
  ADD CONSTRAINT credential_migration_metadata_check CHECK (
    component NOT IN ('credential_migration','credential_migration_api') OR
    (method IN ('GET','PATCH') AND request_bytes IS NULL AND response_bytes IS NULL AND decode_cpu_micros IS NULL));
COMMENT ON COLUMN integration_transport_observations.operation_id IS 'Webhook delivery ID or destination receipt UUID returned by the credential migration API.';
