ALTER TABLE ai_activity_events
  ADD COLUMN IF NOT EXISTS provider_input_tokens bigint,
  ADD COLUMN IF NOT EXISTS provider_cached_input_tokens bigint,
  ADD COLUMN IF NOT EXISTS provider_output_tokens bigint,
  ADD COLUMN IF NOT EXISTS provider_total_tokens bigint;
