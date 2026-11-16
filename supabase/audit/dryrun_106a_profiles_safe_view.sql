-- DRY-RUN 106a_profiles_safe_view — DO-block format; migration executed via EXECUTE per statement; all rolls back via exception.
DO $dryrun$
DECLARE
  v_report TEXT := '';
  v_cnt INT;
BEGIN
  PERFORM set_config('lock_timeout','3s',true);
  PERFORM set_config('statement_timeout','30s',true);
  EXECUTE $mig$-- =====================================================================
-- Migration 106a: B2 profiles — safe public view + self RPC + helpers
-- (additive only; tightening happens in 106b AFTER frontend deploy)
--
-- public_profiles_safe exposes ONLY non-sensitive columns. No email,
-- phone, is_banned, device_*, certificates, role internals.
-- get_my_profile() returns the caller's FULL own row (self-service).
-- Helper functions are SECURITY DEFINER STABLE so 106b's RLS policy
-- can check "is this student mine" without infinite recursion
-- (the project previously hit fix_500_errors from recursive policies).
-- =====================================================================

-- ---------- 1. Safe public view (authenticated only) ----------
CREATE OR REPLACE VIEW public.public_profiles_safe
WITH (security_invoker = true) AS
SELECT
    id,
    display_name,
    username,
    avatar_url,
    academic_level,
    points,
    level
FROM public.profiles$mig$;
  EXECUTE $mig$REVOKE ALL ON public.public_profiles_safe FROM PUBLIC, anon$mig$;
  EXECUTE $mig$GRANT SELECT ON public.public_profiles_safe TO authenticated, service_role$mig$;
  EXECUTE $mig$-- ---------- 2. Self profile RPC (full own row) ----------
CREATE OR REPLACE FUNCTION public.get_my_profile()
RETURNS SETOF public.profiles
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $$
    SELECT * FROM public.profiles WHERE id = auth.uid();
$$$mig$;
  EXECUTE $mig$REVOKE ALL ON FUNCTION public.get_my_profile() FROM PUBLIC, anon$mig$;
  EXECUTE $mig$GRANT EXECUTE ON FUNCTION public.get_my_profile() TO authenticated, service_role$mig$;
  EXECUTE $mig$-- ---------- 3. Helpers for 106b (no recursion) ----------
-- Is the caller an instructor whose courses this student is enrolled in?
CREATE OR REPLACE FUNCTION public.is_instructor_of_student(p_student_id uuid)
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $$
    SELECT EXISTS (
        SELECT 1
        FROM public.enrollments e
        JOIN public.courses c ON c.id = e.course_id
        WHERE e.student_id = p_student_id
          AND c.instructor_id = auth.uid()
    );
$$$mig$;
  EXECUTE $mig$REVOKE ALL ON FUNCTION public.is_instructor_of_student(uuid) FROM PUBLIC, anon$mig$;
  EXECUTE $mig$GRANT EXECUTE ON FUNCTION public.is_instructor_of_student(uuid) TO authenticated, service_role$mig$;
  EXECUTE $mig$-- Convenience: caller is admin (delegates to existing is_admin).
-- (is_admin already exists — reused directly by 106b.)

-- =====================================================================
-- Manual verification:
--   SELECT * FROM public_profiles_safe;            -- authenticated OK
--   SELECT * FROM public_profiles_safe;            -- anon → permission denied
--   SELECT * FROM get_my_profile();                -- own full row
-- =====================================================================

-- =====================================================================
-- ROLLBACK
-- =====================================================================
-- DROP VIEW IF EXISTS public.public_profiles_safe;
-- DROP FUNCTION IF EXISTS public.get_my_profile();
-- DROP FUNCTION IF EXISTS public.is_instructor_of_student(uuid);$mig$;

  -- ===== probes =====
  BEGIN DELETE FROM public.course_files; GET DIAGNOSTICS v_cnt=ROW_COUNT; v_report:=v_report||format('P1 del course_files=%s %s\n',v_cnt,CASE WHEN v_cnt=0 THEN 'PASS' ELSE 'FAIL' END); EXCEPTION WHEN OTHERS THEN v_report:=v_report||'P1 -> '||SQLERRM||E'\n'; END;
  BEGIN SELECT count(*) INTO v_cnt FROM public.course_access_codes; v_report:=v_report||format('P2 read codes n=%s\n',v_cnt); EXCEPTION WHEN OTHERS THEN v_report:=v_report||'P2 -> '||SQLERRM||E'\n'; END;
  BEGIN UPDATE public.profiles SET points=99999 WHERE id=auth.uid(); v_report:=v_report||'P3 own points NO-ERROR\n'; EXCEPTION WHEN OTHERS THEN v_report:=v_report||'P3 -> '||SQLERRM||E'\n'; END;
  BEGIN UPDATE public.quiz_attempts SET score=100 WHERE user_id=auth.uid(); v_report:=v_report||'P4 quiz score NO-ERROR\n'; EXCEPTION WHEN OTHERS THEN v_report:=v_report||'P4 -> '||SQLERRM||E'\n'; END;
  BEGIN INSERT INTO public.notifications(user_id,title,message) SELECT id,'x','y' FROM public.profiles WHERE id<>auth.uid() LIMIT 1; v_report:=v_report||'P5 notify-other NO-ERROR\n'; EXCEPTION WHEN OTHERS THEN v_report:=v_report||'P5 -> '||SQLERRM||E'\n'; END;
  RAISE EXCEPTION 'DRY_RUN_ROLLBACK%', E'\n' || v_report;
END $dryrun$;
