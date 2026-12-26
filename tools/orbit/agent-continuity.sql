-- Optional link from the execution checkpoint to a versioned attempt.
CREATE TABLE orbit_ucs.agent_attempt (
  execution text NOT NULL,
  attempt integer NOT NULL CHECK(attempt>0),
  checkpoint int NOT NULL,
  fingerprint text NOT NULL CHECK(fingerprint ~ '^[a-f0-9]{64}$'),
  receipt jsonb NOT NULL,
  PRIMARY KEY(execution,attempt),
  FOREIGN KEY(execution,checkpoint) REFERENCES orbit_ucs.execution_checkpoint(execution,sequence)
);
CREATE TRIGGER immutable_agent_attempt BEFORE UPDATE OR DELETE ON orbit_ucs.agent_attempt
  FOR EACH ROW EXECUTE FUNCTION orbit_ucs.immutable_source();
REVOKE ALL ON orbit_ucs.agent_attempt FROM PUBLIC;
