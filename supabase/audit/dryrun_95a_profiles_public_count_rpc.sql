-- DRY-RUN 95a_profiles_public_count_rpc — transaction + probes + ROLLBACK. Non-transactional stmts: none.
BEGIN;
SET LOCAL lock_timeout='3s'; SET LOCAL statement_timeout='60s';

-- =====================================================================
-- Migration 95a: get_public_student_count() — anon-safe counter RPC
--
-- SAFE TO APPLY BEFORE the frontend deploy: it only ADDS a function.
-- The homepage still uses the old profiles count query until the new
-- frontend is live; nothing breaks either way.
--
-- Purpose: after 95b closes anonymous SELECT on profiles, the homepage
-- stats counter (src/pages/HomePage.tsx) needs a narrow RPC that returns
-- a single number — no row data.
-- =====================================================================

CREATE OR REPLACE FUNCTION public.get_public_student_count()
RETURNS BIGINT
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $$
    SELECT COUNT(*)::BIGINT FROM public.profiles;
$$;

REVOKE ALL ON FUNCTION public.get_public_student_count() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.get_public_student_count() TO anon, authenticated;

-- =====================================================================
-- ROLLBACK
-- =====================================================================
-- DROP FUNCTION IF EXISTS public.get_public_student_count();

SELECT set_config('request.jwt.claims', json_build_object('sub',(SELECT id::text FROM public.profiles LIMIT 1),'role','authenticated')::text, true);
SET LOCAL ROLE authenticated;
DO $probe$ DECLARE v_report TEXT:=''; v_cnt INT; BEGIN
  BEGIN DELETE FROM public.course_files; GET DIAGNOSTICS v_cnt=ROW_COUNT; v_report:=v_report||format('P1 del course_files=%s %s\n',v_cnt,CASE WHEN v_cnt=0 THEN 'PASS' ELSE 'FAIL' END); EXCEPTION WHEN OTHERS THEN v_report:=v_report||'P1 -> '||SQLERRM||E'\n'; END;
  BEGIN SELECT count(*) INTO v_cnt FROM public.course_access_codes; v_report:=v_report||format('P2 read codes n=%s\n',v_cnt); EXCEPTION WHEN OTHERS THEN v_report:=v_report||'P2 -> '||SQLERRM||E'\n'; END;
  BEGIN UPDATE public.profiles SET points=99999 WHERE id=auth.uid(); v_report:=v_report||'P3 own points NO-ERROR(check 104)\n'; EXCEPTION WHEN OTHERS THEN v_report:=v_report||'P3 -> '||SQLERRM||E'\n'; END;
  BEGIN UPDATE public.quiz_attempts SET score=100 WHERE user_id=auth.uid(); v_report:=v_report||'P4 quiz score NO-ERROR(check 103)\n'; EXCEPTION WHEN OTHERS THEN v_report:=v_report||'P4 -> '||SQLERRM||E'\n'; END;
  BEGIN INSERT INTO public.notifications(user_id,title,message) SELECT id,'x','y' FROM public.profiles WHERE id<>auth.uid() LIMIT 1; v_report:=v_report||'P5 notify-other NO-ERROR(check 105)\n'; EXCEPTION WHEN OTHERS THEN v_report:=v_report||'P5 -> '||SQLERRM||E'\n'; END;
  RAISE NOTICE '%', v_report;
END $probe$;
ROLLBACK;
