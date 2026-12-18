-- Apply after Cards migrations 314-316 with psql -X -v app_role=<runtime role>.
-- Idempotent, scoped to the operations used by the Cards dependency and succession services.
\set ON_ERROR_STOP on
BEGIN;
SELECT pg_advisory_xact_lock(72641025);
GRANT SELECT, INSERT, UPDATE ON public.card_dependency_sets TO :"app_role";
GRANT SELECT, INSERT, DELETE ON public.card_dependencies TO :"app_role";
GRANT SELECT, INSERT ON public.card_dependency_history TO :"app_role";
GRANT SELECT, INSERT ON public.card_successions TO :"app_role";
SELECT set_config('orbit.acl.app_role', :'app_role', true);
DO $$
DECLARE runtime_role text := current_setting('orbit.acl.app_role');
BEGIN
  IF NOT has_table_privilege(runtime_role, 'public.card_dependency_sets', 'SELECT,INSERT,UPDATE')
     OR NOT has_table_privilege(runtime_role, 'public.card_dependencies', 'SELECT,INSERT,DELETE')
     OR NOT has_table_privilege(runtime_role, 'public.card_dependency_history', 'SELECT,INSERT')
     OR NOT has_table_privilege(runtime_role, 'public.card_successions', 'SELECT,INSERT') THEN
    RAISE EXCEPTION 'Cards runtime ACL incomplete for role %', runtime_role;
  END IF;
END $$;
COMMIT;
