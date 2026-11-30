ALTER TABLE webhook_events
  ADD COLUMN IF NOT EXISTS event_version integer NOT NULL DEFAULT 1
  CHECK (event_version > 0);
