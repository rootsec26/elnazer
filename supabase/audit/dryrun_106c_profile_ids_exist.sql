-- DRY-RUN 106c_profile_ids_exist — DO-block format; migration executed via EXECUTE per statement; all rolls back via exception.
DO $dryrun$
DECLARE
  v_report TEXT := '';
  v_cnt INT;
BEGIN
  PERFORM set_config('lock_timeout','3s',true);
  PERFORM set_config('statement_timeout','30s',true);
  EXECUTE $mig$-- =====================================================================
-- Migration 106c: profile_ids_exist(uuid[]) — existence check RPC
--
-- SAFE TO APPLY BEFORE the frontend deploy: it only ADDS a function.
--
-- Purpose: AuthCallbackPage.emailHasProfile resolves auth user ids by
-- email (all_users_view) then checks whether any of them has a profiles
-- row. After 106b restricts profiles SELECT, a student can no longer see
-- other users' profile rows, so the check must go through a narrow
-- SECURITY DEFINER RPC that returns ONLY the ids that exist — no other
-- columns, no row data.
--
-- Disclosure note: caller must already know the candidate ids (they come
-- from all_users_view, which is already readable). The function reveals
-- only "does a profiles row exist for this id" — same information the
-- old direct SELECT exposed.
-- =====================================================================

CREATE OR REPLACE FUNCTION public.profile_ids_exist(p_ids uuid[])
RETURNS SETOF uuid
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $$
    SELECT p.id
    FROM public.profiles p
    WHERE p.id = ANY (p_ids);
$$$mig$;
  EXECUTE $mig$REVOKE ALL ON FUNCTION public.profile_ids_exist(uuid[]) FROM PUBLIC, anon$mig$;
  EXECUTE $mig$GRANT EXECUTE ON FUNCTION public.profile_ids_exist(uuid[]) TO authenticated, service_role$mig$;

  -- ===== probes =====
  -- student can check existence of arbitrary ids (intended — ids come from all_users_view)
  PERFORM set_config('request.jwt.claims', json_build_object('sub','6393511e-d8ac-482d-b2aa-377da1f85852','role','authenticated')::text, true);
  EXECUTE 'SET LOCAL ROLE authenticated';
  BEGIN SELECT count(*) INTO v_cnt FROM public.profile_ids_exist(ARRAY['6393511e-d8ac-482d-b2aa-377da1f85852','d45c444e-b60a-498e-a4c0-f35c270a1773']::uuid[]); v_report:=v_report||format('C1 student rpc n=%s (expect >=1 if ids have profiles)\n',v_cnt); EXCEPTION WHEN OTHERS THEN v_report:=v_report||'C1 -> '||SQLERRM||E'\n'; END;
  BEGIN SELECT count(*) INTO v_cnt FROM public.profile_ids_exist(ARRAY['00000000-0000-0000-0000-000000000000']::uuid[]); v_report:=v_report||format('C2 nonexistent id n=%s (expect 0) %s\n',v_cnt,CASE WHEN v_cnt=0 THEN 'PASS' ELSE 'FAIL' END); EXCEPTION WHEN OTHERS THEN v_report:=v_report||'C2 -> '||SQLERRM||E'\n'; END;
  -- anon must be denied EXECUTE
  EXECUTE 'RESET ROLE';
  PERFORM set_config('request.jwt.claims', json_build_object('role','anon')::text, true);
  EXECUTE 'SET LOCAL ROLE anon';
  BEGIN SELECT count(*) INTO v_cnt FROM public.profile_ids_exist(ARRAY['6393511e-d8ac-482d-b2aa-377da1f85852']::uuid[]); v_report:=v_report||'C3 anon rpc NO-ERROR -> FAIL'||E'\n'; EXCEPTION WHEN OTHERS THEN v_report:=v_report||'C3 anon denied PASS ('||SQLERRM||')'||E'\n'; END;
  EXECUTE 'RESET ROLE';
  RAISE EXCEPTION 'DRY_RUN_ROLLBACK%', E'\n' || v_report;
END $dryrun$;
