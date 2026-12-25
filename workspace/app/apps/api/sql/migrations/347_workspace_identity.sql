-- Workspace only. Provision orbit.identity_namespace at database creation, before
-- this migration. Unconfigured databases get an isolated, non-official prefix.
CREATE TABLE workspace_identity_clock (
  kind text PRIMARY KEY CHECK(kind IN ('CARD','PRJ','REPO','RUN','AGENT','REL','CMP')),
  high_water bigint NOT NULL DEFAULT 0 CHECK(high_water>=0),
  prefix text NOT NULL CHECK(prefix ~ '^([A-Z0-9]+-)?$')
);
INSERT INTO workspace_identity_clock(kind,prefix)
SELECT kind,ns.prefix
FROM (SELECT CASE current_setting('orbit.identity_namespace',true)
  WHEN 'OFFICIAL' THEN ''
  WHEN 'HOMOLOG' THEN 'HOMOLOG'||upper(substr(replace(gen_random_uuid()::text,'-',''),1,12))||'-'
  ELSE 'DEV'||upper(substr(replace(gen_random_uuid()::text,'-',''),1,12))||'-'
END AS prefix) ns CROSS JOIN
unnest(ARRAY['CARD','PRJ','REPO','RUN','AGENT','REL','CMP']) kind;

-- Deliberately independent of live rows. Deleting a card keeps its reservation.
CREATE TABLE workspace_identities (
  kind text NOT NULL REFERENCES workspace_identity_clock(kind),
  entity_key text NOT NULL CHECK(length(entity_key)>0),
  serial_no bigint NOT NULL CHECK(serial_no>0),
  code text NOT NULL UNIQUE,
  PRIMARY KEY(kind,entity_key),
  UNIQUE(kind,serial_no)
);
CREATE FUNCTION workspace_claim_identity(k text, entity text) RETURNS text
LANGUAGE plpgsql AS $$
DECLARE n bigint; ns text; result text;
BEGIN
  UPDATE workspace_identity_clock SET high_water=high_water+1
    WHERE kind=k RETURNING high_water,prefix INTO STRICT n,ns;
  result := ns||k||'-'||lpad(n::text,greatest(5,length(n::text)),'0');
  INSERT INTO workspace_identities VALUES(k,entity,n,result);
  RETURN result;
END $$;

CREATE FUNCTION workspace_track_identity() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF TG_OP='INSERT' THEN
    PERFORM workspace_claim_identity(TG_ARGV[0],NEW.id::text);
  ELSIF NEW.id IS DISTINCT FROM OLD.id THEN
    RAISE EXCEPTION 'Immutable identity for %', TG_TABLE_NAME;
  END IF;
  RETURN NEW;
END $$;

-- Initial numbering follows stable keys and touches no card snapshots.
DO $$
DECLARE entry record; entity text;
BEGIN
  FOR entry IN SELECT * FROM (VALUES ('cards','CARD'),('project_environments','PRJ'),
    ('git_repositories','REPO'),('card_runs','RUN'),('card_ai_runs','RUN'),
    ('git_pipeline_runs','RUN'),('operational_agent_runs','RUN')) AS t(rel,kind)
  LOOP
    EXECUTE format('LOCK TABLE %I IN SHARE ROW EXCLUSIVE MODE',entry.rel);
    FOR entity IN EXECUTE format('SELECT id::text FROM %I ORDER BY id',entry.rel)
    LOOP
      PERFORM workspace_claim_identity(entry.kind,entity);
    END LOOP;
    EXECUTE format('CREATE TRIGGER workspace_identity AFTER INSERT OR UPDATE OF id ON %I
      FOR EACH ROW EXECUTE FUNCTION workspace_track_identity(%L)',entry.rel,entry.kind);
  END LOOP;
END $$;

-- Existing revisions are scoped by card UUID. An immutable receipt can bind
-- several resulting commits to the same run, even across repository moves.
CREATE TABLE workspace_delivery_refs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  card_id uuid NOT NULL,
  revision integer NOT NULL CHECK(revision>0),
  repository_id uuid NOT NULL,
  run_id uuid,
  relative_path text NOT NULL,
  branch text NOT NULL CHECK(length(branch)>0),
  source_sha text CHECK(source_sha ~ '^([0-9a-f]{40}|[0-9a-f]{64})$'),
  result_sha text NOT NULL CHECK(result_sha ~ '^([0-9a-f]{40}|[0-9a-f]{64})$'),
  tag_ref text,
  release_id uuid,
  manifest_sha256 text NOT NULL CHECK(manifest_sha256 ~ '^[0-9a-f]{64}$'),
  UNIQUE NULLS NOT DISTINCT(card_id,revision,repository_id,run_id,result_sha,manifest_sha256)
);

CREATE FUNCTION workspace_clock_guard() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF NEW.kind IS DISTINCT FROM OLD.kind OR NEW.prefix IS DISTINCT FROM OLD.prefix
    OR NEW.high_water<OLD.high_water THEN RAISE EXCEPTION 'Identity clock cannot rewind'; END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER workspace_clock_monotonic BEFORE UPDATE ON workspace_identity_clock
FOR EACH ROW EXECUTE FUNCTION workspace_clock_guard();

CREATE FUNCTION workspace_identity_guard() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  RAISE EXCEPTION 'Identity history is append only';
END $$;
CREATE TRIGGER preserve_workspace_identity BEFORE UPDATE OR DELETE OR TRUNCATE ON workspace_identities
FOR EACH STATEMENT EXECUTE FUNCTION workspace_identity_guard();
CREATE TRIGGER preserve_workspace_refs BEFORE UPDATE OR DELETE OR TRUNCATE ON workspace_delivery_refs
FOR EACH STATEMENT EXECUTE FUNCTION workspace_identity_guard();

