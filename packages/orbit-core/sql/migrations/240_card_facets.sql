-- Schema only: existing cards and descriptions are deliberately untouched.
CREATE TABLE card_facets (
  card_id uuid NOT NULL REFERENCES cards(id) ON DELETE CASCADE,
  facet text NOT NULL CHECK (facet IN ('management', 'development')),
  revision bigint NOT NULL DEFAULT 1 CHECK (revision > 0),
  content jsonb NOT NULL CHECK (jsonb_typeof(content) = 'object' AND octet_length(content::text) <= 65536),
  actor_id uuid REFERENCES users(id) ON DELETE SET NULL,
  origin text NOT NULL CHECK (origin IN ('manual', 'migration', 'reconciliation')),
  provenance jsonb NOT NULL DEFAULT '{}'::jsonb CHECK (jsonb_typeof(provenance) = 'object' AND octet_length(provenance::text) <= 8192),
  request_key text NOT NULL CHECK (length(request_key) BETWEEN 1 AND 200),
  updated_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (card_id, facet)
);
CREATE TABLE card_facet_revisions (
  card_id uuid NOT NULL REFERENCES cards(id),
  facet text NOT NULL CHECK (facet IN ('management', 'development')),
  revision bigint NOT NULL CHECK (revision > 0),
  content jsonb NOT NULL CHECK (jsonb_typeof(content) = 'object' AND octet_length(content::text) <= 65536),
  actor_id uuid REFERENCES users(id),
  origin text NOT NULL CHECK (origin IN ('manual', 'migration', 'reconciliation')),
  provenance jsonb NOT NULL CHECK (jsonb_typeof(provenance) = 'object' AND octet_length(provenance::text) <= 8192),
  request_key text NOT NULL CHECK (length(request_key) BETWEEN 1 AND 200),
  content_hash text NOT NULL CHECK (content_hash ~ '^[a-f0-9]{64}$'),
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (card_id, facet, revision),
  UNIQUE (card_id, facet, request_key)
);
CREATE FUNCTION orbit_card_facet_revision() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF TG_OP = 'INSERT' THEN
    IF NEW.revision <> 1 THEN RAISE EXCEPTION 'facet revision is database-managed'; END IF;
  ELSE
    IF NEW.revision <> OLD.revision OR NEW.card_id <> OLD.card_id OR NEW.facet <> OLD.facet THEN
      RAISE EXCEPTION 'facet identity and revision are database-managed';
    END IF;
    NEW.revision := OLD.revision + 1;
    NEW.updated_at := now();
  END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER orbit_card_facet_revision BEFORE INSERT OR UPDATE ON card_facets FOR EACH ROW EXECUTE FUNCTION orbit_card_facet_revision();
CREATE FUNCTION orbit_capture_card_facet_revision() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  INSERT INTO card_facet_revisions(card_id,facet,revision,content,actor_id,origin,provenance,request_key,content_hash)
  VALUES(NEW.card_id,NEW.facet,NEW.revision,NEW.content,NEW.actor_id,NEW.origin,NEW.provenance,NEW.request_key,encode(sha256(convert_to(NEW.content::text,'UTF8')),'hex'));
  RETURN NEW;
END $$;
CREATE TRIGGER orbit_capture_card_facet_revision AFTER INSERT OR UPDATE ON card_facets FOR EACH ROW EXECUTE FUNCTION orbit_capture_card_facet_revision();
CREATE FUNCTION orbit_protect_card_facet_revision() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  RAISE EXCEPTION 'facet revision history is append-only';
END $$;
CREATE TRIGGER orbit_protect_card_facet_revision BEFORE UPDATE OR DELETE ON card_facet_revisions FOR EACH ROW EXECUTE FUNCTION orbit_protect_card_facet_revision();
