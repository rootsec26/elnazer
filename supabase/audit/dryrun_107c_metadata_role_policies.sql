-- DRY-RUN 107c_metadata_role_policies — transaction + probes + ROLLBACK. Non-transactional stmts: none.
BEGIN;
SET LOCAL lock_timeout='3s'; SET LOCAL statement_timeout='60s';

-- =====================================================================
-- Migration 107c: remove remaining raw_user_meta_data role-trust policies
--
-- pg_policies sweep found policies still authorizing via
-- raw_user_meta_data->>'role' — CLIENT-WRITABLE via
-- supabase.auth.updateUser({data:{role:'teacher'|'admin'}}) → privesc:
--
--   secret_room_codes."Admins can manage secret room codes" (ALL)
--   news."news_delete_admin_and_super_only"               (DELETE)
--   unit_vocabulary."Teachers can manage vocabulary"      (ALL)
--     (unit_vocabulary has NO owner column → admin-only writes)
--
-- Replaced with is_admin() / created_by ownership. Admin Realtime and
-- admin panels keep working (is_admin reads admins table).
-- =====================================================================

-- secret_room_codes: admin manage via admins table only
DROP POLICY IF EXISTS "Admins can manage secret room codes" ON public.secret_room_codes;
DROP POLICY IF EXISTS "secret_room_codes_admin_manage" ON public.secret_room_codes;
CREATE POLICY "secret_room_codes_admin_manage" ON public.secret_room_codes
    FOR ALL TO authenticated
    USING (public.is_admin(auth.uid()))
    WITH CHECK (public.is_admin(auth.uid()));

-- news: delete restricted to admin (created_by kept for owner edits
-- only if an UPDATE policy exists — none found metadata-based for update)
DROP POLICY IF EXISTS "news_delete_admin_and_super_only" ON public.news;
DROP POLICY IF EXISTS "news_delete_admin_only" ON public.news;
CREATE POLICY "news_delete_admin_only" ON public.news
    FOR DELETE TO authenticated
    USING (public.is_admin(auth.uid()));

-- unit_vocabulary: no owner column → admin-only writes
DROP POLICY IF EXISTS "Teachers can manage vocabulary" ON public.unit_vocabulary;
DROP POLICY IF EXISTS "unit_vocabulary_admin_write" ON public.unit_vocabulary;
CREATE POLICY "unit_vocabulary_admin_write" ON public.unit_vocabulary
    FOR ALL TO authenticated
    USING (public.is_admin(auth.uid()))
    WITH CHECK (public.is_admin(auth.uid()));

-- =====================================================================
-- Manual verification:
--   -- set user_metadata.role='admin' via auth.updateUser → still cannot
--   --   manage secret_room_codes / delete news / write unit_vocabulary
--   -- real admin → everything works
-- =====================================================================

-- =====================================================================
-- ROLLBACK
-- =====================================================================
-- Recreate the three original policies with their previous
-- raw_user_meta_data expressions (see pg_policies dump / earlier audit).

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