CREATE FUNCTION workspace_reconcile_identity(k text, reserved bigint) RETURNS bigint
LANGUAGE plpgsql STRICT AS $$
DECLARE n bigint;
BEGIN
  IF reserved<0 THEN RAISE EXCEPTION 'Invalid reservation'; END IF;
  UPDATE workspace_identity_clock SET high_water=greatest(high_water,reserved,
    coalesce((SELECT max(serial_no) FROM workspace_identities WHERE kind=k),0))
    WHERE kind=k RETURNING high_water INTO STRICT n;
  RETURN n;
END $$;
REVOKE EXECUTE ON FUNCTION workspace_reconcile_identity(text,bigint) FROM PUBLIC;

CREATE FUNCTION workspace_check_delivery() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF NOT EXISTS (SELECT FROM card_revisions WHERE card_id=NEW.card_id AND revision=NEW.revision)
    OR NOT EXISTS (SELECT FROM git_repositories gr JOIN git_card_commits gc ON gc.repository_id=gr.id
        WHERE gr.id=NEW.repository_id AND gr.relative_path=NEW.relative_path
        AND gc.card_id=NEW.card_id AND gc.sha=NEW.result_sha AND gc.branch=NEW.branch)
    OR (NEW.run_id IS NOT NULL AND NOT EXISTS (
       SELECT FROM card_runs WHERE id=NEW.run_id AND card_id=NEW.card_id AND card_revision=NEW.revision
       UNION ALL SELECT FROM card_ai_runs WHERE id=NEW.run_id AND card_id=NEW.card_id AND card_revision=NEW.revision
    )) THEN RAISE EXCEPTION 'Invalid delivery provenance'; END IF;
  IF NEW.release_id IS NOT NULL THEN
    PERFORM 1 FROM workspace_identity_clock WHERE kind='REL' FOR UPDATE;
    IF NOT EXISTS(SELECT FROM workspace_identities WHERE kind='REL' AND entity_key=NEW.release_id::text) THEN
      PERFORM workspace_claim_identity('REL',NEW.release_id::text);
    END IF;
  END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER check_workspace_refs BEFORE INSERT ON workspace_delivery_refs
FOR EACH ROW EXECUTE FUNCTION workspace_check_delivery();

-- Read by the restore operator while the writer is fenced.
CREATE VIEW workspace_identity_reservations AS
  SELECT kind,prefix,greatest(high_water,coalesce(max(serial_no),0)) AS reserved
  FROM workspace_identity_clock LEFT JOIN workspace_identities USING(kind)
  GROUP BY kind,prefix,high_water;

-- Scope agents by the complete host key. Preserve the allocation on reactivation.
CREATE FUNCTION workspace_agent_identity() RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE entity text;
BEGIN
  entity := jsonb_build_array(NEW.owner_id,NEW.namespace,NEW.agent_key)::text;
  IF TG_OP='UPDATE' AND (NEW.owner_id,NEW.namespace,NEW.agent_key) IS DISTINCT FROM
    (OLD.owner_id,OLD.namespace,OLD.agent_key) THEN RAISE EXCEPTION 'Immutable agent key'; END IF;
  IF TG_OP='INSERT' THEN PERFORM 1 FROM workspace_identity_clock WHERE kind='AGENT' FOR UPDATE; END IF;
  IF TG_OP='INSERT' AND NOT EXISTS (SELECT FROM workspace_identities WHERE kind='AGENT' AND entity_key=entity)
    THEN PERFORM workspace_claim_identity('AGENT',entity); END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER track_workspace_agent AFTER INSERT OR UPDATE OF owner_id,namespace,agent_key
ON operational_agents FOR EACH ROW EXECUTE FUNCTION workspace_agent_identity();
SELECT workspace_claim_identity('AGENT',jsonb_build_array(owner_id,namespace,agent_key)::text)
FROM operational_agents ORDER BY owner_id,namespace,agent_key;

-- Reconcile every kind in one transaction before releasing the restored writer.
CREATE FUNCTION workspace_restore_reservations(receipt jsonb) RETURNS void
LANGUAGE plpgsql AS $$
DECLARE entry record; n bigint;
BEGIN
  IF jsonb_typeof(receipt) IS DISTINCT FROM 'array' OR jsonb_array_length(receipt)<>7 THEN
    RAISE EXCEPTION 'Incomplete reservation manifest';
  END IF;
  FOR entry IN SELECT kind,prefix FROM workspace_identity_clock ORDER BY kind FOR UPDATE LOOP
    SELECT reserved INTO STRICT n FROM jsonb_to_recordset(receipt)
      AS r(kind text,prefix text,reserved bigint)
      WHERE r.kind=entry.kind AND r.prefix=entry.prefix AND reserved>=0;
    PERFORM workspace_reconcile_identity(entry.kind,n);
  END LOOP;
END $$;
REVOKE EXECUTE ON FUNCTION workspace_restore_reservations(jsonb) FROM PUBLIC;

-- Architecture keys are stable registry identifiers, independent of display names.
CREATE TABLE workspace_components (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  registry_key text NOT NULL UNIQUE CHECK(length(registry_key)>0)
);
CREATE TRIGGER track_workspace_component AFTER INSERT OR UPDATE OF id ON workspace_components
FOR EACH ROW EXECUTE FUNCTION workspace_track_identity('CMP');
CREATE TRIGGER preserve_workspace_components BEFORE UPDATE OR DELETE OR TRUNCATE ON workspace_components
FOR EACH STATEMENT EXECUTE FUNCTION workspace_identity_guard();
