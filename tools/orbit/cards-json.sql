-- Optional Cards JSON storage. Requires the existing UCS schema.
CREATE TABLE orbit_ucs.cards_json_private (
  digest text PRIMARY KEY REFERENCES orbit_ucs.artifacts(digest),
  content bytea NOT NULL CHECK (octet_length(content) BETWEEN 1 AND 4194304),
  content_hash text NOT NULL CHECK (content_hash = encode(sha256(content),'hex'))
);
REVOKE ALL ON orbit_ucs.cards_json_private FROM PUBLIC;
CREATE TRIGGER cards_json_immutable BEFORE UPDATE OR DELETE ON orbit_ucs.cards_json_private
  FOR EACH ROW EXECUTE FUNCTION orbit_ucs.immutable_source();

CREATE INDEX cards_json_history ON orbit_ucs.artifacts ((body->'scope'), (body#>>'{payload,card,id}'))
  WHERE body->>'type' IN ('cards.snapshot','cards.evr');

CREATE TABLE orbit_ucs.cards_json_execution (
  scope jsonb NOT NULL,
  execution_id uuid NOT NULL,
  card_id uuid NOT NULL,
  card_revision integer NOT NULL CHECK (card_revision > 0),
  PRIMARY KEY (scope,execution_id)
);
REVOKE ALL ON orbit_ucs.cards_json_execution FROM PUBLIC;
CREATE TRIGGER cards_json_execution_immutable BEFORE UPDATE OR DELETE ON orbit_ucs.cards_json_execution
  FOR EACH ROW EXECUTE FUNCTION orbit_ucs.immutable_source();
