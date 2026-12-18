-- The run's captured decision can be written once while enqueueing. Later input
-- enrichments (resource receipts, delivery metadata) must preserve it verbatim.
CREATE FUNCTION orbit_preserve_execution_decision() RETURNS trigger
LANGUAGE plpgsql AS $$
BEGIN
  IF OLD.input ? 'execution_decision'
     AND NEW.input->'execution_decision' IS DISTINCT FROM OLD.input->'execution_decision' THEN
    RAISE EXCEPTION 'A decisão capturada da execução é imutável.';
  END IF;
  RETURN NEW;
END;
$$;

CREATE TRIGGER orbit_preserve_execution_decision_before_update
BEFORE UPDATE OF input ON card_runs
FOR EACH ROW EXECUTE FUNCTION orbit_preserve_execution_decision();
