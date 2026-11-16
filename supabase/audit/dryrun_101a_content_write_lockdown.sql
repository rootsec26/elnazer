-- DRY-RUN 101a_content_write_lockdown — DO-block format; migration executed via EXECUTE per statement; all rolls back via exception.
DO $dryrun$
DECLARE
  v_report TEXT := '';
  v_cnt INT;
BEGIN
  PERFORM set_config('lock_timeout','3s',true);
  PERFORM set_config('statement_timeout','30s',true);
  EXECUTE $mig$-- =====================================================================
-- Migration 101a: Content WRITE lockdown (safe to apply standalone)
--
-- Problem: permissive ALL/INSERT/UPDATE/DELETE policies let ANY
-- authenticated user write content tables:
--   course_files    -> "files_all"        ALL authenticated USING(true)
--   course_videos   -> "videos_all"       ALL authenticated USING(true)
--   content_items   -> insert/update/delete WHERE auth.uid() IS NOT NULL
--   summaries       -> "summaries_all"    ALL authenticated USING(true)
--   units/unit_videos/unit_files/unit_announcements
--                   -> "Teachers can manage" trusts
--                      raw_user_meta_data->>'role' — CLIENT-WRITABLE via
--                      supabase.auth.updateUser({data:{role:'teacher'}})
--                      → any user can self-promote to "teacher". FIXED here.
--
-- New rule: writes = admin (is_admin) OR instructor of the course
-- (courses.instructor_id) OR owner column where it exists
-- (units.user_id, unit_announcements.created_by, summaries.user_id).
-- service_role / SECURITY DEFINER functions (postgres) unaffected.
--
-- SELECT policies are NOT touched here — that is migration 101b.
-- =====================================================================

-- Helper: is the caller the instructor of this course? (SECURITY DEFINER
-- STABLE so it can read courses/admins inside RLS without recursion.)
CREATE OR REPLACE FUNCTION public.is_course_instructor(p_course_id uuid)
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $$
    SELECT EXISTS (
        SELECT 1 FROM public.courses c
        WHERE c.id = p_course_id
          AND c.instructor_id = auth.uid()
    );
$$$mig$;
  EXECUTE $mig$REVOKE ALL ON FUNCTION public.is_course_instructor(uuid) FROM PUBLIC, anon$mig$;
  EXECUTE $mig$GRANT EXECUTE ON FUNCTION public.is_course_instructor(uuid) TO authenticated, service_role$mig$;
  EXECUTE $mig$-- ---------- course_files ----------
DROP POLICY IF EXISTS "files_all" ON public.course_files$mig$;
  EXECUTE $mig$DROP POLICY IF EXISTS "course_files_insert_instructor" ON public.course_files$mig$;
  EXECUTE $mig$DROP POLICY IF EXISTS "course_files_update_instructor" ON public.course_files$mig$;
  EXECUTE $mig$DROP POLICY IF EXISTS "course_files_delete_instructor" ON public.course_files$mig$;
  EXECUTE $mig$CREATE POLICY "course_files_insert_instructor" ON public.course_files
    FOR INSERT TO authenticated
    WITH CHECK (public.is_admin(auth.uid()) OR public.is_course_instructor(course_id))$mig$;
  EXECUTE $mig$CREATE POLICY "course_files_update_instructor" ON public.course_files
    FOR UPDATE TO authenticated
    USING (public.is_admin(auth.uid()) OR public.is_course_instructor(course_id))
    WITH CHECK (public.is_admin(auth.uid()) OR public.is_course_instructor(course_id))$mig$;
  EXECUTE $mig$CREATE POLICY "course_files_delete_instructor" ON public.course_files
    FOR DELETE TO authenticated
    USING (public.is_admin(auth.uid()) OR public.is_course_instructor(course_id))$mig$;
  EXECUTE $mig$-- ---------- course_videos ----------
DROP POLICY IF EXISTS "videos_all" ON public.course_videos$mig$;
  EXECUTE $mig$DROP POLICY IF EXISTS "course_videos_insert_instructor" ON public.course_videos$mig$;
  EXECUTE $mig$DROP POLICY IF EXISTS "course_videos_update_instructor" ON public.course_videos$mig$;
  EXECUTE $mig$DROP POLICY IF EXISTS "course_videos_delete_instructor" ON public.course_videos$mig$;
  EXECUTE $mig$CREATE POLICY "course_videos_insert_instructor" ON public.course_videos
    FOR INSERT TO authenticated
    WITH CHECK (public.is_admin(auth.uid()) OR public.is_course_instructor(course_id))$mig$;
  EXECUTE $mig$CREATE POLICY "course_videos_update_instructor" ON public.course_videos
    FOR UPDATE TO authenticated
    USING (public.is_admin(auth.uid()) OR public.is_course_instructor(course_id))
    WITH CHECK (public.is_admin(auth.uid()) OR public.is_course_instructor(course_id))$mig$;
  EXECUTE $mig$CREATE POLICY "course_videos_delete_instructor" ON public.course_videos
    FOR DELETE TO authenticated
    USING (public.is_admin(auth.uid()) OR public.is_course_instructor(course_id))$mig$;
  EXECUTE $mig$-- ---------- content_items ----------
