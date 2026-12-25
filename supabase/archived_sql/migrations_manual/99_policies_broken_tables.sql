-- =====================================================================
-- Migration 99: RLS policies for tables that have RLS enabled but ZERO
-- policies (deny-all) while the frontend reads/writes them.
--
-- Verified usage (grep src/ + supabase/functions/):
--   student_mistakes             -> MistakeReviewHub.tsx:30 (SELECT own),
--                                   :96 (UPDATE resolved)
--   course_enrollment_progress   -> useStudentAnalytics.ts:132 (SELECT own)
--   review_details               -> useReviews.ts:15 (SELECT; note: the
--                                   hook also writes to `reviews`, a
--                                   different table — see report)
--
-- All three are real tables (pg_class relkind='r'). Without policies,
-- every client query fails closed — these features are currently broken
-- for non-service roles.
--
-- Writes: student_mistakes / course_enrollment_progress rows are
-- expected to be produced server-side (SECURITY DEFINER functions owned
-- by postgres bypass RLS), so no INSERT policy is granted to clients.
-- =====================================================================

-- ---------- student_mistakes ----------
DROP POLICY IF EXISTS "student_mistakes_select_own" ON public.student_mistakes;
CREATE POLICY "student_mistakes_select_own"
    ON public.student_mistakes FOR SELECT TO authenticated
    USING (user_id = auth.uid() OR public.is_admin(auth.uid()));

DROP POLICY IF EXISTS "student_mistakes_update_own" ON public.student_mistakes;
CREATE POLICY "student_mistakes_update_own"
    ON public.student_mistakes FOR UPDATE TO authenticated
    USING (user_id = auth.uid())
    WITH CHECK (user_id = auth.uid());

DROP POLICY IF EXISTS "student_mistakes_admin_all" ON public.student_mistakes;
CREATE POLICY "student_mistakes_admin_all"
    ON public.student_mistakes FOR ALL TO authenticated
    USING (public.is_admin(auth.uid()))
    WITH CHECK (public.is_admin(auth.uid()));

-- ---------- course_enrollment_progress ----------
DROP POLICY IF EXISTS "course_enrollment_progress_select_own" ON public.course_enrollment_progress;
CREATE POLICY "course_enrollment_progress_select_own"
    ON public.course_enrollment_progress FOR SELECT TO authenticated
    USING (student_id = auth.uid() OR public.is_admin(auth.uid()));

DROP POLICY IF EXISTS "course_enrollment_progress_admin_all" ON public.course_enrollment_progress;
CREATE POLICY "course_enrollment_progress_admin_all"
    ON public.course_enrollment_progress FOR ALL TO authenticated
    USING (public.is_admin(auth.uid()))
    WITH CHECK (public.is_admin(auth.uid()));

-- ---------- review_details ----------
-- Review text is low-sensitivity; matches the public-read posture of the
-- sibling `reviews` table ("Reviews are viewable by everyone").
DROP POLICY IF EXISTS "review_details_select_authenticated" ON public.review_details;
CREATE POLICY "review_details_select_authenticated"
    ON public.review_details FOR SELECT TO authenticated
    USING (true);

DROP POLICY IF EXISTS "review_details_insert_own" ON public.review_details;
CREATE POLICY "review_details_insert_own"
    ON public.review_details FOR INSERT TO authenticated
    WITH CHECK (user_id = auth.uid());

DROP POLICY IF EXISTS "review_details_admin_all" ON public.review_details;
CREATE POLICY "review_details_admin_all"
    ON public.review_details FOR ALL TO authenticated
    USING (public.is_admin(auth.uid()))
    WITH CHECK (public.is_admin(auth.uid()));

-- =====================================================================
-- Manual verification:
--   -- as a student: Mistake Review page loads own mistakes;
--   --   Analytics page shows own enrollment progress;
--   --   Reviews section loads without RLS errors.
--   -- as anon: all three still return nothing (no anon policies).
-- =====================================================================

-- =====================================================================
-- ROLLBACK
-- =====================================================================
-- DROP POLICY IF EXISTS "student_mistakes_select_own" ON public.student_mistakes;
-- DROP POLICY IF EXISTS "student_mistakes_update_own" ON public.student_mistakes;
-- DROP POLICY IF EXISTS "student_mistakes_admin_all" ON public.student_mistakes;
-- DROP POLICY IF EXISTS "course_enrollment_progress_select_own" ON public.course_enrollment_progress;
-- DROP POLICY IF EXISTS "course_enrollment_progress_admin_all" ON public.course_enrollment_progress;
-- DROP POLICY IF EXISTS "review_details_select_authenticated" ON public.review_details;
-- DROP POLICY IF EXISTS "review_details_insert_own" ON public.review_details;
-- DROP POLICY IF EXISTS "review_details_admin_all" ON public.review_details;
