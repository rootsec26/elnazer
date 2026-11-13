-- ============================================
-- 66: CLOSE ALL REMAINING LEAKS on
--     course_videos / course_files / course_summaries
--
-- Live DB facts (pg_policies):
--   * "videos_all" / "files_all" are FOR ALL TO authenticated
--     USING (true) WITH CHECK (true-equivalent) -> they grant SELECT
--     AND INSERT/UPDATE/DELETE to EVERY logged-in user. Because
--     permissive policies are OR-ed, they bypass the 65 SELECT
--     policies entirely -> MUST be dropped in the SAME transaction
--     as the read fix, or reads stay wide open.
--   * Leaking SELECT policies to drop:
--       course_videos:    "Anyone can view videos",
--                         "Enable read access",
--                         "Enable read access for authenticated users"
--       course_summaries: "Course summaries viewable with course",
--                         "Course content viewable by academic level"
--
-- Legitimate writers are ALREADY covered without videos_all/files_all:
--   * "Only admins can manage course videos/files"  (FOR ALL,
--     admins-table check — ensure_all_tables_admin_rls.sql)
--   * "Only admins can delete course videos/files"  (FOR DELETE,
--     admins-table check)
--   * "Only admins can create/update ..."          (INSERT/UPDATE,
--     admins-table check — course_*_rls_update.sql)
--   * live INSERT/UPDATE policies using profiles.role (reported live)
--   * "Super Admin full access ..." policies
-- -> NO replacement write policies needed. Students/instructors have
--    no legitimate write path (all UI writes are admin-gated).
--
-- course_summaries had no open write policy -> untouched.
-- courses table untouched -> paywall keeps working.
-- ban_restrict_select_* (RESTRICTIVE) stay on top.
-- ============================================

BEGIN;

-- --------------------------------------------
-- 1. HELPER: has_course_access(course_id)
-- --------------------------------------------
CREATE OR REPLACE FUNCTION public.has_course_access(p_course_id uuid)
RETURNS boolean
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
    v_uid    uuid := auth.uid();
    v_course public.courses%ROWTYPE;
    v_email  text;
BEGIN
    IF v_uid IS NULL THEN
        RETURN false;
    END IF;

    SELECT * INTO v_course
    FROM public.courses
    WHERE id = p_course_id;

    IF NOT FOUND THEN
        RETURN false;
    END IF;

    -- Admins and the course instructor always have access (drafts included)
    IF public.is_admin(v_uid) OR v_course.instructor_id = v_uid THEN
        RETURN true;
    END IF;

    -- Free course -> any logged-in user, but drafts must not leak
    IF (v_course.price IS NULL OR v_course.price = 0)
       AND v_course.is_published THEN
        RETURN true;
    END IF;

    -- Paid course -> active enrollment (fail closed on schema drift)
    BEGIN
        IF EXISTS (
            SELECT 1 FROM public.enrollments e
            WHERE e.student_id = v_uid
              AND e.course_id  = p_course_id
              AND e.status     = 'active'
        ) THEN
            RETURN true;
        END IF;
    EXCEPTION WHEN undefined_column OR undefined_table THEN
        RETURN false;
    END;

    -- Paid course -> redeemed course access code (mirrors CourseDetailPage)
    BEGIN
        IF EXISTS (
            SELECT 1 FROM public.course_access_codes k
            WHERE k.course_id = p_course_id
              AND k.is_used   = true
              AND k.used_by   = v_uid
        ) THEN
            RETURN true;
        END IF;
    EXCEPTION WHEN undefined_column OR undefined_table THEN
        RETURN false;
    END;

    -- Paid course -> legacy access_codes row (verified auth.users email,
    -- case-insensitive on both sides)
    SELECT email INTO v_email FROM auth.users WHERE id = v_uid;
    IF v_email IS NULL THEN
        v_email := auth.jwt() ->> 'email';
    END IF;
    IF v_email IS NOT NULL THEN
        BEGIN
            IF EXISTS (
                SELECT 1 FROM public.access_codes a
                WHERE a.content_type  = 'course'
                  AND a.content_id    = p_course_id::text
                  AND lower(a.student_email) = lower(v_email)
                  AND a.is_active     = true
            ) THEN
                RETURN true;
            END IF;
        EXCEPTION WHEN undefined_column OR undefined_table THEN
            RETURN false;
        END;
    END IF;

    RETURN false;
END;
$$;

