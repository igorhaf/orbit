ALTER TABLE gastro_finance_movements
  DROP CONSTRAINT gastro_finance_movements_method_check;

ALTER TABLE gastro_finance_movements
  ADD CONSTRAINT gastro_finance_movements_method_check CHECK (method IN (
    'cash','pix','bank_transfer','card','other',
    'boleto','credit_card','debit_card','check','picpay'
  )),
  ADD COLUMN custom_method_id uuid,
  ADD COLUMN method_label text,
  ADD CONSTRAINT gastro_finance_movements_method_label_shape CHECK (
    (custom_method_id IS NULL AND method_label IS NULL)
    OR (custom_method_id IS NOT NULL AND method_label IS NOT NULL AND method_label = btrim(method_label))
  );

CREATE TABLE gastro_finance_payment_methods (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id uuid NOT NULL REFERENCES workspaces(id) ON DELETE RESTRICT,
  method_type text NOT NULL CHECK (method_type IN ('boleto','credit_card','debit_card','cash','check','bank_transfer','pix','picpay')),
  display_name text NOT NULL CHECK (display_name = btrim(display_name) AND length(display_name) BETWEEN 1 AND 80),
  normalized_name text NOT NULL CHECK (normalized_name = btrim(normalized_name) AND length(normalized_name) BETWEEN 1 AND 128),
  enabled boolean NOT NULL DEFAULT true,
  created_by uuid NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
  updated_by uuid NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT gastro_finance_payment_method_workspace_type_unique UNIQUE (id, workspace_id, method_type)
);

CREATE UNIQUE INDEX gastro_finance_payment_methods_name_unique
  ON gastro_finance_payment_methods(workspace_id, normalized_name);
CREATE INDEX gastro_finance_payment_methods_enabled
  ON gastro_finance_payment_methods(workspace_id, enabled, method_type, normalized_name);

ALTER TABLE gastro_finance_movements
  ADD CONSTRAINT gastro_finance_movements_custom_method_scope
    FOREIGN KEY (custom_method_id, workspace_id, method) REFERENCES gastro_finance_payment_methods(id, workspace_id, method_type) ON DELETE RESTRICT;

CREATE FUNCTION gastro_finance_payment_methods_guard() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF TG_OP = 'DELETE' THEN
    RAISE EXCEPTION 'gastro finance payment methods are retained' USING ERRCODE = '55000';
  END IF;
  IF NEW.id IS DISTINCT FROM OLD.id
    OR NEW.workspace_id IS DISTINCT FROM OLD.workspace_id
    OR NEW.method_type IS DISTINCT FROM OLD.method_type
    OR NEW.created_by IS DISTINCT FROM OLD.created_by
    OR NEW.created_at IS DISTINCT FROM OLD.created_at
    OR (NEW.display_name IS NOT DISTINCT FROM OLD.display_name AND NEW.enabled IS NOT DISTINCT FROM OLD.enabled)
    OR NEW.updated_at <= OLD.updated_at THEN
    RAISE EXCEPTION 'invalid gastro finance payment method update' USING ERRCODE = '55000';
  END IF;
  RETURN NEW;
END;
$$;

CREATE TRIGGER gastro_finance_payment_methods_update_guard
  BEFORE UPDATE OR DELETE ON gastro_finance_payment_methods
  FOR EACH ROW EXECUTE FUNCTION gastro_finance_payment_methods_guard();

CREATE FUNCTION gastro_finance_movement_payment_method_guard() RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE
  method_row gastro_finance_payment_methods%ROWTYPE;
  original_row gastro_finance_movements%ROWTYPE;
BEGIN
  IF NEW.custom_method_id IS NULL THEN RETURN NEW; END IF;
  SELECT * INTO method_row FROM gastro_finance_payment_methods
    WHERE id = NEW.custom_method_id AND workspace_id = NEW.workspace_id AND method_type = NEW.method
    FOR KEY SHARE;
  IF NOT FOUND OR (NEW.movement_type = 'settlement'
    AND (method_row.display_name IS DISTINCT FROM NEW.method_label OR NOT method_row.enabled)) THEN
    RAISE EXCEPTION 'invalid or inactive gastro finance payment method' USING ERRCODE = '23514';
  END IF;
  IF NEW.movement_type = 'reversal' THEN
    SELECT * INTO original_row FROM gastro_finance_movements WHERE id = NEW.reverses_id;
    IF NOT FOUND OR original_row.custom_method_id IS DISTINCT FROM NEW.custom_method_id
      OR original_row.method_label IS DISTINCT FROM NEW.method_label OR original_row.method IS DISTINCT FROM NEW.method THEN
      RAISE EXCEPTION 'reversal must preserve the original payment method' USING ERRCODE = '23514';
    END IF;
  END IF;
  RETURN NEW;
END;
$$;

CREATE TRIGGER gastro_finance_movement_payment_method_guard
  BEFORE INSERT ON gastro_finance_movements
  FOR EACH ROW EXECUTE FUNCTION gastro_finance_movement_payment_method_guard();
