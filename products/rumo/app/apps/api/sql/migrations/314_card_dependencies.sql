-- Cards owns typed, versioned dependency links. Context links remain independent.
CREATE TABLE IF NOT EXISTS card_dependency_sets (
  card_id uuid PRIMARY KEY REFERENCES cards(id) ON DELETE CASCADE,
  revision integer NOT NULL DEFAULT 0 CHECK (revision >= 0),
  updated_by uuid REFERENCES users(id) ON DELETE SET NULL,
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS card_dependencies (
  card_id uuid NOT NULL REFERENCES card_dependency_sets(card_id) ON DELETE CASCADE,
  depends_on_card_id uuid NOT NULL REFERENCES cards(id) ON DELETE CASCADE,
  kind text NOT NULL CHECK (kind IN ('mandatory', 'contextual', 'informative', 'execution')),
  captured_revision integer NOT NULL CHECK (captured_revision > 0),
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (card_id, depends_on_card_id),
  CHECK (card_id <> depends_on_card_id)
);

CREATE INDEX IF NOT EXISTS card_dependencies_reverse_idx
  ON card_dependencies(depends_on_card_id, card_id);
