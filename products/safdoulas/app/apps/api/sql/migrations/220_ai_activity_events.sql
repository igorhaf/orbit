CREATE TABLE IF NOT EXISTS ai_activity_events (
  id uuid PRIMARY KEY,
  actor_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  kind text NOT NULL CHECK (kind IN ('card','comment','planning','assistant','plugin')),
  title text NOT NULL CHECK (length(title) BETWEEN 1 AND 160),
  project_id uuid,
  card_id uuid,
  status text NOT NULL CHECK (status IN ('running','success','error')),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS ai_activity_events_actor_updated_idx ON ai_activity_events(actor_id,updated_at DESC);
