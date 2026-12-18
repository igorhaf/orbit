-- Idempotency ledger for explicit completion of recurring Rumo task cards.
CREATE TABLE rumo_task_occurrences (
  source_card_id uuid NOT NULL REFERENCES cards(id) ON DELETE CASCADE,
  source_card_revision integer NOT NULL CHECK (source_card_revision >= 1),
  next_due_at timestamptz,
  generated_card_id uuid REFERENCES cards(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (source_card_id, source_card_revision),
  UNIQUE (generated_card_id)
);
CREATE INDEX rumo_task_occurrences_generated_idx
  ON rumo_task_occurrences(generated_card_id) WHERE generated_card_id IS NOT NULL;
