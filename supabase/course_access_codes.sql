-- ============================================
-- COURSE ACCESS CODES
-- One-time use codes for course enrollment
-- ============================================
CREATE TABLE IF NOT EXISTS public.course_access_codes (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    course_id UUID NOT NULL REFERENCES public.courses(id) ON DELETE CASCADE,
    code TEXT NOT NULL UNIQUE,
    is_used BOOLEAN DEFAULT false,
    used_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Index for fast code lookups
CREATE INDEX IF NOT EXISTS idx_course_access_codes_code ON public.course_access_codes(code);
CREATE INDEX IF NOT EXISTS idx_course_access_codes_course_id ON public.course_access_codes(course_id);

-- ============================================
-- RLS POLICIES
-- ============================================
ALTER TABLE public.course_access_codes ENABLE ROW LEVEL SECURITY;

-- Admins can do everything
CREATE POLICY "Admins have full access to course_access_codes"
    ON public.course_access_codes
    FOR ALL
    TO authenticated
    USING (
        EXISTS (
            SELECT 1 FROM public.admins
            WHERE user_id = auth.uid()
            AND role IN ('super_admin', 'admin', 'doctor')
        )
    )
    WITH CHECK (
        EXISTS (
            SELECT 1 FROM public.admins
            WHERE user_id = auth.uid()
            AND role IN ('super_admin', 'admin', 'doctor')
        )
    );

-- Students can read unused codes (to validate their own redemption)
CREATE POLICY "Students can validate unused codes"
    ON public.course_access_codes
    FOR SELECT
    TO authenticated
    USING (is_used = false);

-- Students can update a code to mark it as used (atomic redemption)
CREATE POLICY "Students can redeem unused codes"
    ON public.course_access_codes
    FOR UPDATE
    TO authenticated
    USING (is_used = false)
    WITH CHECK (is_used = true);

-- ============================================
-- RPC: Generate a single access code for a course
-- ============================================
CREATE OR REPLACE FUNCTION public.generate_course_access_code(p_course_id UUID)
RETURNS TEXT
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
    v_code TEXT;
    v_chars TEXT := 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
    v_i INTEGER;
BEGIN
    -- Only admins can call this
    IF NOT EXISTS (
        SELECT 1 FROM public.admins
        WHERE user_id = auth.uid()
        AND role IN ('super_admin', 'admin', 'doctor')
    ) THEN
        RAISE EXCEPTION 'Unauthorized';
    END IF;

    -- Generate a 10-character random code
    v_code := '';
    FOR v_i IN 1..10 LOOP
        v_code := v_code || substr(v_chars, floor(random() * length(v_chars) + 1)::int, 1);
    END LOOP;

    -- Insert the code
    INSERT INTO public.course_access_codes (course_id, code)
    VALUES (p_course_id, v_code);

    RETURN v_code;
END;
$$;

-- ============================================
-- RPC: Redeem an access code (atomic transaction)
-- Returns success boolean + message
-- ============================================
CREATE OR REPLACE FUNCTION public.redeem_course_access_code(p_code TEXT, p_course_id UUID)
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

    -- Mark code as used
    UPDATE public.course_access_codes
    SET is_used = true, used_by = v_student_id
    WHERE id = v_code_record.id;

    -- Create active enrollment
    INSERT INTO public.enrollments (student_id, course_id, status)
    VALUES (v_student_id, p_course_id, 'active');

    RETURN json_build_object('success', true, 'message', 'Enrollment successful!');
END;
$$;
