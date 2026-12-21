ALTER TABLE provider_process_observations DROP CONSTRAINT IF EXISTS provider_process_observations_source_check;
ALTER TABLE provider_process_observations ADD CONSTRAINT provider_process_observations_source_check CHECK (source IN ('technical','prompt','assistance','interactive'));
ALTER TABLE provider_process_observations DROP CONSTRAINT IF EXISTS provider_process_observations_resources_check;
ALTER TABLE provider_process_observations ADD CONSTRAINT provider_process_observations_resources_check CHECK (
  resources IS NULL OR jsonb_typeof(resources)='object' AND (
    source='interactive' AND resources->>'source'='linux-process-interval' AND resources->>'measurementStatus' IN ('observed','overlap','unavailable','interrupted')
    OR source<>'interactive' AND resources->>'source'='linux-command-rusage'
  ) IS TRUE
);
COMMENT ON TABLE provider_process_observations IS 'Content-free local CLI process and interactive app-server interval observations. Remote inference resources are unknown. Retained for 30 days.';
