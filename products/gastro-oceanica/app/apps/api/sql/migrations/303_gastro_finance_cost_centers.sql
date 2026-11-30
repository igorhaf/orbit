CREATE TABLE gastro_finance_cost_centers (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id uuid NOT NULL REFERENCES workspaces(id) ON DELETE RESTRICT,
  name text NOT NULL CHECK (name = btrim(name) AND length(name) BETWEEN 1 AND 80),
  normalized_name text NOT NULL CHECK (normalized_name = btrim(normalized_name) AND length(normalized_name) BETWEEN 1 AND 128),
  created_by uuid NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
  updated_by uuid NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT gastro_finance_cost_centers_workspace_id_unique UNIQUE (id, workspace_id)
);

CREATE UNIQUE INDEX gastro_finance_cost_centers_name_unique
  ON gastro_finance_cost_centers(workspace_id, normalized_name);

CREATE FUNCTION gastro_finance_cost_centers_guard() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF TG_OP = 'DELETE' THEN RETURN OLD; END IF;
  IF NEW.id IS DISTINCT FROM OLD.id
    OR NEW.workspace_id IS DISTINCT FROM OLD.workspace_id
    OR NEW.created_by IS DISTINCT FROM OLD.created_by
    OR NEW.created_at IS DISTINCT FROM OLD.created_at
    OR NEW.name IS NOT DISTINCT FROM OLD.name
    OR NEW.updated_at <= OLD.updated_at THEN
    RAISE EXCEPTION 'invalid gastro finance cost center update' USING ERRCODE = '55000';
  END IF;
  RETURN NEW;
END;
$$;

CREATE TRIGGER gastro_finance_cost_centers_update_guard
  BEFORE UPDATE OR DELETE ON gastro_finance_cost_centers
  FOR EACH ROW EXECUTE FUNCTION gastro_finance_cost_centers_guard();
