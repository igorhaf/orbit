-- An append-only succession ledger. IDs intentionally survive permanent Card deletion;
-- API reads disclose the other endpoint only while the actor can still read that Card.
CREATE TABLE IF NOT EXISTS card_successions (
  predecessor_id uuid PRIMARY KEY,
  successor_id uuid NOT NULL UNIQUE,
  predecessor_revision integer NOT NULL CHECK (predecessor_revision > 0),
  successor_revision integer NOT NULL CHECK (successor_revision > 0),
  reason text NOT NULL CHECK (length(btrim(reason)) BETWEEN 1 AND 4000),
  created_by uuid REFERENCES users(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  CHECK (predecessor_id <> successor_id)
);

CREATE OR REPLACE FUNCTION orbit_reject_card_succession_mutation()
RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  RAISE EXCEPTION 'Card succession history is immutable' USING ERRCODE = '23514';
END;
$$;

CREATE TRIGGER orbit_card_succession_immutable
BEFORE UPDATE OR DELETE ON card_successions
FOR EACH ROW EXECUTE FUNCTION orbit_reject_card_succession_mutation();
