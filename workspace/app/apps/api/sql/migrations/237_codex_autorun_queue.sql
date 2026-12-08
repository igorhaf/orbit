CREATE TABLE IF NOT EXISTS codex_autorun_queue (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  card_id uuid NOT NULL REFERENCES cards(id) ON DELETE CASCADE,
  card_revision integer NOT NULL CHECK (card_revision > 0),
  status text NOT NULL DEFAULT 'queued' CHECK (status IN ('queued','running','success','failed','cancelled')),
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (user_id, card_id, card_revision)
);
CREATE INDEX IF NOT EXISTS codex_autorun_queue_user_idx ON codex_autorun_queue(user_id, created_at);
