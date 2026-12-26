-- Only the reviewed projection and receipts live here. The canonical body
-- stays in AgentRegistry. PostgresAgentStore owns each protected instance.
CREATE TABLE orbit_ucs.engineering_profile (
  scope text NOT NULL,
  agent text NOT NULL,
  revision integer NOT NULL CHECK(revision > 0),
  hash text NOT NULL CHECK(hash ~ '^[0-9a-f]{64}$'),
  document_hash text NOT NULL CHECK(document_hash ~ '^[0-9a-f]{64}$'),
  instance text NOT NULL,
  enabled boolean NOT NULL,
  data jsonb NOT NULL,
  PRIMARY KEY(scope,agent,revision),
  UNIQUE(scope,hash)
);
CREATE TABLE orbit_ucs.team_choice (
  scope text NOT NULL,
  feature text NOT NULL,
  revision integer NOT NULL CHECK(revision > 0),
  id text NOT NULL CHECK(id ~ '^[0-9a-f]{64}$'),
  data jsonb NOT NULL,
  PRIMARY KEY(scope,feature,revision), UNIQUE(scope,id)
);
CREATE TABLE orbit_ucs.agent_activity (
  scope text NOT NULL,
  seq bigint GENERATED ALWAYS AS IDENTITY,
  actor text NOT NULL,
  kind text NOT NULL,
  agent text,
  feature text,
  receipt jsonb NOT NULL,
  proof text NOT NULL CHECK(proof ~ '^[0-9a-f]{64}$'),
  PRIMARY KEY(scope,seq),
  UNIQUE(scope,proof)
);
DO $$ DECLARE item text; BEGIN
  FOREACH item IN ARRAY ARRAY['engineering_profile','team_choice','agent_activity'] LOOP
    EXECUTE format('CREATE TRIGGER sealed_record BEFORE UPDATE OR DELETE ON orbit_ucs.%I FOR EACH ROW EXECUTE FUNCTION orbit_ucs.immutable_source()',item);
    EXECUTE format('REVOKE ALL ON orbit_ucs.%I FROM PUBLIC',item);
  END LOOP;
END $$;
