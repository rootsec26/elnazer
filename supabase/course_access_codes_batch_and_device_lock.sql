-- ============================================
-- COURSE ACCESS CODES: Batch Generation + Device Lock
-- Migration: Adds device_id, used_by_email, expires_at columns
-- and batch generation RPC
-- ============================================

-- Add new columns to course_access_codes
ALTER TABLE public.course_access_codes
ADD COLUMN IF NOT EXISTS device_id TEXT NULL,
ADD COLUMN IF NOT EXISTS used_by_email TEXT NULL,
ADD COLUMN IF NOT EXISTS expires_at TIMESTAMPTZ NULL;

-- Index for device lookups
CREATE INDEX IF NOT EXISTS idx_course_access_codes_device_id ON public.course_access_codes(device_id);
CREATE INDEX IF NOT EXISTS idx_course_access_codes_expires_at ON public.course_access_codes(expires_at);

-- ============================================
-- RPC: Generate batch access codes for a course
-- Returns JSON array of generated codes
-- ============================================
CREATE OR REPLACE FUNCTION public.generate_course_access_codes_batch(
    p_course_id UUID,
    p_quantity INTEGER DEFAULT 5,
    p_expires_at TIMESTAMPTZ DEFAULT NULL
)
RETURNS JSON
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
    v_codes JSON := '[]'::json;
    v_code TEXT;
    v_chars TEXT := 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
    v_i INTEGER;
    v_j INTEGER;
    v_code_record JSON;
BEGIN
    -- Only admins can call this
    IF NOT EXISTS (
        SELECT 1 FROM public.admins
        WHERE user_id = auth.uid()
        AND role IN ('super_admin', 'admin', 'doctor')
    ) THEN
        RAISE EXCEPTION 'Unauthorized';
    END IF;

    -- Validate quantity
    IF p_quantity < 1 OR p_quantity > 500 THEN
        RAISE EXCEPTION 'Quantity must be between 1 and 500';
    END IF;

    -- Generate codes
    FOR v_i IN 1..p_quantity LOOP
        -- Generate a 12-character code in XXXX-XXXX-XXXX format
        v_code := '';
        FOR v_j IN 1..12 LOOP
            v_code := v_code || substr(v_chars, floor(random() * length(v_chars) + 1)::int, 1);
            IF v_j = 4 OR v_j = 8 THEN
                v_code := v_code || '-';
            END IF;
        END LOOP;

        -- Insert the code
        INSERT INTO public.course_access_codes (course_id, code, expires_at)
        VALUES (p_course_id, v_code, p_expires_at)
        RETURNING json_build_object(
            'id', id,
            'code', code,
            'is_used', is_used,
            'created_at', created_at,
            'expires_at', expires_at
        ) INTO v_code_record;

        v_codes := v_codes || v_code_record;
    END LOOP;

    RETURN v_codes;
END;
$$;

-- ============================================
-- Updated RPC: Redeem access code with device lock
-- Now stores device_id and used_by_email
-- ============================================
CREATE OR REPLACE FUNCTION public.redeem_course_access_code(
    p_code TEXT,
    p_course_id UUID,
    p_device_id TEXT DEFAULT NULL,
    p_email TEXT DEFAULT NULL
)
RETURNS JSON
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
    v_code_record RECORD;
    v_student_id UUID;
    v_enrollment_exists BOOLEAN;
BEGIN
    v_student_id := auth.uid();

    IF v_student_id IS NULL THEN
        RETURN json_build_object('success', false, 'message', 'You must be logged in');
    END IF;

    -- Lock the row to prevent race conditions
    SELECT id, course_id, is_used, device_id, expires_at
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
        -- Check if it's the same device re-accessing
        IF p_device_id IS NOT NULL AND v_code_record.device_id = p_device_id THEN
            -- Same device, allow re-enrollment check
            SELECT EXISTS(
                SELECT 1 FROM public.enrollments
                WHERE student_id = v_student_id AND course_id = p_course_id AND status = 'active'
            ) INTO v_enrollment_exists;

            IF v_enrollment_exists THEN
                RETURN json_build_object('success', true, 'message', 'Access restored');
            END IF;
        END IF;
        RETURN json_build_object('success', false, 'message', 'Code is already used');
    END IF;

    -- Validate code has not expired
    IF v_code_record.expires_at IS NOT NULL AND v_code_record.expires_at < NOW() THEN
        RETURN json_build_object('success', false, 'message', 'Code has expired');
    END IF;

    -- Validate code belongs to this course
    IF v_code_record.course_id != p_course_id THEN
        RETURN json_build_object('success', false, 'message', 'Code is invalid for this course');
    END IF;

    -- Check if student already has an active enrollment
    IF EXISTS (
        SELECT 1 FROM public.enrollments
        WHERE student_id = v_student_id AND course_id = p_course_id AND status = 'active'
    ) THEN
        RETURN json_build_object('success', false, 'message', 'You are already enrolled in this course');
    END IF;

    -- Mark code as used with device lock and email
    UPDATE public.course_access_codes
    SET is_used = true,
        used_by = v_student_id,
        used_by_email = COALESCE(p_email, used_by_email),
        device_id = COALESCE(p_device_id, device_id)
    WHERE id = v_code_record.id;

    -- Create active enrollment
    INSERT INTO public.enrollments (student_id, course_id, status)
    VALUES (v_student_id, p_course_id, 'active');

    RETURN json_build_object('success', true, 'message', 'Enrollment successful!');
END;
$$;

-- ============================================
-- RPC: Get all access codes for a course (admin)
-- Returns codes with redemption details
-- ============================================
CREATE OR REPLACE FUNCTION public.get_course_access_codes(p_course_id UUID)
RETURNS JSON
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
    v_codes JSON;
BEGIN
    -- Only admins can call this
    IF NOT EXISTS (
        SELECT 1 FROM public.admins
        WHERE user_id = auth.uid()
        AND role IN ('super_admin', 'admin', 'doctor')
    ) THEN
        RAISE EXCEPTION 'Unauthorized';
    END IF;

    SELECT json_agg(
        json_build_object(
            'id', cac.id,
            'code', cac.code,
            'is_used', cac.is_used,
            'used_by', cac.used_by,
            'used_by_email', cac.used_by_email,
            'device_id', cac.device_id,
            'expires_at', cac.expires_at,
            'created_at', cac.created_at,
            'used_at', cac.used_at,
            'redeemer_name', p.full_name
        )
        ORDER BY cac.created_at DESC
    ) INTO v_codes
    FROM public.course_access_codes cac
    LEFT JOIN public.profiles p ON p.id = cac.used_by
    WHERE cac.course_id = p_course_id;

    RETURN COALESCE(v_codes, '[]'::json);
END;
$$;
