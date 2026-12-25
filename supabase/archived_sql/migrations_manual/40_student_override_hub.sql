-- Migration: Student Override Hub RPCs
-- Created: July 12, 2026
-- Purpose: Provide secure RPCs for the Student Override Hub feature,
--          allowing admins to reset quiz attempts, grant course access,
--          and clear device locks for students.

-- ============================================================================
-- 1. FUNCTION: reset_student_quiz_attempts
--    Clears all quiz attempt records for a given student.
--    Only accessible by super_admin or admin roles.
-- ============================================================================

CREATE OR REPLACE FUNCTION public.reset_student_quiz_attempts(
    p_student_id UUID
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
    v_deleted_count INTEGER;
BEGIN
    -- Check if current user is super_admin or admin
    IF NOT EXISTS (
        SELECT 1 FROM public.admins
        WHERE user_id = auth.uid()
        AND role IN ('super_admin', 'admin')
    ) THEN
        RETURN jsonb_build_object(
            'success', false,
            'error', 'Only admins can reset quiz attempts'
        );
    END IF;

    DELETE FROM public.quiz_attempts
    WHERE user_id = p_student_id;

    GET DIAGNOSTICS v_deleted_count = ROW_COUNT;

    RETURN jsonb_build_object(
        'success', true,
        'message', 'Quiz attempts reset successfully',
        'deleted_count', v_deleted_count,
        'student_id', p_student_id
    );
END;
$$;

-- ============================================================================
-- 2. FUNCTION: grant_student_course_access
--    Enrolls a student in all published courses they are not already enrolled in.
--    Only accessible by super_admin or admin roles.
-- ============================================================================

CREATE OR REPLACE FUNCTION public.grant_student_course_access(
    p_student_id UUID
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
    v_new_count INTEGER;
BEGIN
    -- Check if current user is super_admin or admin
    IF NOT EXISTS (
        SELECT 1 FROM public.admins
        WHERE user_id = auth.uid()
        AND role IN ('super_admin', 'admin')
    ) THEN
        RETURN jsonb_build_object(
            'success', false,
            'error', 'Only admins can grant course access'
        );
    END IF;

    -- Insert enrollments for all published courses the student is not yet enrolled in
    INSERT INTO public.enrollments (student_id, course_id, status)
    SELECT p_student_id, c.id, 'active'
    FROM public.courses c
    WHERE c.is_published = true
    AND NOT EXISTS (
        SELECT 1 FROM public.enrollments e
        WHERE e.student_id = p_student_id
        AND e.course_id = c.id
    );

    GET DIAGNOSTICS v_new_count = ROW_COUNT;

    RETURN jsonb_build_object(
        'success', true,
        'message', 'Course access granted successfully',
        'new_enrollments', v_new_count,
        'student_id', p_student_id
    );
END;
$$;

-- ============================================================================
-- 3. FUNCTION: clear_student_device_lock
--    Removes all active user sessions / device locks for a given student.
--    Only accessible by super_admin or admin roles.
-- ============================================================================

CREATE OR REPLACE FUNCTION public.clear_student_device_lock(
    p_student_id UUID
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
    v_deleted_count INTEGER;
BEGIN
    -- Check if current user is super_admin or admin
    IF NOT EXISTS (
        SELECT 1 FROM public.admins
        WHERE user_id = auth.uid()
        AND role IN ('super_admin', 'admin')
    ) THEN
        RETURN jsonb_build_object(
            'success', false,
            'error', 'Only admins can clear device locks'
        );
    END IF;

    DELETE FROM public.user_sessions
    WHERE user_id = p_student_id;

    GET DIAGNOSTICS v_deleted_count = ROW_COUNT;

    RETURN jsonb_build_object(
        'success', true,
        'message', 'Device lock cleared successfully',
        'deleted_sessions', v_deleted_count,
        'student_id', p_student_id
    );
END;
$$;

-- ============================================================================
-- 4. GRANT EXECUTE PERMISSIONS
-- ============================================================================

GRANT EXECUTE ON FUNCTION public.reset_student_quiz_attempts TO authenticated;
GRANT EXECUTE ON FUNCTION public.grant_student_course_access TO authenticated;
GRANT EXECUTE ON FUNCTION public.clear_student_device_lock TO authenticated;

-- ============================================================================
-- COMPLETION MESSAGE
-- ============================================================================

DO $$
BEGIN
    RAISE NOTICE '========================================';
    RAISE NOTICE 'Student Override Hub RPCs Created!';
    RAISE NOTICE 'Functions:';
    RAISE NOTICE '  - reset_student_quiz_attempts(student_id)';
    RAISE NOTICE '  - grant_student_course_access(student_id)';
    RAISE NOTICE '  - clear_student_device_lock(student_id)';
    RAISE NOTICE '========================================';
END $$;
