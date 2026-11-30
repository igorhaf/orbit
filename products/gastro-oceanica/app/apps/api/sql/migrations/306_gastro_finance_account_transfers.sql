CREATE TABLE gastro_finance_account_transfers (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id uuid NOT NULL REFERENCES workspaces(id) ON DELETE RESTRICT,
  source_account_id uuid NOT NULL,
  source_account_label text NOT NULL CHECK (source_account_label = btrim(source_account_label) AND length(source_account_label) BETWEEN 1 AND 160),
  destination_account_id uuid NOT NULL,
  destination_account_label text NOT NULL CHECK (destination_account_label = btrim(destination_account_label) AND length(destination_account_label) BETWEEN 1 AND 160),
  amount_minor bigint NOT NULL CHECK (amount_minor BETWEEN 1 AND 99999999999999),
  transfer_date date NOT NULL,
  note text NOT NULL DEFAULT '' CHECK (note = btrim(note) AND length(note) <= 240),
  operation_key uuid NOT NULL,
  request_hash char(64) NOT NULL CHECK (request_hash ~ '^[0-9a-f]{64}$'),
  created_by uuid NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT gastro_finance_transfer_source_account_workspace_fk
    FOREIGN KEY (source_account_id, workspace_id)
    REFERENCES gastro_finance_bank_accounts(id, workspace_id) ON DELETE RESTRICT,
  CONSTRAINT gastro_finance_transfer_destination_account_workspace_fk
    FOREIGN KEY (destination_account_id, workspace_id)
    REFERENCES gastro_finance_bank_accounts(id, workspace_id) ON DELETE RESTRICT,
  CONSTRAINT gastro_finance_transfer_distinct_accounts CHECK (source_account_id <> destination_account_id),
  CONSTRAINT gastro_finance_transfer_operation_unique UNIQUE (workspace_id, operation_key)
);

CREATE INDEX gastro_finance_account_transfers_workspace_history
  ON gastro_finance_account_transfers(workspace_id, transfer_date DESC, created_at DESC, id DESC);

CREATE FUNCTION gastro_finance_account_transfers_guard() RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE
  source_row gastro_finance_bank_accounts%ROWTYPE;
  destination_row gastro_finance_bank_accounts%ROWTYPE;
BEGIN
  IF TG_OP <> 'INSERT' THEN
    RAISE EXCEPTION 'gastro finance account transfers are append-only' USING ERRCODE = '55000';
  END IF;
  SELECT * INTO source_row FROM gastro_finance_bank_accounts WHERE id=NEW.source_account_id AND workspace_id=NEW.workspace_id FOR KEY SHARE;
  SELECT * INTO destination_row FROM gastro_finance_bank_accounts WHERE id=NEW.destination_account_id AND workspace_id=NEW.workspace_id FOR KEY SHARE;
  IF source_row.id IS NULL OR destination_row.id IS NULL
    OR NEW.source_account_label <> (source_row.account_name || ' · ' || source_row.bank_name)
    OR NEW.destination_account_label <> (destination_row.account_name || ' · ' || destination_row.bank_name) THEN
    RAISE EXCEPTION 'gastro finance transfer account snapshot mismatch' USING ERRCODE = '23514';
  END IF;
  RETURN NEW;
END;
$$;

CREATE TRIGGER gastro_finance_account_transfers_no_edit_or_delete
  BEFORE UPDATE OR DELETE ON gastro_finance_account_transfers
  FOR EACH ROW EXECUTE FUNCTION gastro_finance_account_transfers_guard();
