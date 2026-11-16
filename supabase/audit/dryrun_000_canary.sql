-- DRY-RUN CANARY — run FIRST. Creates temp objects, raises exception; verify
-- schema_fingerprint hash is UNCHANGED afterwards. If it changed, rollback is
-- broken — STOP everything.
DO $dryrun$
DECLARE v_report TEXT := '';
BEGIN
  PERFORM set_config('lock_timeout','3s',true);
  PERFORM set_config('statement_timeout','30s',true);
  CREATE TABLE IF NOT EXISTS public._dryrun_canary(id int);
  CREATE OR REPLACE FUNCTION public._dryrun_canary_fn() RETURNS int LANGUAGE sql AS $$ SELECT 1 $$;
  CREATE POLICY _dryrun_canary_pol ON public._dryrun_canary FOR SELECT USING (true);
  INSERT INTO public._dryrun_canary VALUES (1);
  v_report := v_report || 'canary objects created OK' || E'\n';
  RAISE EXCEPTION 'DRY_RUN_ROLLBACK%', E'\n' || v_report;
END $dryrun$;
