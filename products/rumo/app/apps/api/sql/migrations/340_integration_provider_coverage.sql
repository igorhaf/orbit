-- Extend transport telemetry to independent integrations without changing existing events.
ALTER TABLE integration_transport_observations
  DROP CONSTRAINT IF EXISTS integration_transport_observations_component_check,
  ADD CONSTRAINT integration_transport_observations_component_check CHECK (component IN (
    'trello','olx_official','rumo_finance','google_calendar','google_authorization','microsoft_graph','spider','olx_https','olx_browser','olx_session','olx_session_check',
    'dropbox','github','gmail','outlook_mail','webhooks'));
