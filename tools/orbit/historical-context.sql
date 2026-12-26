-- Optional capability state for hosts using the UCS projection adapter.
CREATE TABLE orbit_ucs.capability_activation (
  scope jsonb NOT NULL,
  capability text NOT NULL,
  definition_hash text NOT NULL CHECK (definition_hash ~ '^[a-f0-9]{64}$'),
  active boolean NOT NULL,
  PRIMARY KEY(scope,capability)
);
REVOKE ALL ON orbit_ucs.capability_activation FROM PUBLIC;

CREATE TABLE orbit_ucs.context_invalidation (
  scope jsonb NOT NULL,
  source_hash text NOT NULL CHECK (source_hash ~ '^[a-f0-9]{64}$'),
  affected_hash text NOT NULL REFERENCES orbit_ucs.artifacts(digest),
  created_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  PRIMARY KEY(scope,source_hash,affected_hash)
);
CREATE INDEX context_invalidation_affected ON orbit_ucs.context_invalidation(affected_hash);
REVOKE ALL ON orbit_ucs.context_invalidation FROM PUBLIC;
