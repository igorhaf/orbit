-- Only Workspace retires the former closed-board lifecycle. Existing rows
-- require a separately backed-up retirement before validating the constraint.
ALTER TABLE boards ADD CONSTRAINT workspace_boards_remain_open CHECK (closed_at IS NULL) NOT VALID;

-- A retired, empty field template still forbids adding custom fields.
-- Keep the contract on the active board even after removing its reference.
ALTER TABLE board_architecture_contracts ALTER COLUMN reference_board_id DROP NOT NULL;
CREATE OR REPLACE FUNCTION enforce_reference_custom_field() RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE reference_id uuid;
BEGIN
  SELECT reference_board_id INTO reference_id FROM board_architecture_contracts WHERE board_id=NEW.board_id;
  IF FOUND AND NOT EXISTS (
    SELECT 1 FROM custom_fields WHERE board_id=reference_id
      AND name=NEW.name AND type=NEW.type AND options=NEW.options
  ) THEN
    RAISE EXCEPTION 'Campo fora da arquitetura do quadro de referência' USING ERRCODE='23514';
  END IF;
  RETURN NEW;
END $$;
