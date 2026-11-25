CREATE TABLE gastro_finance_bank_accounts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id uuid NOT NULL REFERENCES workspaces(id) ON DELETE RESTRICT,
  account_name text NOT NULL CHECK (account_name = btrim(account_name) AND length(account_name) BETWEEN 1 AND 80),
  normalized_name text NOT NULL CHECK (normalized_name = btrim(normalized_name) AND length(normalized_name) BETWEEN 1 AND 128),
  bank_name text NOT NULL CHECK (bank_name IN (
    'Não é Conta Corrente (Ex: Caixinha)', 'Banco do Brasil', 'Bradesco', 'Itaú', 'Santander',
    'Banco de Brasília', 'Banco do Nordeste', 'Banco Real', 'Banco Safra', 'Bancoob', 'Banestes',
    'BankBoston', 'Banpara', 'Banrisul', 'BCN', 'Caixa Econômica', 'Citibank', 'Credisan', 'HSBC',
    'Mercantil do Brasil', 'Nossa Caixa', 'Sicoob', 'Sicredi', 'Sudameris', 'Unibanco', 'Viacredi', 'Outro Banco'
  )),
  opening_balance_minor bigint NOT NULL DEFAULT 0 CHECK (opening_balance_minor BETWEEN 0 AND 99999999999999),
  opening_balance_date date,
  created_by uuid NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
  updated_by uuid NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT gastro_finance_bank_account_workspace_id_unique UNIQUE (id, workspace_id)
);

CREATE UNIQUE INDEX gastro_finance_bank_accounts_name_unique
  ON gastro_finance_bank_accounts(workspace_id, bank_name, normalized_name);
CREATE INDEX gastro_finance_bank_accounts_workspace
  ON gastro_finance_bank_accounts(workspace_id, bank_name, normalized_name);

CREATE FUNCTION gastro_finance_bank_accounts_guard() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF TG_OP = 'DELETE' THEN RETURN OLD; END IF;
  IF NEW.id IS DISTINCT FROM OLD.id
    OR NEW.workspace_id IS DISTINCT FROM OLD.workspace_id
    OR NEW.created_by IS DISTINCT FROM OLD.created_by
    OR NEW.created_at IS DISTINCT FROM OLD.created_at
    OR (NEW.account_name IS NOT DISTINCT FROM OLD.account_name
      AND NEW.normalized_name IS NOT DISTINCT FROM OLD.normalized_name
      AND NEW.bank_name IS NOT DISTINCT FROM OLD.bank_name
      AND NEW.opening_balance_minor IS NOT DISTINCT FROM OLD.opening_balance_minor
      AND NEW.opening_balance_date IS NOT DISTINCT FROM OLD.opening_balance_date)
    OR NEW.updated_at <= OLD.updated_at THEN
    RAISE EXCEPTION 'invalid gastro finance bank account update' USING ERRCODE = '55000';
  END IF;
  RETURN NEW;
END;
$$;

CREATE TRIGGER gastro_finance_bank_accounts_update_guard
  BEFORE UPDATE OR DELETE ON gastro_finance_bank_accounts
  FOR EACH ROW EXECUTE FUNCTION gastro_finance_bank_accounts_guard();
