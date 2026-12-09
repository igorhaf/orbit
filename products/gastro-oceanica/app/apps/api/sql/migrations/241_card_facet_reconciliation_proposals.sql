CREATE TABLE card_facet_proposals (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  card_id uuid NOT NULL REFERENCES cards(id),
  actor_id uuid NOT NULL REFERENCES users(id),
  source_facet text NOT NULL CHECK (source_facet IN ('management', 'development')),
  destination_facet text NOT NULL CHECK (destination_facet IN ('management', 'development') AND destination_facet <> source_facet),
  source_revision bigint NOT NULL CHECK (source_revision >= 0),
  destination_revision bigint NOT NULL CHECK (destination_revision >= 0),
  source_hash text NOT NULL CHECK (source_hash ~ '^[a-f0-9]{64}$'),
  destination_hash text NOT NULL CHECK (destination_hash ~ '^[a-f0-9]{64}$'),
  proposal jsonb NOT NULL CHECK (jsonb_typeof(proposal) = 'object' AND octet_length(proposal::text) <= 65536),
  request_key text NOT NULL CHECK (length(btrim(request_key)) BETWEEN 1 AND 200),
  state text NOT NULL DEFAULT 'proposed' CHECK (state IN ('proposed', 'accepted', 'rejected', 'obsolete')),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (card_id, actor_id, request_key)
);
CREATE TABLE card_facet_proposal_events (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  proposal_id uuid NOT NULL REFERENCES card_facet_proposals(id),
  actor_id uuid NOT NULL REFERENCES users(id),
  from_state text CHECK (from_state IN ('proposed', 'accepted', 'rejected', 'obsolete')),
  to_state text NOT NULL CHECK (to_state IN ('proposed', 'accepted', 'rejected', 'obsolete')),
  created_at timestamptz NOT NULL DEFAULT now(),
  CHECK ((from_state IS NULL AND to_state = 'proposed') OR (from_state = 'proposed' AND to_state IN ('accepted', 'rejected', 'obsolete')))
);
CREATE FUNCTION orbit_protect_card_facet_proposal() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF TG_OP = 'DELETE' THEN
    RAISE EXCEPTION 'proposal history cannot be deleted';
  END IF;
  IF (NEW.id, NEW.card_id, NEW.actor_id, NEW.source_facet, NEW.destination_facet,
      NEW.source_revision, NEW.destination_revision, NEW.source_hash, NEW.destination_hash,
      NEW.proposal, NEW.request_key, NEW.created_at)
     IS DISTINCT FROM
     (OLD.id, OLD.card_id, OLD.actor_id, OLD.source_facet, OLD.destination_facet,
      OLD.source_revision, OLD.destination_revision, OLD.source_hash, OLD.destination_hash,
      OLD.proposal, OLD.request_key, OLD.created_at) THEN
    RAISE EXCEPTION 'proposal fields are immutable';
  END IF;
  IF OLD.state <> 'proposed' OR NEW.state NOT IN ('accepted', 'rejected', 'obsolete') THEN
    RAISE EXCEPTION 'invalid proposal transition';
  END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER orbit_protect_card_facet_proposal BEFORE UPDATE OR DELETE ON card_facet_proposals FOR EACH ROW EXECUTE FUNCTION orbit_protect_card_facet_proposal();
CREATE FUNCTION orbit_protect_card_facet_proposal_event() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  RAISE EXCEPTION 'proposal event history is append-only';
END $$;
CREATE TRIGGER orbit_protect_card_facet_proposal_event BEFORE UPDATE OR DELETE ON card_facet_proposal_events FOR EACH ROW EXECUTE FUNCTION orbit_protect_card_facet_proposal_event();