DROP POLICY IF EXISTS "content_items_insert_auth" ON public.content_items$mig$;
  EXECUTE $mig$DROP POLICY IF EXISTS "content_items_update_auth" ON public.content_items$mig$;
  EXECUTE $mig$DROP POLICY IF EXISTS "content_items_delete_auth" ON public.content_items$mig$;
  EXECUTE $mig$DROP POLICY IF EXISTS "content_items_insert_instructor" ON public.content_items$mig$;
  EXECUTE $mig$DROP POLICY IF EXISTS "content_items_update_instructor" ON public.content_items$mig$;
  EXECUTE $mig$DROP POLICY IF EXISTS "content_items_delete_instructor" ON public.content_items$mig$;
  EXECUTE $mig$CREATE POLICY "content_items_insert_instructor" ON public.content_items
    FOR INSERT TO authenticated
    WITH CHECK (public.is_admin(auth.uid()) OR public.is_course_instructor(course_id))$mig$;
  EXECUTE $mig$CREATE POLICY "content_items_update_instructor" ON public.content_items
    FOR UPDATE TO authenticated
    USING (public.is_admin(auth.uid()) OR public.is_course_instructor(course_id))
    WITH CHECK (public.is_admin(auth.uid()) OR public.is_course_instructor(course_id))$mig$;
  EXECUTE $mig$CREATE POLICY "content_items_delete_instructor" ON public.content_items
    FOR DELETE TO authenticated
    USING (public.is_admin(auth.uid()) OR public.is_course_instructor(course_id))$mig$;
  EXECUTE $mig$-- ---------- summaries ----------
DROP POLICY IF EXISTS "summaries_all" ON public.summaries$mig$;
  EXECUTE $mig$-- Keep "Users can create summaries" (INSERT own user_id) — teacher/admin
-- upload flow. Admin manage policies already exist.

-- ---------- units (owner col: user_id) ----------
DROP POLICY IF EXISTS "Teachers can manage units" ON public.units$mig$;
  EXECUTE $mig$DROP POLICY IF EXISTS "units_write_owner_or_admin" ON public.units$mig$;
  EXECUTE $mig$CREATE POLICY "units_write_owner_or_admin" ON public.units
    FOR ALL TO authenticated
    USING (public.is_admin(auth.uid()) OR user_id = auth.uid())
    WITH CHECK (public.is_admin(auth.uid()) OR user_id = auth.uid())$mig$;
  EXECUTE $mig$-- ---------- unit_videos / unit_files (no owner col → admin only;
-- teacher self-service needs a real teachers table — documented gap) --
DROP POLICY IF EXISTS "Teachers can manage videos" ON public.unit_videos$mig$;
  EXECUTE $mig$DROP POLICY IF EXISTS "unit_videos_admin_write" ON public.unit_videos$mig$;
  EXECUTE $mig$CREATE POLICY "unit_videos_admin_write" ON public.unit_videos
    FOR ALL TO authenticated
    USING (public.is_admin(auth.uid()))
    WITH CHECK (public.is_admin(auth.uid()))$mig$;
  EXECUTE $mig$DROP POLICY IF EXISTS "Teachers can manage files" ON public.unit_files$mig$;
  EXECUTE $mig$DROP POLICY IF EXISTS "unit_files_admin_write" ON public.unit_files$mig$;
  EXECUTE $mig$CREATE POLICY "unit_files_admin_write" ON public.unit_files
    FOR ALL TO authenticated
    USING (public.is_admin(auth.uid()))
    WITH CHECK (public.is_admin(auth.uid()))$mig$;
  EXECUTE $mig$-- ---------- unit_announcements (owner col: created_by) ----------
DROP POLICY IF EXISTS "Teachers can manage announcements" ON public.unit_announcements$mig$;
  EXECUTE $mig$DROP POLICY IF EXISTS "unit_announcements_write_owner_or_admin" ON public.unit_announcements$mig$;
  EXECUTE $mig$CREATE POLICY "unit_announcements_write_owner_or_admin" ON public.unit_announcements
    FOR ALL TO authenticated
    USING (public.is_admin(auth.uid()) OR created_by = auth.uid())
    WITH CHECK (public.is_admin(auth.uid()) OR created_by = auth.uid())$mig$;
  EXECUTE $mig$-- =====================================================================
