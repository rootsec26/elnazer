-- 1. Add used_at column to course_access_codes
ALTER TABLE public.course_access_codes
ADD COLUMN IF NOT EXISTS used_at TIMESTAMPTZ;

-- 2. Update redeem_course_access_code to also set used_at
CREATE OR REPLACE FUNCTION public.redeem_course_access_code(
    p_code TEXT, 
    p_course_id UUID
)
RETURNS JSON
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
    v_code_record RECORD;
    v_student_id UUID;
BEGIN
    v_student_id := auth.uid();

    IF v_student_id IS NULL THEN
        RETURN json_build_object('success', false, 'message', 'You must be logged in');
    END IF;

    -- Lock the row to prevent race conditions
    SELECT id, course_id, is_used
    INTO v_code_record
    FROM public.course_access_codes
    WHERE code = p_code
    FOR UPDATE;

    -- Validate code exists
    IF v_code_record IS NULL THEN
        RETURN json_build_object('success', false, 'message', 'Code is invalid');
    END IF;

    -- Validate code is not used
    IF v_code_record.is_used THEN
        RETURN json_build_object('success', false, 'message', 'Code is already used');
    END IF;

    -- Validate code belongs to this course
    IF v_code_record.course_id != p_course_id THEN
        RETURN json_build_object('success', false, 'message', 'Code is invalid for this course');
    END IF;

    -- Check if student already has an enrollment
    IF EXISTS (
        SELECT 1 FROM public.enrollments
        WHERE student_id = v_student_id AND course_id = p_course_id
    ) THEN
        RETURN json_build_object('success', false, 'message', 'You are already enrolled in this course');
    END IF;

    -- Mark code as used with timestamp and link user
    UPDATE public.course_access_codes
    SET is_used = true, used_by = v_student_id, used_at = NOW()
    WHERE id = v_code_record.id;

    -- Create active enrollment
    INSERT INTO public.enrollments (student_id, course_id, status)
    VALUES (v_student_id, p_course_id, 'active');

    RETURN json_build_object('success', true, 'message', 'Enrollment successful!');
END;
$$;
