-- Opt-in operational schema. Install with the development host's migration role.
CREATE SCHEMA orbit_ucs;

CREATE TABLE orbit_ucs.artifacts (
  stream text NOT NULL CHECK (stream ~ '^[0-9a-f]{64}$'),
  revision integer NOT NULL CHECK (revision > 0),
  event_key text UNIQUE NOT NULL CHECK (event_key ~ '^[0-9a-f]{64}$'),
  digest text UNIQUE NOT NULL CHECK (digest ~ '^[0-9a-f]{64}$'),
  body jsonb NOT NULL,
  size_bytes integer NOT NULL CHECK (size_bytes BETWEEN 1 AND 65536),
  created_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  PRIMARY KEY (stream, revision),
  CHECK (jsonb_typeof(body)='object' AND body ?& ARRAY['hash','version','schemaVersion','type','id','scope','origin','approval']),
  CHECK (body->>'hash'=digest AND body->>'schemaVersion'='1' AND (body->>'version')::int=revision)
);

CREATE FUNCTION orbit_ucs.immutable_source() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  RAISE EXCEPTION 'Operational history is append-only';
END $$;
CREATE TRIGGER immutable_artifact BEFORE UPDATE OR DELETE ON orbit_ucs.artifacts
  FOR EACH ROW EXECUTE FUNCTION orbit_ucs.immutable_source();

-- One ordered, recoverable delivery per immutable operational version.
CREATE TABLE orbit_ucs.outbox (
  event_key text PRIMARY KEY REFERENCES orbit_ucs.artifacts(event_key),
  status text NOT NULL DEFAULT 'pending'
    CHECK (status IN ('pending','operational','written','indexed','failed','reconciled','manual')),
  attempts integer NOT NULL DEFAULT 0 CHECK (attempts BETWEEN 0 AND 4),
  available_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  git_commit text CHECK (git_commit ~ '^[0-9a-f]{40}([0-9a-f]{24})?$'),
  git_ref text,
  index_hash text CHECK (index_hash ~ '^[0-9a-f]{64}$'),
  error_code text,
  updated_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  CHECK ((git_commit IS NULL) = (git_ref IS NULL)),
  CHECK (index_hash IS NULL OR git_commit IS NOT NULL),
  CHECK (status<>'reconciled' OR index_hash IS NOT NULL)
);
ALTER TABLE orbit_ucs.artifacts ADD CONSTRAINT event_required FOREIGN KEY(event_key)
  REFERENCES orbit_ucs.outbox(event_key) DEFERRABLE INITIALLY DEFERRED;
CREATE INDEX ucs_due ON orbit_ucs.outbox(available_at,event_key) WHERE status NOT IN ('manual','reconciled','operational');

CREATE TABLE orbit_ucs.receipts (
  event_key text NOT NULL REFERENCES orbit_ucs.outbox(event_key),
  destination text NOT NULL CHECK(destination IN ('git','oke','atlas','portal')),
  fingerprint text NOT NULL,
  delivered_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  PRIMARY KEY(event_key,destination)
);
CREATE TRIGGER immutable_receipt BEFORE UPDATE OR DELETE ON orbit_ucs.receipts
  FOR EACH ROW EXECUTE FUNCTION orbit_ucs.immutable_source();

CREATE TABLE orbit_ucs.manifests (
  fingerprint text PRIMARY KEY CHECK(fingerprint ~ '^[0-9a-f]{64}$'),
  receipt jsonb NOT NULL,
  observed_at timestamptz NOT NULL DEFAULT clock_timestamp()
);
CREATE TRIGGER immutable_manifest BEFORE UPDATE OR DELETE ON orbit_ucs.manifests
  FOR EACH ROW EXECUTE FUNCTION orbit_ucs.immutable_source();

CREATE VIEW orbit_ucs.registry AS
  SELECT a.event_key,a.stream,a.revision,a.digest,a.size_bytes,a.body->>'id' AS identity,
    a.body->>'type' AS type,a.body->'scope' AS scope,a.body->'origin' AS origin,
    a.body->>'approval' AS approval,a.body->>'expiresAt' AS valid_until,
    a.body->>'schemaVersion' AS schema_version,a.created_at,o.status,o.attempts,o.error_code,
    o.updated_at,o.git_commit,o.git_ref,o.index_hash,
    extract(epoch from (coalesce(CASE WHEN o.status IN ('reconciled','operational') THEN o.updated_at END,clock_timestamp())-a.created_at)) AS lag_seconds
  FROM orbit_ucs.artifacts a JOIN orbit_ucs.outbox o USING (event_key);
REVOKE ALL ON SCHEMA orbit_ucs FROM PUBLIC;
REVOKE ALL ON ALL TABLES IN SCHEMA orbit_ucs FROM PUBLIC;
