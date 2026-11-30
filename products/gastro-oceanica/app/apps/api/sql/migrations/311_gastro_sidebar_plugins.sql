INSERT INTO plugin_settings(plugin_id,enabled)
VALUES ('gastro-recent-records',true),('gastro-upcoming-appointments',true)
ON CONFLICT(plugin_id) DO NOTHING;

INSERT INTO plugin_installations(plugin_id,installed)
VALUES ('gastro-recent-records',true),('gastro-upcoming-appointments',true)
ON CONFLICT(plugin_id) DO NOTHING;
