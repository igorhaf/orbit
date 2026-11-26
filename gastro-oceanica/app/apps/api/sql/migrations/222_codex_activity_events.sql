ALTER TABLE ai_activity_events DROP CONSTRAINT IF EXISTS ai_activity_events_kind_check;
ALTER TABLE ai_activity_events ADD CONSTRAINT ai_activity_events_kind_check CHECK (kind IN ('card','comment','planning','assistant','plugin','codex'));
ALTER TABLE ai_activity_events ADD COLUMN IF NOT EXISTS source_ref text;
CREATE UNIQUE INDEX IF NOT EXISTS ai_activity_events_source_ref_idx ON ai_activity_events(actor_id,source_ref) WHERE source_ref IS NOT NULL;
