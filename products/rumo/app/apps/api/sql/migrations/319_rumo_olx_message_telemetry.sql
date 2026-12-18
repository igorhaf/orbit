-- Operational status transitions only. Message bodies, external IDs and credentials stay in their source tables.
CREATE TABLE rumo_olx_message_events (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  message_id uuid NOT NULL REFERENCES rumo_olx_messages(id) ON DELETE CASCADE,
  direction text NOT NULL CHECK (direction IN ('incoming', 'outgoing')),
  state text NOT NULL CHECK (state IN ('received', 'draft', 'queued', 'sent', 'failed', 'inconclusive')),
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX rumo_olx_message_events_created_idx ON rumo_olx_message_events(created_at DESC);
CREATE INDEX rumo_olx_message_events_message_idx ON rumo_olx_message_events(message_id, id);
CREATE INDEX rumo_sale_operation_events_created_idx ON rumo_sale_operation_events(created_at DESC);

CREATE FUNCTION orbit_record_rumo_olx_message_state() RETURNS trigger
LANGUAGE plpgsql AS $$
BEGIN
  INSERT INTO rumo_olx_message_events(message_id, direction, state)
  VALUES (NEW.id, NEW.direction, NEW.status);
  RETURN NEW;
END;
$$;
CREATE TRIGGER rumo_olx_message_state_insert
AFTER INSERT ON rumo_olx_messages FOR EACH ROW
EXECUTE FUNCTION orbit_record_rumo_olx_message_state();
CREATE TRIGGER rumo_olx_message_state_update
AFTER UPDATE OF status ON rumo_olx_messages FOR EACH ROW
WHEN (OLD.status IS DISTINCT FROM NEW.status)
EXECUTE FUNCTION orbit_record_rumo_olx_message_state();
