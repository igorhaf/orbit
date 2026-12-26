-- Optional engineering receipts. Product queues remain the operational authority.
CREATE TABLE orbit_ucs.execution_checkpoint (
  execution text NOT NULL,
  sequence integer NOT NULL CHECK(sequence>0),
  snapshot jsonb NOT NULL,
  PRIMARY KEY(execution,sequence)
);
CREATE TRIGGER immutable_execution_checkpoint BEFORE UPDATE OR DELETE ON orbit_ucs.execution_checkpoint
  FOR EACH ROW EXECUTE FUNCTION orbit_ucs.immutable_source();
REVOKE ALL ON orbit_ucs.execution_checkpoint FROM PUBLIC;
