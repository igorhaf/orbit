CREATE TABLE card_change_impacts (
  card_id uuid PRIMARY KEY REFERENCES cards(id) ON DELETE CASCADE,
  impact_revision bigint NOT NULL DEFAULT 1 CHECK (impact_revision > 0),
  component_ids text[] NOT NULL DEFAULT '{}',
  core_affected boolean NOT NULL DEFAULT false,
  core_version text,
  plugin_ids text[] NOT NULL DEFAULT '{}',
  plugin_versions jsonb NOT NULL DEFAULT '{}'::jsonb,
  classification_source text NOT NULL CHECK (classification_source IN ('manual','ai')),
  rationale text,
  confidence numeric(4,3) CHECK (confidence IS NULL OR confidence BETWEEN 0 AND 1),
  updated_by uuid REFERENCES users(id) ON DELETE SET NULL,
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE card_change_impact_revisions (
  card_id uuid NOT NULL REFERENCES cards(id) ON DELETE CASCADE,
  revision bigint NOT NULL CHECK (revision > 0),
  snapshot jsonb NOT NULL,
  content_hash text NOT NULL CHECK (content_hash ~ '^[a-f0-9]{64}$'),
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (card_id, revision)
);

CREATE FUNCTION orbit_card_change_impact_snapshot(row_data jsonb) RETURNS jsonb
LANGUAGE sql IMMUTABLE STRICT AS $$
  SELECT jsonb_build_object(
    'component_ids', row_data->'component_ids',
    'core_affected', row_data->'core_affected',
    'core_version', row_data->'core_version',
    'plugin_ids', row_data->'plugin_ids',
    'plugin_versions', row_data->'plugin_versions',
    'classification_source', row_data->'classification_source',
    'rationale', row_data->'rationale',
    'confidence', row_data->'confidence',
    'updated_by', row_data->'updated_by'
  )
$$;

CREATE FUNCTION orbit_advance_card_change_impact_revision() RETURNS trigger
LANGUAGE plpgsql AS $$
DECLARE payload jsonb;
BEGIN
  IF TG_OP = 'INSERT' THEN
    IF NEW.impact_revision IS DISTINCT FROM 1 THEN RAISE EXCEPTION 'card impact revision is database-managed'; END IF;
    NEW.impact_revision := 1;
  ELSE
    IF NEW.impact_revision IS DISTINCT FROM OLD.impact_revision THEN RAISE EXCEPTION 'card impact revision is database-managed'; END IF;
    IF orbit_card_change_impact_snapshot(to_jsonb(NEW)) IS DISTINCT FROM orbit_card_change_impact_snapshot(to_jsonb(OLD)) THEN
      NEW.impact_revision := OLD.impact_revision + 1;
      NEW.updated_at := now();
    END IF;
  END IF;
  RETURN NEW;
END $$;

CREATE TRIGGER orbit_advance_card_change_impact_revision
BEFORE INSERT OR UPDATE ON card_change_impacts
FOR EACH ROW EXECUTE FUNCTION orbit_advance_card_change_impact_revision();

CREATE FUNCTION orbit_capture_card_change_impact_revision() RETURNS trigger
LANGUAGE plpgsql AS $$
DECLARE payload jsonb;
BEGIN
  IF TG_OP = 'INSERT' OR NEW.impact_revision IS DISTINCT FROM OLD.impact_revision THEN
    payload := orbit_card_change_impact_snapshot(to_jsonb(NEW));
    INSERT INTO card_change_impact_revisions(card_id, revision, snapshot, content_hash)
    VALUES(NEW.card_id, NEW.impact_revision, payload, encode(sha256(convert_to(payload::text,'UTF8')),'hex'));
  END IF;
  RETURN NEW;
END $$;

CREATE TRIGGER orbit_capture_card_change_impact_revision
AFTER INSERT OR UPDATE ON card_change_impacts
FOR EACH ROW EXECUTE FUNCTION orbit_capture_card_change_impact_revision();

CREATE FUNCTION orbit_protect_card_change_impact_revision() RETURNS trigger
LANGUAGE plpgsql AS $$
BEGIN
  RAISE EXCEPTION 'card impact revision history is append-only';
END $$;

CREATE TRIGGER orbit_protect_card_change_impact_revision
BEFORE UPDATE OR DELETE ON card_change_impact_revisions
FOR EACH ROW EXECUTE FUNCTION orbit_protect_card_change_impact_revision();
