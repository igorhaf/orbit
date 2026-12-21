-- Extend HTTP telemetry to authorized semantic providers, run gateways and readiness probes.
ALTER TABLE integration_transport_observations
  DROP CONSTRAINT IF EXISTS integration_transport_observations_component_check,
  ADD CONSTRAINT integration_transport_observations_component_check CHECK (component IN (
    'trello','olx_official','rumo_finance','google_calendar','google_authorization','microsoft_graph','spider','olx_https','olx_browser','olx_session','olx_session_check',
    'dropbox','github','gmail','outlook_mail','webhooks','google_drive','github_actions','gitlab_ci','bamboo','alexa_certificate','meta_whatsapp','usda_fooddata',
    'embedding_local','embedding_openai','forge_gateway','workspace_gateway','cloudflare_ready'));
