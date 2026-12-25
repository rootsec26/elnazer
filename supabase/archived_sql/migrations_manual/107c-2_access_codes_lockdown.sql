-- =====================================================================
-- Migration 107c-2: lock secret_room_codes / lecture_codes /
-- course_access_codes to admin-only direct access.
--
-- AFFECTED OBJECTS:
--   secret_room_codes: DROP "Allow public select for secret codes",
--     "Students can view own codes", "Teachers can manage secret room codes",
--     "secret_room_codes_admin_manage"; CREATE "secret_room_codes_admin_all"
--   lecture_codes: DROP "student_view_own_code",
--     "Lecture codes: Admin delete/insert/read/update",
--     "admin_manage_lecture_codes"; CREATE "lecture_codes_admin_all"
--   course_access_codes: DROP "Admins full access on course_access_codes",
--     "Course access codes: Admin insert/read/update",
--     "Students can read unused codes", "Students can redeem unused codes";
--     CREATE "course_access_codes_admin_all"
--
-- Student flows stay alive through SECURITY DEFINER RPCs
-- (verify_secret_room_code, validate_secret_room_access,
--  redeem_course_access_code x2, validate_lecture_code,
--  validate_lecture_code_with_attempts, verify_access_code,
--  student_has_secret_room_access, check_lecture_code_id_exists) —
-- all verified prosecdef=true on live.
-- service_role bypasses RLS — Edge Functions unaffected.
-- Rollback: supabase/rollback/107c-2_access_codes_lockdown_rollback.sql
-- =====================================================================

-- ---------- secret_room_codes ----------
DROP POLICY IF EXISTS "Allow public select for secret codes" ON public.secret_room_codes;
DROP POLICY IF EXISTS "Students can view own codes" ON public.secret_room_codes;
DROP POLICY IF EXISTS "Teachers can manage secret room codes" ON public.secret_room_codes;
DROP POLICY IF EXISTS "secret_room_codes_admin_manage" ON public.secret_room_codes;
CREATE POLICY "secret_room_codes_admin_all" ON public.secret_room_codes
    FOR ALL TO authenticated
    USING (public.is_admin(auth.uid()))
    WITH CHECK (public.is_admin(auth.uid()));

-- ---------- lecture_codes ----------
DROP POLICY IF EXISTS "student_view_own_code" ON public.lecture_codes;
DROP POLICY IF EXISTS "Lecture codes: Admin delete" ON public.lecture_codes;
DROP POLICY IF EXISTS "Lecture codes: Admin insert" ON public.lecture_codes;
DROP POLICY IF EXISTS "Lecture codes: Admin read" ON public.lecture_codes;
DROP POLICY IF EXISTS "Lecture codes: Admin update" ON public.lecture_codes;
DROP POLICY IF EXISTS "admin_manage_lecture_codes" ON public.lecture_codes;
CREATE POLICY "lecture_codes_admin_all" ON public.lecture_codes
    FOR ALL TO authenticated
    USING (public.is_admin(auth.uid()))
    WITH CHECK (public.is_admin(auth.uid()));

-- ---------- course_access_codes ----------
DROP POLICY IF EXISTS "Admins full access on course_access_codes" ON public.course_access_codes;
DROP POLICY IF EXISTS "Course access codes: Admin insert" ON public.course_access_codes;
DROP POLICY IF EXISTS "Course access codes: Admin read" ON public.course_access_codes;
DROP POLICY IF EXISTS "Course access codes: Admin update" ON public.course_access_codes;
DROP POLICY IF EXISTS "Students can read unused codes" ON public.course_access_codes;
DROP POLICY IF EXISTS "Students can redeem unused codes" ON public.course_access_codes;
CREATE POLICY "course_access_codes_admin_all" ON public.course_access_codes
    FOR ALL TO authenticated
    USING (public.is_admin(auth.uid()))
    WITH CHECK (public.is_admin(auth.uid()));
