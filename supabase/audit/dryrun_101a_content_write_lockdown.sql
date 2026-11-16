-- DRY-RUN 101a_content_write_lockdown — DO-block format; migration executed via EXECUTE per statement; all rolls back via exception.
DO $dryrun$
DECLARE
  v_report TEXT := '';
  v_cnt INT;
BEGIN
  PERFORM set_config('lock_timeout','3s',true);
  PERFORM set_config('statement_timeout','30s',true);
  -- ===== PRE probes: CURRENT live policies (before migration applies) =====
  PERFORM set_config('request.jwt.claims', json_build_object('sub','d45c444e-b60a-498e-a4c0-f35c270a1773','role','authenticated')::text, true);
  EXECUTE 'SET LOCAL ROLE authenticated';
  v_report := v_report || format('PRE-IDENTITY admin cur=%s uid=%s\n', current_user, auth.uid());
  BEGIN INSERT INTO public.unit_files(unit_id,title,file_type,file_url) VALUES('00000000-0000-0000-0000-000000000000','pre-probe','notes','u'); GET DIAGNOSTICS v_cnt=ROW_COUNT; v_report:=v_report||format('PRE-A1 admin unit_files insert rows=%s\n',v_cnt); EXCEPTION WHEN OTHERS THEN v_report:=v_report||'PRE-A1 -> '||SQLERRM||E'\n'; END;
  BEGIN INSERT INTO public.unit_videos(unit_id,title,video_url,video_type) VALUES('00000000-0000-0000-0000-000000000000','pre-probe','u','youtube'); GET DIAGNOSTICS v_cnt=ROW_COUNT; v_report:=v_report||format('PRE-A2 admin unit_videos insert rows=%s\n',v_cnt); EXCEPTION WHEN OTHERS THEN v_report:=v_report||'PRE-A2 -> '||SQLERRM||E'\n'; END;
  BEGIN INSERT INTO public.news(title,content) VALUES('pre-probe','pre-probe'); GET DIAGNOSTICS v_cnt=ROW_COUNT; v_report:=v_report||format('PRE-A3 admin news insert rows=%s\n',v_cnt); EXCEPTION WHEN OTHERS THEN v_report:=v_report||'PRE-A3 -> '||SQLERRM||E'\n'; END;
  BEGIN INSERT INTO public.unit_vocabulary(unit_id,word,meaning_arabic) SELECT unit_id,'pre','pre' FROM public.unit_vocabulary LIMIT 1; GET DIAGNOSTICS v_cnt=ROW_COUNT; v_report:=v_report||format('PRE-A4 admin vocab insert rows=%s\n',v_cnt); EXCEPTION WHEN OTHERS THEN v_report:=v_report||'PRE-A4 -> '||SQLERRM||E'\n'; END;
  BEGIN INSERT INTO public.secret_room_codes(code) VALUES('PRE-ADM'); GET DIAGNOSTICS v_cnt=ROW_COUNT; v_report:=v_report||format('PRE-A5 admin secret_room insert rows=%s\n',v_cnt); EXCEPTION WHEN OTHERS THEN v_report:=v_report||'PRE-A5 -> '||SQLERRM||E'\n'; END;
  PERFORM set_config('request.jwt.claims', json_build_object('sub','6393511e-d8ac-482d-b2aa-377da1f85852','role','authenticated')::text, true);
  BEGIN INSERT INTO public.unit_files(unit_id,title,file_type,file_url) VALUES('00000000-0000-0000-0000-000000000000','pre-probe','notes','u'); GET DIAGNOSTICS v_cnt=ROW_COUNT; v_report:=v_report||format('PRE-S1 student unit_files insert rows=%s\n',v_cnt); EXCEPTION WHEN OTHERS THEN v_report:=v_report||'PRE-S1 -> '||SQLERRM||E'\n'; END;
  BEGIN INSERT INTO public.news(title,content) VALUES('pre-probe','pre-probe'); GET DIAGNOSTICS v_cnt=ROW_COUNT; v_report:=v_report||format('PRE-S2 student news insert rows=%s\n',v_cnt); EXCEPTION WHEN OTHERS THEN v_report:=v_report||'PRE-S2 -> '||SQLERRM||E'\n'; END;
  BEGIN INSERT INTO public.secret_room_codes(code) VALUES('PRE-STU'); GET DIAGNOSTICS v_cnt=ROW_COUNT; v_report:=v_report||format('PRE-S3 student secret_room insert rows=%s\n',v_cnt); EXCEPTION WHEN OTHERS THEN v_report:=v_report||'PRE-S3 -> '||SQLERRM||E'\n'; END;
  EXECUTE 'RESET ROLE';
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

  -- forged teacher metadata (postgres context; rolled back with everything else)
  UPDATE auth.users SET raw_user_meta_data = COALESCE(raw_user_meta_data,'{}'::jsonb) || '{"role":"teacher"}'::jsonb WHERE id='6393511e-d8ac-482d-b2aa-377da1f85852';
  -- ===== POST probes: hardened policies =====
  PERFORM set_config('request.jwt.claims', json_build_object('sub','d45c444e-b60a-498e-a4c0-f35c270a1773','role','authenticated')::text, true);
  EXECUTE 'SET LOCAL ROLE authenticated';
  v_report := v_report || format('POST-IDENTITY admin cur=%s uid=%s
', current_user, auth.uid());
  BEGIN INSERT INTO public.unit_files(unit_id,title,file_type,file_url) VALUES('00000000-0000-0000-0000-000000000000','post-probe','notes','u'); GET DIAGNOSTICS v_cnt=ROW_COUNT; v_report:=v_report||format('A1 admin unit_files insert rows=%s %s
',v_cnt,CASE WHEN v_cnt>0 THEN 'PASS' ELSE 'FAIL-NOROWS' END); EXCEPTION WHEN OTHERS THEN v_report:=v_report||'A1 -> '||SQLERRM||E'
'; END;
  BEGIN UPDATE public.unit_files SET title='post-probe' WHERE id=(SELECT id FROM public.unit_files LIMIT 1); GET DIAGNOSTICS v_cnt=ROW_COUNT; v_report:=v_report||format('A2 admin unit_files update rows=%s %s
',v_cnt,CASE WHEN v_cnt>0 THEN 'PASS' ELSE 'FAIL-NOROWS' END); EXCEPTION WHEN OTHERS THEN v_report:=v_report||'A2 -> '||SQLERRM||E'
'; END;
  BEGIN DELETE FROM public.unit_files WHERE id=(SELECT id FROM public.unit_files LIMIT 1); GET DIAGNOSTICS v_cnt=ROW_COUNT; v_report:=v_report||format('A3 admin unit_files delete rows=%s %s
',v_cnt,CASE WHEN v_cnt>0 THEN 'PASS' ELSE 'FAIL-NOROWS' END); EXCEPTION WHEN OTHERS THEN v_report:=v_report||'A3 -> '||SQLERRM||E'
'; END;
  BEGIN INSERT INTO public.unit_videos(unit_id,title,video_url,video_type) VALUES('00000000-0000-0000-0000-000000000000','post-probe','u','youtube'); GET DIAGNOSTICS v_cnt=ROW_COUNT; v_report:=v_report||format('A4 admin unit_videos insert rows=%s %s
',v_cnt,CASE WHEN v_cnt>0 THEN 'PASS' ELSE 'FAIL-NOROWS' END); EXCEPTION WHEN OTHERS THEN v_report:=v_report||'A4 -> '||SQLERRM||E'
'; END;
  BEGIN UPDATE public.unit_videos SET title='post-probe' WHERE id=(SELECT id FROM public.unit_videos LIMIT 1); GET DIAGNOSTICS v_cnt=ROW_COUNT; v_report:=v_report||format('A5 admin unit_videos update rows=%s %s
',v_cnt,CASE WHEN v_cnt>0 THEN 'PASS' ELSE 'FAIL-NOROWS' END); EXCEPTION WHEN OTHERS THEN v_report:=v_report||'A5 -> '||SQLERRM||E'
'; END;
  BEGIN DELETE FROM public.unit_videos WHERE id=(SELECT id FROM public.unit_videos LIMIT 1); GET DIAGNOSTICS v_cnt=ROW_COUNT; v_report:=v_report||format('A6 admin unit_videos delete rows=%s %s
',v_cnt,CASE WHEN v_cnt>0 THEN 'PASS' ELSE 'FAIL-NOROWS' END); EXCEPTION WHEN OTHERS THEN v_report:=v_report||'A6 -> '||SQLERRM||E'
'; END;
  PERFORM set_config('request.jwt.claims', json_build_object('sub','6393511e-d8ac-482d-b2aa-377da1f85852','role','authenticated')::text, true);
  v_report := v_report || format('POST-IDENTITY student cur=%s uid=%s (metadata role=teacher forged)
', current_user, auth.uid());
  BEGIN INSERT INTO public.unit_files(unit_id,title,file_type,file_url) VALUES('00000000-0000-0000-0000-000000000000','post-probe','notes','u'); v_report:=v_report||'S1 student unit_files insert NO-ERROR -> FAIL'||E'
'; EXCEPTION WHEN OTHERS THEN v_report:=v_report||'S1 student unit_files denied PASS ('||SQLERRM||')'||E'
'; END;
  BEGIN UPDATE public.unit_files SET title='hacked' WHERE id=(SELECT id FROM public.unit_files LIMIT 1); GET DIAGNOSTICS v_cnt=ROW_COUNT; v_report:=v_report||format('S2 student unit_files update rows=%s %s
',v_cnt,CASE WHEN v_cnt=0 THEN 'PASS' ELSE 'FAIL' END); EXCEPTION WHEN OTHERS THEN v_report:=v_report||'S2 -> '||SQLERRM||E'
'; END;
  BEGIN DELETE FROM public.unit_files WHERE id=(SELECT id FROM public.unit_files LIMIT 1); GET DIAGNOSTICS v_cnt=ROW_COUNT; v_report:=v_report||format('S3 student unit_files delete rows=%s %s
',v_cnt,CASE WHEN v_cnt=0 THEN 'PASS' ELSE 'FAIL' END); EXCEPTION WHEN OTHERS THEN v_report:=v_report||'S3 -> '||SQLERRM||E'
'; END;
  BEGIN INSERT INTO public.unit_videos(unit_id,title,video_url,video_type) VALUES('00000000-0000-0000-0000-000000000000','post-probe','u','youtube'); v_report:=v_report||'S4 student unit_videos insert NO-ERROR -> FAIL'||E'
'; EXCEPTION WHEN OTHERS THEN v_report:=v_report||'S4 student unit_videos denied PASS ('||SQLERRM||')'||E'
'; END;
  BEGIN UPDATE public.unit_videos SET title='hacked' WHERE id=(SELECT id FROM public.unit_videos LIMIT 1); GET DIAGNOSTICS v_cnt=ROW_COUNT; v_report:=v_report||format('S5 forged-teacher unit_videos update rows=%s %s
',v_cnt,CASE WHEN v_cnt=0 THEN 'PASS' ELSE 'FAIL' END); EXCEPTION WHEN OTHERS THEN v_report:=v_report||'S5 -> '||SQLERRM||E'
'; END;
  EXECUTE 'RESET ROLE';
  RAISE EXCEPTION 'DRY_RUN_ROLLBACK%', E'
' || v_report;
END $dryrun$;
