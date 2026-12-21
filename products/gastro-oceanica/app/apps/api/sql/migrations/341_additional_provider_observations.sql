-- Extend the bounded HTTP receipt contract to backup, CI, certificates and product integrations.
ALTER TABLE integration_transport_observations
  DROP CONSTRAINT IF EXISTS integration_transport_observations_component_check,
  ADD CONSTRAINT integration_transport_observations_component_check CHECK (component IN (
    'trello','olx_official','rumo_finance','google_calendar','google_authorization','microsoft_graph','spider','olx_https','olx_browser','olx_session','olx_session_check',
    'dropbox','github','gmail','outlook_mail','webhooks','google_drive','github_actions','gitlab_ci','bamboo','alexa_certificate','meta_whatsapp','usda_fooddata')),
  DROP CONSTRAINT IF EXISTS integration_transport_observations_request_bytes_check,
  ADD CONSTRAINT integration_transport_observations_request_bytes_check CHECK (request_bytes BETWEEN 0 AND 999999999999),
  DROP CONSTRAINT IF EXISTS integration_transport_observations_response_bytes_check,
  ADD CONSTRAINT integration_transport_observations_response_bytes_check CHECK (response_bytes BETWEEN 0 AND 999999999999);
