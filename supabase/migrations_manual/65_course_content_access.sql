-- ============================================
-- 65: COURSE CONTENT ACCESS (course_videos / course_files / course_summaries)
--
-- Problem: the old "viewable with course" SELECT policies only checked
-- courses.is_published — ANY visitor could read every video URL, file URL
-- and summary of every published course, paid or not. Enrollment was
-- never checked.
--
-- Rows with course_id IS NULL are GENERAL-LIBRARY content (unit-linked,
-- used by /level/:levelId/unit/:unitId/content). They require LOGIN:
--   * guests        -> see NOTHING from these tables
--   * logged-in     -> see NULL rows + rows whose course they can access
--
-- has_course_access(course_id):
--   * admin (is_admin) or the course instructor -> always true
--   * free course (price IS NULL OR price = 0) AND is_published
--                                      -> any LOGGED-IN user
--   * paid course (price > 0)            -> requires ONE of:
--       - enrollments.status = 'active'
--       - course_access_codes row used by this user (redeem flow)
--       - access_codes row matching the VERIFIED auth.users email
--   * guests (auth.uid() IS NULL)        -> false
--   * 'expired' / 'revoked' / 'pending'  -> NO access
--   * enrollments has NO expires_at column -> status='active' is enough
--
-- courses table itself is NOT touched -> paywall page keeps working.
-- units / quizzes / summaries / quiz_questions are NOT touched.
-- Ban RESTRICTIVE policies stay on top (they only AND-restrict).
-- ============================================

-- --------------------------------------------
-- 0. INDEX for the enrollment lookup
-- --------------------------------------------
CREATE INDEX IF NOT EXISTS idx_enrollments_student_course_status
    ON public.enrollments (student_id, course_id, status);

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
    -- Guests never get course-linked content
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

    -- Paid course -> active enrollment.
    -- Wrapped: a missing/renamed column must fail closed (false),
    -- never break every SELECT on the content tables.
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

    -- Paid course -> legacy access_codes row.
    -- Email comes from auth.users (verified, not user-editable).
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
                  AND a.student_email = v_email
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

-- authenticated needs it for logged-in checks; anon needs it because the
-- SELECT policies below are TO authenticated only now, but keep the grant
-- anyway for any future anon-facing helper usage / debugging.
REVOKE ALL ON FUNCTION public.has_course_access(uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.has_course_access(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.has_course_access(uuid) TO anon;

-- --------------------------------------------
-- 2. REPLACE THE SELECT POLICIES
--    course_id IS NULL  -> general library (LOGGED-IN users only)
--    course_id NOT NULL -> has_course_access(course_id)
--    Guests (anon) get nothing -> UnitContentPage shows the
--    "سجّل دخولك عشان تشوف المحتوى" login prompt.
-- --------------------------------------------
DROP POLICY IF EXISTS "Course videos viewable with course" ON public.course_videos;
DROP POLICY IF EXISTS "Course videos viewable with course or unit" ON public.course_videos;
DROP POLICY IF EXISTS "course_videos_select_has_access" ON public.course_videos;
CREATE POLICY "course_videos_select_has_access"
    ON public.course_videos
    FOR SELECT TO authenticated
    USING ((course_id IS NULL AND auth.uid() IS NOT NULL)
           OR public.has_course_access(course_id));

DROP POLICY IF EXISTS "Course files viewable with course" ON public.course_files;
DROP POLICY IF EXISTS "Course files viewable with course or unit" ON public.course_files;
DROP POLICY IF EXISTS "course_files_select_has_access" ON public.course_files;
CREATE POLICY "course_files_select_has_access"
    ON public.course_files
    FOR SELECT TO authenticated
    USING ((course_id IS NULL AND auth.uid() IS NOT NULL)
           OR public.has_course_access(course_id));

DROP POLICY IF EXISTS "Course content viewable with course" ON public.course_summaries;
DROP POLICY IF EXISTS "Course content viewable with course or unit" ON public.course_summaries;
DROP POLICY IF EXISTS "course_summaries_select_has_access" ON public.course_summaries;
CREATE POLICY "course_summaries_select_has_access"
    ON public.course_summaries
    FOR SELECT TO authenticated
    USING ((course_id IS NULL AND auth.uid() IS NOT NULL)
           OR public.has_course_access(course_id));

-- --------------------------------------------
-- VERIFICATION
-- --------------------------------------------
-- 1) Policies now in place:
SELECT tablename, policyname, cmd, roles
FROM pg_policies
WHERE schemaname = 'public'
  AND tablename IN ('course_videos', 'course_files', 'course_summaries')
ORDER BY tablename, policyname;

-- 2) How many rows are general-library (course_id IS NULL)?
SELECT 'course_videos'    AS t, COUNT(*) FILTER (WHERE course_id IS NULL) AS null_course, COUNT(*) AS total FROM public.course_videos
UNION ALL SELECT 'course_files',     COUNT(*) FILTER (WHERE course_id IS NULL), COUNT(*) FROM public.course_files
UNION ALL SELECT 'course_summaries', COUNT(*) FILTER (WHERE course_id IS NULL), COUNT(*) FROM public.course_summaries;

-- 3) Guest check (anon key, not logged in):
--    supabase.from('course_videos').select('id').limit(5)  -> should return []
-- 4) While LOGGED IN (app console):
--    supabase.from('course_videos').select('id').limit(5)
--    -> should return ONLY NULL-course rows + courses you can access.
-- 5) Direct function test (needs an authenticated session):
--    SELECT public.has_course_access('<paid-course-uuid>');

-- ============================================
-- ROLLBACK (commented — run only to restore old behavior)
-- ============================================
-- DROP POLICY IF EXISTS "course_videos_select_has_access" ON public.course_videos;
-- CREATE POLICY "Course videos viewable with course or unit" ON public.course_videos
--     FOR SELECT USING (
--         EXISTS (SELECT 1 FROM public.admins a WHERE a.user_id = auth.uid())
--         OR (course_id IS NOT NULL AND EXISTS (
--             SELECT 1 FROM public.courses c
--             WHERE c.id = course_videos.course_id
--             AND (c.is_published = true OR c.instructor_id = auth.uid())))
--         OR (course_id IS NULL AND auth.role() = 'authenticated')
--     );
--
-- DROP POLICY IF EXISTS "course_files_select_has_access" ON public.course_files;
-- CREATE POLICY "Course files viewable with course or unit" ON public.course_files
--     FOR SELECT USING (
--         EXISTS (SELECT 1 FROM public.admins a WHERE a.user_id = auth.uid())
--         OR (course_id IS NOT NULL AND EXISTS (
--             SELECT 1 FROM public.courses c
--             WHERE c.id = course_files.course_id
--             AND (c.is_published = true OR c.instructor_id = auth.uid())))
--         OR (course_id IS NULL AND auth.role() = 'authenticated')
--     );
--
-- DROP POLICY IF EXISTS "course_summaries_select_has_access" ON public.course_summaries;
-- CREATE POLICY "Course content viewable with course" ON public.course_summaries
--     FOR SELECT USING (
--         EXISTS (
--             SELECT 1 FROM public.courses c
--             WHERE c.id = course_summaries.course_id
--             AND (c.is_published = true OR c.instructor_id = auth.uid() OR
--                 EXISTS (SELECT 1 FROM public.admins a WHERE a.user_id = auth.uid()))
--         )
--     );
--
-- DROP FUNCTION IF EXISTS public.has_course_access(uuid);
-- DROP INDEX IF EXISTS idx_enrollments_student_course_status;