REVOKE ALL ON FUNCTION public.has_course_access(uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.has_course_access(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.has_course_access(uuid) TO anon;

-- --------------------------------------------
-- 2. DROP THE OPEN WRITE POLICIES (they also grant SELECT!)
-- --------------------------------------------
DROP POLICY IF EXISTS "videos_all" ON public.course_videos;
DROP POLICY IF EXISTS "files_all"  ON public.course_files;

-- --------------------------------------------
-- 3. RE-ASSERT the SELECT policies (TO authenticated only)
--    course_id IS NULL -> general library, logged-in users only
--    course_id NOT NULL -> has_course_access(course_id)
--    Guests see nothing -> UnitContentPage login prompt.
-- --------------------------------------------
DROP POLICY IF EXISTS "course_videos_select_has_access" ON public.course_videos;
CREATE POLICY "course_videos_select_has_access"
    ON public.course_videos
    FOR SELECT TO authenticated
    USING ((course_id IS NULL AND auth.uid() IS NOT NULL)
           OR public.has_course_access(course_id));

DROP POLICY IF EXISTS "course_files_select_has_access" ON public.course_files;
CREATE POLICY "course_files_select_has_access"
    ON public.course_files
    FOR SELECT TO authenticated
    USING ((course_id IS NULL AND auth.uid() IS NOT NULL)
           OR public.has_course_access(course_id));

DROP POLICY IF EXISTS "course_summaries_select_has_access" ON public.course_summaries;
CREATE POLICY "course_summaries_select_has_access"
    ON public.course_summaries
    FOR SELECT TO authenticated
    USING ((course_id IS NULL AND auth.uid() IS NOT NULL)
           OR public.has_course_access(course_id));

-- --------------------------------------------
-- 4. DROP THE LEAKING READ POLICIES
-- --------------------------------------------
DROP POLICY IF EXISTS "Anyone can view videos" ON public.course_videos;
DROP POLICY IF EXISTS "Enable read access" ON public.course_videos;
DROP POLICY IF EXISTS "Enable read access for authenticated users" ON public.course_videos;

DROP POLICY IF EXISTS "Course summaries viewable with course" ON public.course_summaries;
DROP POLICY IF EXISTS "Course content viewable by academic level" ON public.course_summaries;

-- --------------------------------------------
-- VERIFICATION (run after COMMIT)
-- --------------------------------------------
-- SELECT tablename, policyname, cmd, roles, permissive
-- FROM pg_policies
-- WHERE schemaname = 'public'
--   AND tablename IN ('course_videos','course_files','course_summaries')
-- ORDER BY tablename, cmd, policyname;
-- Expect per table: *_select_has_access + admin policies +
-- ban_restrict_select_* (RESTRICTIVE). NO "videos_all"/"files_all"/
-- "Anyone can view ..."/"Enable read access ...".

COMMIT;

-- ============================================
-- ROLLBACK (commented — restores the leaked state exactly as live)
-- ============================================
-- BEGIN;
-- DROP POLICY IF EXISTS "course_videos_select_has_access" ON public.course_videos;
-- DROP POLICY IF EXISTS "course_files_select_has_access"  ON public.course_files;
-- DROP POLICY IF EXISTS "course_summaries_select_has_access" ON public.course_summaries;
--
-- -- Re-create the open read policies that were dropped:
-- CREATE POLICY "Anyone can view videos" ON public.course_videos
--     FOR SELECT USING (true);
-- CREATE POLICY "Enable read access" ON public.course_videos
--     FOR SELECT TO authenticated USING (true);
-- CREATE POLICY "Enable read access for authenticated users" ON public.course_videos
--     FOR SELECT TO authenticated USING (true);
--
-- CREATE POLICY "Course summaries viewable with course" ON public.course_summaries
--     FOR SELECT USING (
--         EXISTS (SELECT 1 FROM public.courses c
--                 WHERE c.id = course_summaries.course_id
--                   AND (c.is_published = true
--                        OR c.instructor_id = auth.uid()
--                        OR EXISTS (SELECT 1 FROM public.admins a
--                                   WHERE a.user_id = auth.uid())))
--     );
-- CREATE POLICY "Course content viewable by academic level" ON public.course_summaries
--     FOR SELECT USING (
--         EXISTS (SELECT 1 FROM public.admins a WHERE a.user_id = auth.uid())
--         OR secondary_level = (SELECT academic_level FROM public.profiles
--                               WHERE id = auth.uid())
--     );
--
-- -- Re-create the open ALL policies exactly as live
-- -- (FOR ALL, no WITH CHECK -> USING applies to both read and write):
-- CREATE POLICY "videos_all" ON public.course_videos
--     FOR ALL TO authenticated USING (true);
-- CREATE POLICY "files_all" ON public.course_files
--     FOR ALL TO authenticated USING (true);
--
-- -- Restore the pre-66 SELECT policies (65 versions):
-- CREATE POLICY "Course videos viewable with course or unit" ON public.course_videos
--     FOR SELECT USING (
--         EXISTS (SELECT 1 FROM public.admins a WHERE a.user_id = auth.uid())
--         OR (course_id IS NOT NULL AND EXISTS (
--             SELECT 1 FROM public.courses c
--             WHERE c.id = course_videos.course_id
--             AND (c.is_published = true OR c.instructor_id = auth.uid())))
--         OR (course_id IS NULL AND auth.role() = 'authenticated')
--     );
-- CREATE POLICY "Course files viewable with course or unit" ON public.course_files
--     FOR SELECT USING (
--         EXISTS (SELECT 1 FROM public.admins a WHERE a.user_id = auth.uid())
--         OR (course_id IS NOT NULL AND EXISTS (
--             SELECT 1 FROM public.courses c
--             WHERE c.id = course_files.course_id
--             AND (c.is_published = true OR c.instructor_id = auth.uid())))
--         OR (course_id IS NULL AND auth.role() = 'authenticated')
--     );
-- CREATE POLICY "Course content viewable with course" ON public.course_summaries
--     FOR SELECT USING (
--         EXISTS (SELECT 1 FROM public.courses c
--                 WHERE c.id = course_summaries.course_id
--                   AND (c.is_published = true OR c.instructor_id = auth.uid() OR
--                       EXISTS (SELECT 1 FROM public.admins a WHERE a.user_id = auth.uid())))
--     );
--
-- DROP FUNCTION IF EXISTS public.has_course_access(uuid);
-- COMMIT;
