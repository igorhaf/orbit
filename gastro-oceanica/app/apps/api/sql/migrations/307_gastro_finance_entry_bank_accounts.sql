ALTER TABLE gastro_finance_entries
  ADD COLUMN bank_account_id uuid,
  ADD COLUMN bank_account_label text,
  ADD CONSTRAINT gastro_finance_entry_bank_account_shape CHECK (
    (bank_account_id IS NULL AND bank_account_label IS NULL)
    OR (bank_account_id IS NOT NULL AND bank_account_label = btrim(bank_account_label)
      AND length(bank_account_label) BETWEEN 1 AND 160)
  ),
  ADD CONSTRAINT gastro_finance_entry_bank_account_workspace_fk
    FOREIGN KEY (bank_account_id, workspace_id)
    REFERENCES gastro_finance_bank_accounts(id, workspace_id) ON DELETE RESTRICT;

CREATE FUNCTION gastro_finance_entry_bank_account_guard() RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE account_label text;
BEGIN
  IF NEW.bank_account_id IS NULL THEN
    IF NEW.bank_account_label IS NOT NULL THEN
      RAISE EXCEPTION 'bank account label requires an account' USING ERRCODE = '23514';
    END IF;
    RETURN NEW;
  END IF;

  SELECT bank_name || ' · ' || account_name INTO account_label
    FROM gastro_finance_bank_accounts
    WHERE id = NEW.bank_account_id AND workspace_id = NEW.workspace_id
    FOR SHARE;
  IF NOT FOUND OR account_label IS DISTINCT FROM NEW.bank_account_label THEN
    RAISE EXCEPTION 'invalid or stale finance bank account' USING ERRCODE = '23514';
  END IF;
  RETURN NEW;
END;
$$;

CREATE TRIGGER gastro_finance_entry_bank_account_validate
  BEFORE INSERT ON gastro_finance_entries
  FOR EACH ROW EXECUTE FUNCTION gastro_finance_entry_bank_account_guard();

CREATE OR REPLACE FUNCTION gastro_finance_entries_guard() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF TG_OP = 'DELETE' THEN
    RAISE EXCEPTION 'gastro finance entries are retained' USING ERRCODE = '55000';
  END IF;
  IF NEW.id IS DISTINCT FROM OLD.id
    OR NEW.workspace_id IS DISTINCT FROM OLD.workspace_id
    OR NEW.direction IS DISTINCT FROM OLD.direction
    OR NEW.category IS DISTINCT FROM OLD.category
    OR NEW.category_id IS DISTINCT FROM OLD.category_id
    OR NEW.category_label IS DISTINCT FROM OLD.category_label
    OR NEW.bank_account_id IS DISTINCT FROM OLD.bank_account_id
    OR NEW.bank_account_label IS DISTINCT FROM OLD.bank_account_label
    OR NEW.amount_minor IS DISTINCT FROM OLD.amount_minor
    OR NEW.currency IS DISTINCT FROM OLD.currency
    OR NEW.due_on IS DISTINCT FROM OLD.due_on
    OR NEW.operation_key IS DISTINCT FROM OLD.operation_key
    OR NEW.request_hash IS DISTINCT FROM OLD.request_hash
    OR NEW.created_by IS DISTINCT FROM OLD.created_by
    OR NEW.created_at IS DISTINCT FROM OLD.created_at
    OR OLD.status <> 'open' OR NEW.status <> 'void' THEN
    RAISE EXCEPTION 'gastro finance entry edits are prohibited' USING ERRCODE = '55000';
  END IF;
  IF EXISTS (SELECT 1 FROM gastro_finance_movements WHERE entry_id = OLD.id) THEN
    RAISE EXCEPTION 'entries with movement history cannot be voided' USING ERRCODE = '55000';
  END IF;
  RETURN NEW;
END;
$$;
