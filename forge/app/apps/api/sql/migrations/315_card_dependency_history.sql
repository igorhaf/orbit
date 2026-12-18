-- Immutable snapshots of each committed Cards dependency-set revision.
CREATE TABLE IF NOT EXISTS card_dependency_history (
  card_id uuid NOT NULL REFERENCES cards(id) ON DELETE CASCADE,
  revision integer NOT NULL CHECK (revision > 0),
  card_revision integer NOT NULL CHECK (card_revision > 0),
  links jsonb NOT NULL CHECK (jsonb_typeof(links) = 'array'),
  updated_by uuid REFERENCES users(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (card_id, revision)
);
