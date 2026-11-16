-- =====================================================================
-- Migration 94: Enrollments status guard (BEFORE INSERT OR UPDATE trigger)
--
-- Problem: INSERT/UPDATE RLS policies only check `auth.uid() = student_id`
-- with NO restriction on `status`. A student could POST directly to
-- /rest/v1/enrollments with status='active' and get paid content for free.
--
-- Why a trigger instead of RESTRICTIVE policies:
--   * Policies cannot compare OLD vs NEW on UPDATE, so "status must not
--     change" is impossible to express in WITH CHECK alone.
--   * A trigger sees both rows and can enforce immutability precisely.
--
-- Who is "privileged" (bypasses the guard):
--   * Database roles that own/run SECURITY DEFINER functions
--     (current_user = postgres / service_role / supabase_admin) — this
--     covers redeem_course_access_code, review_payment_request,
--     admin_enroll_student, admin_unenroll_student (all owned by postgres).
--   * Admins via JWT: public.is_admin(auth.uid()) — covers the admin
--     dashboard's direct status updates (EnrollmentsTab.tsx).
--   * The course instructor (courses.instructor_id = auth.uid()) — matches
--     the existing RLS UPDATE policy for instructors.
--
-- Everyone else (students / anon):
--   * INSERT: status must be 'pending' (the column default anyway).
--   * UPDATE: status, student_id and course_id must be unchanged.
-- =====================================================================

CREATE OR REPLACE FUNCTION public.enrollments_guard()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $$
BEGIN
    -- 1. Privileged DB contexts: SECURITY DEFINER functions execute with
    --    current_user = function owner (postgres), and service_role keys
    --    bypass RLS legitimately.
    IF current_user IN ('postgres', 'service_role', 'supabase_admin', 'supabase_auth_admin') THEN
        RETURN NEW;
    END IF;

    -- 2. Admins (JWT) — full control, same as existing admin RLS policies.
    IF public.is_admin(auth.uid()) THEN
        RETURN NEW;
    END IF;

    -- 3. Course instructor — may update their own course's enrollments.
    IF TG_OP = 'UPDATE'
       AND EXISTS (
           SELECT 1 FROM public.courses c
           WHERE c.id = OLD.course_id
             AND c.instructor_id = auth.uid()
       ) THEN
        RETURN NEW;
    END IF;

    -- 4. Everyone else (students, anon):
    IF TG_OP = 'INSERT' THEN
        -- Only 'pending' rows may be created directly. Anything else
        -- ('active', 'approved', etc.) must go through an RPC/admin path.
        IF COALESCE(NEW.status, 'pending') <> 'pending' THEN
            RAISE EXCEPTION 'enrollments: direct insert with status % is not allowed', NEW.status
                USING ERRCODE = '42501';
        END IF;
        -- Students may only enroll themselves.
        IF auth.uid() IS NOT NULL AND NEW.student_id IS DISTINCT FROM auth.uid() THEN
            RAISE EXCEPTION 'enrollments: cannot enroll another user'
                USING ERRCODE = '42501';
        END IF;
        RETURN NEW;
    END IF;

    IF TG_OP = 'UPDATE' THEN
        -- Status and ownership columns are immutable for non-privileged roles.
        IF NEW.status IS DISTINCT FROM OLD.status THEN
            RAISE EXCEPTION 'enrollments: status changes require admin or an approved flow'
                USING ERRCODE = '42501';
        END IF;
        IF NEW.student_id IS DISTINCT FROM OLD.student_id
           OR NEW.course_id IS DISTINCT FROM OLD.course_id THEN
            RAISE EXCEPTION 'enrollments: student_id/course_id are immutable'
                USING ERRCODE = '42501';
        END IF;
        RETURN NEW;
    END IF;

    RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS enrollments_guard_trg ON public.enrollments;
CREATE TRIGGER enrollments_guard_trg
    BEFORE INSERT OR UPDATE ON public.enrollments
    FOR EACH ROW
    EXECUTE FUNCTION public.enrollments_guard();

-- =====================================================================
-- Manual verification queries (run AFTER applying, as different roles):
--
-- 1) Student tries to self-activate (should FAIL):
--    SET LOCAL ROLE authenticated;
--    SET LOCAL request.jwt.claims = '{"sub":"<student-uuid>","role":"authenticated"}';
--    INSERT INTO public.enrollments (student_id, course_id, status)
--    VALUES ('<student-uuid>', '<course-uuid>', 'active');   -- expect ERROR
--
-- 2) Student pending insert (should SUCCEED if RLS allows):
--    INSERT INTO public.enrollments (student_id, course_id, status)
--    VALUES ('<student-uuid>', '<course-uuid>', 'pending');
--
-- 3) Student tries pending -> active (should FAIL):
--    UPDATE public.enrollments SET status='active'
--    WHERE student_id='<student-uuid>' AND course_id='<course-uuid>';
--
-- 4) Admin activates (should SUCCEED):
--    SET LOCAL request.jwt.claims = '{"sub":"<admin-uuid>","role":"authenticated"}';
--    UPDATE public.enrollments SET status='active' WHERE id='<enrollment-uuid>';
--
-- 5) RPC path still works (run as the student JWT):
--    SELECT public.redeem_course_access_code('<valid-code>', '<course-uuid>');
-- =====================================================================

-- =====================================================================
-- ROLLBACK
-- =====================================================================
-- DROP TRIGGER IF EXISTS enrollments_guard_trg ON public.enrollments;
-- DROP FUNCTION IF EXISTS public.enrollments_guard();
