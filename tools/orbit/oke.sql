-- Optional G23 projection registry, installed only in UCS-enabled hosts after G15.
-- Narrative and source content remain in the owning repositories.
CREATE TABLE orbit_ucs.oke_revision (
  scope jsonb NOT NULL,
  subject text NOT NULL CHECK (subject ~ '^[a-z0-9][a-z0-9_-]{0,62}$'),
  revision integer NOT NULL CHECK (revision>0),
  artifact text NOT NULL UNIQUE REFERENCES orbit_ucs.artifacts(digest),
  reviewed text NOT NULL,
  PRIMARY KEY(scope,subject,revision)
);
CREATE TRIGGER immutable_oke_revision BEFORE UPDATE OR DELETE ON orbit_ucs.oke_revision
  FOR EACH ROW EXECUTE FUNCTION orbit_ucs.immutable_source();

-- The event receipt pins the approved source projection, including for a
-- no-content-change delivery. It is separate from the immutable fact revision.
CREATE TABLE orbit_ucs.oke_operation (
  scope jsonb NOT NULL,
  operation text NOT NULL CHECK (operation ~ '^[0-9a-f]{64}$'),
  input_hash text NOT NULL CHECK (input_hash ~ '^[0-9a-f]{64}$'),
  outcome jsonb NOT NULL,
  PRIMARY KEY(scope,operation)
);
CREATE TRIGGER immutable_oke_operation BEFORE UPDATE OR DELETE ON orbit_ucs.oke_operation
  FOR EACH ROW EXECUTE FUNCTION orbit_ucs.immutable_source();
CREATE INDEX IF NOT EXISTS ucs_scoped_dependencies ON orbit_ucs.artifacts USING gin ((body->'dependencies') jsonb_path_ops);
CREATE INDEX IF NOT EXISTS ucs_scoped_authorities ON orbit_ucs.artifacts USING gin ((body->'authority') jsonb_path_ops);
REVOKE ALL ON orbit_ucs.oke_revision,orbit_ucs.oke_operation FROM PUBLIC;
