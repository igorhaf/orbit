ALTER TABLE gastro_finance_entries
  DROP CONSTRAINT gastro_finance_entries_category_check;

ALTER TABLE gastro_finance_entries
  ADD CONSTRAINT gastro_finance_entries_category_check
    CHECK (category IN ('service', 'supplies', 'facility', 'staff', 'utilities', 'other', 'custom'));

CREATE TABLE gastro_finance_categories (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id uuid NOT NULL REFERENCES workspaces(id) ON DELETE RESTRICT,
  direction text NOT NULL CHECK (direction IN ('receivable', 'payable')),
  name text NOT NULL CHECK (name = btrim(name) AND length(name) BETWEEN 1 AND 80),
  normalized_name text NOT NULL CHECK (normalized_name = btrim(normalized_name) AND length(normalized_name) BETWEEN 1 AND 128),
  parent_id uuid,
  created_by uuid NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
  updated_by uuid NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT gastro_finance_categories_workspace_direction_unique UNIQUE (id, workspace_id, direction),
  CONSTRAINT gastro_finance_categories_parent_same_scope
    FOREIGN KEY (parent_id, workspace_id, direction)
    REFERENCES gastro_finance_categories(id, workspace_id, direction) ON DELETE RESTRICT
);

CREATE UNIQUE INDEX gastro_finance_categories_name_unique
  ON gastro_finance_categories(workspace_id, direction, normalized_name);
CREATE INDEX gastro_finance_categories_parent
  ON gastro_finance_categories(workspace_id, direction, parent_id, normalized_name);

ALTER TABLE gastro_finance_entries
  ADD COLUMN category_id uuid REFERENCES gastro_finance_categories(id) ON DELETE RESTRICT,
  ADD COLUMN category_label text,
  ADD CONSTRAINT gastro_finance_entry_category_shape CHECK (
    (category = 'custom' AND category_id IS NOT NULL AND category_label IS NOT NULL AND category_label = btrim(category_label))
    OR (category <> 'custom' AND category_id IS NULL AND category_label IS NULL)
  );

CREATE FUNCTION gastro_finance_categories_guard() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF TG_OP = 'DELETE' THEN RETURN OLD; END IF;
  IF NEW.id IS DISTINCT FROM OLD.id
    OR NEW.workspace_id IS DISTINCT FROM OLD.workspace_id
    OR NEW.direction IS DISTINCT FROM OLD.direction
    OR NEW.parent_id IS DISTINCT FROM OLD.parent_id
    OR NEW.created_by IS DISTINCT FROM OLD.created_by
    OR NEW.created_at IS DISTINCT FROM OLD.created_at
    OR NEW.name IS NOT DISTINCT FROM OLD.name
    OR NEW.updated_at <= OLD.updated_at THEN
    RAISE EXCEPTION 'invalid gastro finance category update' USING ERRCODE = '55000';
  END IF;
  RETURN NEW;
END;
$$;

CREATE TRIGGER gastro_finance_categories_update_guard
  BEFORE UPDATE OR DELETE ON gastro_finance_categories
  FOR EACH ROW EXECUTE FUNCTION gastro_finance_categories_guard();

CREATE FUNCTION gastro_finance_entry_category_guard() RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE category_row gastro_finance_categories%ROWTYPE;
BEGIN
  IF NEW.category = 'custom' THEN
    SELECT * INTO category_row FROM gastro_finance_categories
      WHERE id = NEW.category_id AND workspace_id = NEW.workspace_id AND direction = NEW.direction
      FOR KEY SHARE;
    IF NOT FOUND OR category_row.name IS DISTINCT FROM NEW.category_label THEN
      RAISE EXCEPTION 'invalid or stale gastro finance category' USING ERRCODE = '23514';
    END IF;
  ELSIF NEW.category_id IS NOT NULL OR NEW.category_label IS NOT NULL THEN
    RAISE EXCEPTION 'built-in category cannot reference a custom category' USING ERRCODE = '23514';
  END IF;
  RETURN NEW;
END;
$$;

CREATE TRIGGER gastro_finance_entry_category_guard
  BEFORE INSERT ON gastro_finance_entries
  FOR EACH ROW EXECUTE FUNCTION gastro_finance_entry_category_guard();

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
