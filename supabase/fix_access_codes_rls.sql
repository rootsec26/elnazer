-- ============================================
-- FIX: Access Codes Batch Generation + RLS
-- Run this SQL in Supabase SQL Editor
-- ============================================

-- ============================================
-- 1. Ensure course_access_codes table has all needed columns
-- ============================================
CREATE TABLE IF NOT EXISTS public.course_access_codes (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    course_id UUID NOT NULL REFERENCES public.courses(id) ON DELETE CASCADE,
    code TEXT NOT NULL UNIQUE,
    is_used BOOLEAN DEFAULT false,
    used_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
    used_by_email TEXT DEFAULT NULL,
    device_id TEXT DEFAULT NULL,
    expires_at TIMESTAMPTZ DEFAULT NULL,
    used_at TIMESTAMPTZ DEFAULT NULL,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Add columns if table already existed without them
DO $$
BEGIN
    IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'course_access_codes' AND column_name = 'device_id') THEN
        ALTER TABLE public.course_access_codes ADD COLUMN device_id TEXT DEFAULT NULL;
    END IF;
    IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'course_access_codes' AND column_name = 'used_by_email') THEN
        ALTER TABLE public.course_access_codes ADD COLUMN used_by_email TEXT DEFAULT NULL;
    END IF;
    IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'course_access_codes' AND column_name = 'expires_at') THEN
        ALTER TABLE public.course_access_codes ADD COLUMN expires_at TIMESTAMPTZ DEFAULT NULL;
    END IF;
    IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'course_access_codes' AND column_name = 'used_at') THEN
        ALTER TABLE public.course_access_codes ADD COLUMN used_at TIMESTAMPTZ DEFAULT NULL;
    END IF;
END $$;

-- Indexes
CREATE INDEX IF NOT EXISTS idx_course_access_codes_code ON public.course_access_codes(code);
CREATE INDEX IF NOT EXISTS idx_course_access_codes_course_id ON public.course_access_codes(course_id);
CREATE INDEX IF NOT EXISTS idx_course_access_codes_device_id ON public.course_access_codes(device_id);

-- ============================================
-- 2. RLS Policies for course_access_codes
-- ============================================
ALTER TABLE public.course_access_codes ENABLE ROW LEVEL SECURITY;

-- Drop existing policies to avoid conflicts
DROP POLICY IF EXISTS "Admins have full access to course_access_codes" ON public.course_access_codes;
DROP POLICY IF EXISTS "Students can validate unused codes" ON public.course_access_codes;
DROP POLICY IF EXISTS "Students can redeem unused codes" ON public.course_access_codes;
DROP POLICY IF EXISTS "Admins full access on access_codes" ON public.course_access_codes;

-- Admins can do everything
CREATE POLICY "Admins full access on course_access_codes"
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

-- Students can read unused codes (for validation)
CREATE POLICY "Students can read unused codes"
    ON public.course_access_codes
    FOR SELECT
    TO authenticated
    USING (is_used = false);

-- Students can update a code to mark it as used
CREATE POLICY "Students can redeem unused codes"
    ON public.course_access_codes
    FOR UPDATE
    TO authenticated
    USING (is_used = false)
    WITH CHECK (is_used = true);

-- ============================================
-- 3. RPC: Generate batch access codes (simple + reliable)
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
    v_new_id UUID;
    v_result JSON;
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

    -- Generate codes one by one
    FOR v_i IN 1..p_quantity LOOP
        -- Generate a 12-char code in XXXX-XXXX-XXXX format
        v_code := '';
        FOR v_j IN 1..12 LOOP
            v_code := v_code || substr(v_chars, floor(random() * length(v_chars) + 1)::int, 1);
            IF v_j = 4 OR v_j = 8 THEN
                v_code := v_code || '-';
            END IF;
        END LOOP;

        -- Insert and capture the new row
        INSERT INTO public.course_access_codes (course_id, code, expires_at)
        VALUES (p_course_id, v_code, p_expires_at)
        RETURNING id INTO v_new_id;

        -- Build result object
        v_result := json_build_object(
            'id', v_new_id,
            'code', v_code,
            'is_used', false,
            'created_at', NOW(),
            'expires_at', p_expires_at
        );

        v_codes := v_codes || v_result;
    END LOOP;

    RETURN v_codes;
END;
$$;

-- ============================================
-- 4. RPC: Get all access codes for a course (admin)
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

-- ============================================
-- 5. RPC: Redeem access code with device lock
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
        -- Check if same device re-accessing
        IF p_device_id IS NOT NULL AND v_code_record.device_id = p_device_id THEN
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

    -- Validate not expired
    IF v_code_record.expires_at IS NOT NULL AND v_code_record.expires_at < NOW() THEN
        RETURN json_build_object('success', false, 'message', 'Code has expired');
    END IF;

    -- Validate belongs to this course
    IF v_code_record.course_id != p_course_id THEN
        RETURN json_build_object('success', false, 'message', 'Code is invalid for this course');
    END IF;

    -- Check if already enrolled
    IF EXISTS (
        SELECT 1 FROM public.enrollments
        WHERE student_id = v_student_id AND course_id = p_course_id AND status = 'active'
    ) THEN
        RETURN json_build_object('success', false, 'message', 'You are already enrolled in this course');
    END IF;

    -- Mark code as used
    UPDATE public.course_access_codes
    SET is_used = true,
        used_by = v_student_id,
        used_by_email = COALESCE(p_email, used_by_email),
        device_id = COALESCE(p_device_id, device_id),
        used_at = NOW()
    WHERE id = v_code_record.id;

    -- Create enrollment
    INSERT INTO public.enrollments (student_id, course_id, status)
    VALUES (v_student_id, p_course_id, 'active');

    RETURN json_build_object('success', true, 'message', 'Enrollment successful!');
END;
$$;

-- ============================================
-- 6. FIX: RLS for unit_videos (403 error)
-- ============================================
ALTER TABLE public.unit_videos ENABLE ROW LEVEL SECURITY;

-- Drop restrictive policies
DROP POLICY IF EXISTS "Allow public/authenticated read access to unit_videos" ON public.unit_videos;
DROP POLICY IF EXISTS "Users can view unit_videos" ON public.unit_videos;
DROP POLICY IF EXISTS "Authenticated users can view unit_videos" ON public.unit_videos;

-- Allow all authenticated users to read unit_videos
CREATE POLICY "Authenticated users can read unit_videos"
    ON public.unit_videos
    FOR SELECT
    TO authenticated
    USING (true);

-- Allow admins full access
CREATE POLICY "Admins full access on unit_videos"
    ON public.unit_videos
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

-- ============================================
-- 7. FIX: RLS for unit_files (403 error)
-- ============================================
ALTER TABLE public.unit_files ENABLE ROW LEVEL SECURITY;

-- Drop restrictive policies
DROP POLICY IF EXISTS "Allow public/authenticated read access to unit_files" ON public.unit_files;
DROP POLICY IF EXISTS "Users can view unit_files" ON public.unit_files;
DROP POLICY IF EXISTS "Authenticated users can view unit_files" ON public.unit_files;

-- Allow all authenticated users to read unit_files
CREATE POLICY "Authenticated users can read unit_files"
    ON public.unit_files
    FOR SELECT
    TO authenticated
    USING (true);

-- Allow admins full access
CREATE POLICY "Admins full access on unit_files"
    ON public.unit_files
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