-- Manual verification:
--   -- as a plain student: INSERT/UPDATE/DELETE on course_files,
--   --   course_videos, content_items, summaries(update), units,
--   --   unit_videos, unit_files, unit_announcements → all FAIL
--   -- as course instructor: write own course's files/videos → OK
--   -- as admin: everything → OK
--   -- service_role / edge functions → unaffected
-- =====================================================================

-- =====================================================================
-- ROLLBACK
-- =====================================================================
-- DROP POLICY IF EXISTS "course_files_insert_instructor" ON public.course_files;
-- DROP POLICY IF EXISTS "course_files_update_instructor" ON public.course_files;
-- DROP POLICY IF EXISTS "course_files_delete_instructor" ON public.course_files;
-- DROP POLICY IF EXISTS "course_videos_insert_instructor" ON public.course_videos;
-- DROP POLICY IF EXISTS "course_videos_update_instructor" ON public.course_videos;
-- DROP POLICY IF EXISTS "course_videos_delete_instructor" ON public.course_videos;
-- DROP POLICY IF EXISTS "content_items_insert_instructor" ON public.content_items;
-- DROP POLICY IF EXISTS "content_items_update_instructor" ON public.content_items;
-- DROP POLICY IF EXISTS "content_items_delete_instructor" ON public.content_items;
-- DROP POLICY IF EXISTS "units_write_owner_or_admin" ON public.units;
-- DROP POLICY IF EXISTS "unit_videos_admin_write" ON public.unit_videos;
-- DROP POLICY IF EXISTS "unit_files_admin_write" ON public.unit_files;
-- DROP POLICY IF EXISTS "unit_announcements_write_owner_or_admin" ON public.unit_announcements;
-- DROP FUNCTION IF EXISTS public.is_course_instructor(uuid);
-- CREATE POLICY "files_all" ON public.course_files FOR ALL TO authenticated USING (true) WITH CHECK (true);
-- CREATE POLICY "videos_all" ON public.course_videos FOR ALL TO authenticated USING (true) WITH CHECK (true);
-- CREATE POLICY "content_items_insert_auth" ON public.content_items FOR INSERT TO public WITH CHECK (auth.uid() IS NOT NULL);
-- CREATE POLICY "content_items_update_auth" ON public.content_items FOR UPDATE TO public USING (auth.uid() IS NOT NULL);
-- CREATE POLICY "content_items_delete_auth" ON public.content_items FOR DELETE TO public USING (auth.uid() IS NOT NULL);
-- CREATE POLICY "summaries_all" ON public.summaries FOR ALL TO authenticated USING (true) WITH CHECK (true);$mig$;

  -- ===== probes =====
  BEGIN DELETE FROM public.course_files; GET DIAGNOSTICS v_cnt=ROW_COUNT; v_report:=v_report||format('P1 del course_files=%s %s\n',v_cnt,CASE WHEN v_cnt=0 THEN 'PASS' ELSE 'FAIL' END); EXCEPTION WHEN OTHERS THEN v_report:=v_report||'P1 -> '||SQLERRM||E'\n'; END;
  BEGIN SELECT count(*) INTO v_cnt FROM public.course_access_codes; v_report:=v_report||format('P2 read codes n=%s\n',v_cnt); EXCEPTION WHEN OTHERS THEN v_report:=v_report||'P2 -> '||SQLERRM||E'\n'; END;
  BEGIN UPDATE public.profiles SET points=99999 WHERE id=auth.uid(); v_report:=v_report||'P3 own points NO-ERROR\n'; EXCEPTION WHEN OTHERS THEN v_report:=v_report||'P3 -> '||SQLERRM||E'\n'; END;
  BEGIN UPDATE public.quiz_attempts SET score=100 WHERE user_id=auth.uid(); v_report:=v_report||'P4 quiz score NO-ERROR\n'; EXCEPTION WHEN OTHERS THEN v_report:=v_report||'P4 -> '||SQLERRM||E'\n'; END;
  BEGIN INSERT INTO public.notifications(user_id,title,message) SELECT id,'x','y' FROM public.profiles WHERE id<>auth.uid() LIMIT 1; v_report:=v_report||'P5 notify-other NO-ERROR\n'; EXCEPTION WHEN OTHERS THEN v_report:=v_report||'P5 -> '||SQLERRM||E'\n'; END;
  RAISE EXCEPTION 'DRY_RUN_ROLLBACK%', E'\n' || v_report;
END $dryrun$;
