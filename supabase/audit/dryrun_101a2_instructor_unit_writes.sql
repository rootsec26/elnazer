-- DRY-RUN 101a2_instructor_unit_writes — DO-block format; migration executed via EXECUTE per statement; all rolls back via exception.
DO $dryrun$
DECLARE
  v_report TEXT := '';
  v_cnt INT;
BEGIN
  PERFORM set_config('lock_timeout','3s',true);
  PERFORM set_config('statement_timeout','30s',true);
  EXECUTE $mig$-- =====================================================================
-- Migration 101a-2: instructor write access on unit_* content tables
--
-- 101a left unit_videos/unit_files/unit_vocabulary admin-only because
-- they have no owner column. This adds instructor access via the unit
-- owner chain WITHOUT subqueries inside policies (recursion-safe):
--
--   is_unit_instructor(unit_id): units.uuid_id = auth.uid()'s unit —
--   VERIFIED: units.id is INTEGER while unit_*.unit_id is UUID, so the
--   join key is units.uuid_id (the uuid column), NOT units.id.
--   units.user_id is the creator/owner column (verified exists).
--
-- Policies added alongside the existing admin-only ones (OR logic).
-- Teachers still CANNOT write other teachers' units.
-- =====================================================================

CREATE OR REPLACE FUNCTION public.is_unit_instructor(p_unit_id uuid)
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $$
    SELECT EXISTS (
        SELECT 1 FROM public.units u
        WHERE u.uuid_id = p_unit_id
          AND u.user_id = auth.uid()
    );
$$$mig$;
  EXECUTE $mig$REVOKE ALL ON FUNCTION public.is_unit_instructor(uuid) FROM PUBLIC, anon$mig$;
  EXECUTE $mig$GRANT EXECUTE ON FUNCTION public.is_unit_instructor(uuid) TO authenticated, service_role$mig$;
  EXECUTE $mig$-- unit_videos / unit_files / unit_vocabulary: instructor-of-unit writes
DROP POLICY IF EXISTS "unit_videos_instructor_write" ON public.unit_videos$mig$;
  EXECUTE $mig$CREATE POLICY "unit_videos_instructor_write" ON public.unit_videos
    FOR ALL TO authenticated
    USING (public.is_unit_instructor(unit_id))
    WITH CHECK (public.is_unit_instructor(unit_id))$mig$;
  EXECUTE $mig$DROP POLICY IF EXISTS "unit_files_instructor_write" ON public.unit_files$mig$;
  EXECUTE $mig$CREATE POLICY "unit_files_instructor_write" ON public.unit_files
    FOR ALL TO authenticated
    USING (public.is_unit_instructor(unit_id))
    WITH CHECK (public.is_unit_instructor(unit_id))$mig$;
  EXECUTE $mig$DROP POLICY IF EXISTS "unit_vocabulary_instructor_write" ON public.unit_vocabulary$mig$;
  EXECUTE $mig$CREATE POLICY "unit_vocabulary_instructor_write" ON public.unit_vocabulary
    FOR ALL TO authenticated
    USING (public.is_unit_instructor(unit_id))
    WITH CHECK (public.is_unit_instructor(unit_id))$mig$;
  EXECUTE $mig$-- unit_announcements already allows created_by = auth.uid() (101a).

-- =====================================================================
-- Manual verification:
--   -- unit owner INSERT/UPDATE/DELETE on own unit's videos/files → OK
--   -- other teacher → denied; admin → OK (admin policy still there)
-- =====================================================================

-- =====================================================================
-- ROLLBACK
-- =====================================================================
-- DROP POLICY IF EXISTS "unit_videos_instructor_write" ON public.unit_videos;
-- DROP POLICY IF EXISTS "unit_files_instructor_write" ON public.unit_files;
-- DROP POLICY IF EXISTS "unit_vocabulary_instructor_write" ON public.unit_vocabulary;
-- DROP FUNCTION IF EXISTS public.is_unit_instructor(uuid);$mig$;

  -- ===== probes =====
  BEGIN DELETE FROM public.course_files; GET DIAGNOSTICS v_cnt=ROW_COUNT; v_report:=v_report||format('P1 del course_files=%s %s\n',v_cnt,CASE WHEN v_cnt=0 THEN 'PASS' ELSE 'FAIL' END); EXCEPTION WHEN OTHERS THEN v_report:=v_report||'P1 -> '||SQLERRM||E'\n'; END;
  BEGIN SELECT count(*) INTO v_cnt FROM public.course_access_codes; v_report:=v_report||format('P2 read codes n=%s\n',v_cnt); EXCEPTION WHEN OTHERS THEN v_report:=v_report||'P2 -> '||SQLERRM||E'\n'; END;
  BEGIN UPDATE public.profiles SET points=99999 WHERE id=auth.uid(); v_report:=v_report||'P3 own points NO-ERROR\n'; EXCEPTION WHEN OTHERS THEN v_report:=v_report||'P3 -> '||SQLERRM||E'\n'; END;
  BEGIN UPDATE public.quiz_attempts SET score=100 WHERE user_id=auth.uid(); v_report:=v_report||'P4 quiz score NO-ERROR\n'; EXCEPTION WHEN OTHERS THEN v_report:=v_report||'P4 -> '||SQLERRM||E'\n'; END;
  BEGIN INSERT INTO public.notifications(user_id,title,message) SELECT id,'x','y' FROM public.profiles WHERE id<>auth.uid() LIMIT 1; v_report:=v_report||'P5 notify-other NO-ERROR\n'; EXCEPTION WHEN OTHERS THEN v_report:=v_report||'P5 -> '||SQLERRM||E'\n'; END;
  RAISE EXCEPTION 'DRY_RUN_ROLLBACK%', E'\n' || v_report;
END $dryrun$;
