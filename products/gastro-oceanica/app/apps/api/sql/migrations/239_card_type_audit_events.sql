CREATE TABLE card_type_audit_events (
  id bigserial PRIMARY KEY,
  card_id uuid NOT NULL,
  card_revision bigint NOT NULL CHECK (card_revision > 0),
  board_id uuid NOT NULL,
  context_hash text NOT NULL CHECK (context_hash ~ '^[0-9a-f]{64}$'),
  current_type_id text,
  status text NOT NULL CHECK (status IN ('consistent','mismatch','mixed','uncertain','resolved')),
  suggested_type_id text CHECK (suggested_type_id IS NULL OR suggested_type_id IN ('software-development','business-management')),
  reason text NOT NULL CHECK (length(trim(reason)) BETWEEN 1 AND 500),
  event text NOT NULL CHECK (event IN ('audited','resolved')),
  actor_id uuid NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  CHECK ((event = 'resolved') = (status = 'resolved'))
);
CREATE INDEX card_type_audit_events_lookup ON card_type_audit_events (board_id, card_id, id DESC);
CREATE FUNCTION card_type_audit_events_append_only() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN RAISE EXCEPTION 'card_type_audit_events is append-only'; END;
$$;
CREATE TRIGGER card_type_audit_events_immutable BEFORE UPDATE OR DELETE ON card_type_audit_events
FOR EACH ROW EXECUTE FUNCTION card_type_audit_events_append_only();
