-- ROLLBACK for 101a_content_write_lockdown — regenerated 2026-11-16 from live catalog (defs: _db_snapshot/function_defs_raw.txt; policies/proacl: live SELECT).
-- Run inside a transaction.

DROP POLICY IF EXISTS "course_files_insert_instructor" ON public.course_files;
DROP POLICY IF EXISTS "course_files_update_instructor" ON public.course_files;
DROP POLICY IF EXISTS "course_files_delete_instructor" ON public.course_files;
DROP POLICY IF EXISTS "course_videos_insert_instructor" ON public.course_videos;
DROP POLICY IF EXISTS "course_videos_update_instructor" ON public.course_videos;
DROP POLICY IF EXISTS "course_videos_delete_instructor" ON public.course_videos;
DROP POLICY IF EXISTS "content_items_insert_instructor" ON public.content_items;
DROP POLICY IF EXISTS "content_items_update_instructor" ON public.content_items;
DROP POLICY IF EXISTS "content_items_delete_instructor" ON public.content_items;
DROP POLICY IF EXISTS "units_write_owner_or_admin" ON public.units;
DROP POLICY IF EXISTS "unit_videos_admin_write" ON public.unit_videos;
DROP POLICY IF EXISTS "unit_files_admin_write" ON public.unit_files;
DROP POLICY IF EXISTS "unit_announcements_write_owner_or_admin" ON public.unit_announcements;
DROP FUNCTION IF EXISTS public.is_course_instructor(uuid);
CREATE POLICY "files_all" ON public.course_files
    FOR ALL
    TO authenticated
    USING (true)
    WITH CHECK (true);
CREATE POLICY "videos_all" ON public.course_videos
    FOR ALL
    TO authenticated
    USING (true)
    WITH CHECK (true);
CREATE POLICY "content_items_insert_auth" ON public.content_items
    FOR INSERT
    TO public
    WITH CHECK ((auth.uid() IS NOT NULL));
CREATE POLICY "content_items_update_auth" ON public.content_items
    FOR UPDATE
    TO public
    USING ((auth.uid() IS NOT NULL));
CREATE POLICY "content_items_delete_auth" ON public.content_items
    FOR DELETE
    TO public
    USING ((auth.uid() IS NOT NULL));
CREATE POLICY "summaries_all" ON public.summaries
    FOR ALL
    TO authenticated
    USING (true);
CREATE POLICY "Teachers can manage videos" ON public.unit_videos
    FOR ALL
    TO public
    USING ((EXISTS ( SELECT 1
   FROM auth.users
  WHERE ((users.id = auth.uid()) AND ((users.raw_user_meta_data ->> 'role'::text) = ANY (ARRAY['teacher'::text, 'admin'::text]))))));
CREATE POLICY "Teachers can manage files" ON public.unit_files
    FOR ALL
    TO public
    USING ((EXISTS ( SELECT 1
   FROM auth.users
  WHERE ((users.id = auth.uid()) AND ((users.raw_user_meta_data ->> 'role'::text) = ANY (ARRAY['teacher'::text, 'admin'::text]))))));
CREATE POLICY "Teachers can manage announcements" ON public.unit_announcements
    FOR ALL
    TO public
    USING ((EXISTS ( SELECT 1
   FROM auth.users
  WHERE ((users.id = auth.uid()) AND ((users.raw_user_meta_data ->> 'role'::text) = ANY (ARRAY['teacher'::text, 'admin'::text]))))));

-- ROLLBACK END
