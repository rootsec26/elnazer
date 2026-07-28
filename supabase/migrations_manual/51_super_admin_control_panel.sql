-- ==========================================
-- Super Admin Master Control Panel
-- Migration 51: user_content_restrictions & system_settings
-- ==========================================

-- 0. Prepare profiles and enrollments for new features
-- Add device tracking columns to profiles
ALTER TABLE public.profiles
    ADD COLUMN IF NOT EXISTS active_device_id TEXT,
    ADD COLUMN IF NOT EXISTS device_count INTEGER DEFAULT 0;

-- Allow 'revoked' status in enrollments for super admin revocations
ALTER TABLE public.enrollments
    DROP CONSTRAINT IF EXISTS enrollments_status_check;
ALTER TABLE public.enrollments
    ADD CONSTRAINT enrollments_status_check
    CHECK (status IN ('pending', 'active', 'expired', 'revoked'));

-- 1. Content Restriction Table
-- Tracks per-student, per-content-item restrictions set by super admins.
CREATE TABLE IF NOT EXISTS public.user_content_restrictions (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    content_id UUID NOT NULL,
    content_type TEXT NOT NULL CHECK (content_type IN ('video', 'quiz', 'file', 'summary', 'course')),
    restricted_by UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    is_blocked BOOLEAN NOT NULL DEFAULT true,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    UNIQUE(user_id, content_id, content_type)
);

CREATE INDEX IF NOT EXISTS idx_user_content_restrictions_user
    ON public.user_content_restrictions(user_id);
CREATE INDEX IF NOT EXISTS idx_user_content_restrictions_content
    ON public.user_content_restrictions(content_id, content_type);

ALTER TABLE public.user_content_restrictions ENABLE ROW LEVEL SECURITY;

-- Drop policies first to make migration idempotent
DROP POLICY IF EXISTS "Content restrictions readable by authenticated" ON public.user_content_restrictions;
DROP POLICY IF EXISTS "Content restrictions managed by super admins" ON public.user_content_restrictions;
DROP POLICY IF EXISTS "Content restrictions update by super admins" ON public.user_content_restrictions;
DROP POLICY IF EXISTS "Content restrictions delete by super admins" ON public.user_content_restrictions;

-- Anyone authenticated can read (to enforce restrictions on frontend)
CREATE POLICY "Content restrictions readable by authenticated"
    ON public.user_content_restrictions FOR SELECT
    TO authenticated
    USING (true);

-- Only super admins can insert/update/delete restrictions
CREATE POLICY "Content restrictions managed by super admins"
    ON public.user_content_restrictions FOR INSERT
    TO authenticated
    WITH CHECK (
        EXISTS (
            SELECT 1 FROM public.admins
            WHERE user_id = auth.uid()
            AND role = 'super_admin'
        )
    );

CREATE POLICY "Content restrictions update by super admins"
    ON public.user_content_restrictions FOR UPDATE
    TO authenticated
    USING (
        EXISTS (
            SELECT 1 FROM public.admins
            WHERE user_id = auth.uid()
            AND role = 'super_admin'
        )
    );

CREATE POLICY "Content restrictions delete by super admins"
    ON public.user_content_restrictions FOR DELETE
    TO authenticated
    USING (
        EXISTS (
            SELECT 1 FROM public.admins
            WHERE user_id = auth.uid()
            AND role = 'super_admin'
        )
    );

-- 2. System Settings Table
-- Stores global platform configuration toggles like maintenance mode & exam lock.
CREATE TABLE IF NOT EXISTS public.system_settings (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    key TEXT NOT NULL UNIQUE,
    value JSONB NOT NULL DEFAULT 'false',
    label TEXT,
    description TEXT,
    updated_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

ALTER TABLE public.system_settings ENABLE ROW LEVEL SECURITY;

-- Drop policies first to make migration idempotent
DROP POLICY IF EXISTS "System settings readable by authenticated" ON public.system_settings;
DROP POLICY IF EXISTS "System settings writeable by super admins" ON public.system_settings;
DROP POLICY IF EXISTS "System settings update by super admins" ON public.system_settings;

-- Authenticated users can read system settings (needed for mode checks)
CREATE POLICY "System settings readable by authenticated"
    ON public.system_settings FOR SELECT
    TO authenticated
    USING (true);

-- Only super admins can modify system settings
CREATE POLICY "System settings writeable by super admins"
    ON public.system_settings FOR INSERT
    TO authenticated
    WITH CHECK (
        EXISTS (
            SELECT 1 FROM public.admins
            WHERE user_id = auth.uid()
            AND role = 'super_admin'
        )
    );

CREATE POLICY "System settings update by super admins"
    ON public.system_settings FOR UPDATE
    TO authenticated
    USING (
        EXISTS (
            SELECT 1 FROM public.admins
            WHERE user_id = auth.uid()
            AND role = 'super_admin'
        )
    );

-- Insert default settings if they don't exist
INSERT INTO public.system_settings (key, value, label, description)
VALUES
    ('global_maintenance_mode', 'false', 'Global Maintenance Mode',
     'When enabled, non-admin users cannot access the platform.'),
    ('exam_lock_mode', 'false', 'Exam Lock Mode',
     'When enabled, non-exam sections are restricted during live exam periods.')
ON CONFLICT (key) DO NOTHING;

-- 3. RPC: Flush student sessions and reset device state
-- Clears all active sessions AND resets profile device tracking fields.
CREATE OR REPLACE FUNCTION public.flush_student_sessions(
    p_student_id UUID
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
    v_session_count INTEGER;
BEGIN
    -- Only super admins can flush sessions
    IF NOT EXISTS (
        SELECT 1 FROM public.admins
        WHERE user_id = auth.uid()
        AND role = 'super_admin'
    ) THEN
        RETURN jsonb_build_object(
            'success', false,
            'error', 'Only super admins can flush student sessions'
        );
    END IF;

    -- Delete all active sessions for this student
    DELETE FROM public.user_sessions
    WHERE user_id = p_student_id
    AND is_active = true;

    GET DIAGNOSTICS v_session_count = ROW_COUNT;

    -- Reset profile device tracking fields
    UPDATE public.profiles
    SET
        active_device_id = NULL,
        device_count = 0,
        updated_at = NOW()
    WHERE id = p_student_id;

    RETURN jsonb_build_object(
        'success', true,
        'message', 'Student sessions flushed and device state reset successfully',
        'sessions_terminated', v_session_count,
        'student_id', p_student_id
    );
END;
$$;

GRANT EXECUTE ON FUNCTION public.flush_student_sessions TO authenticated;

-- 4. Helper function to get system setting by key
CREATE OR REPLACE FUNCTION public.get_system_setting(p_key TEXT)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
    v_value JSONB;
BEGIN
    SELECT value INTO v_value
    FROM public.system_settings
    WHERE key = p_key;

    RETURN v_value;
END;
$$;

GRANT EXECUTE ON FUNCTION public.get_system_setting TO authenticated;

-- 5. Helper function to upsert a system setting
CREATE OR REPLACE FUNCTION public.upsert_system_setting(
    p_key TEXT,
    p_value JSONB,
    p_label TEXT DEFAULT NULL,
    p_description TEXT DEFAULT NULL
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
    -- Only super admins can update system settings
    IF NOT EXISTS (
        SELECT 1 FROM public.admins
        WHERE user_id = auth.uid()
        AND role = 'super_admin'
    ) THEN
        RETURN jsonb_build_object(
            'success', false,
            'error', 'Only super admins can update system settings'
        );
    END IF;

    INSERT INTO public.system_settings (key, value, label, description, updated_by, updated_at)
    VALUES (p_key, p_value, p_label, p_description, auth.uid(), NOW())
    ON CONFLICT (key) DO UPDATE SET
        value = EXCLUDED.value,
        label = COALESCE(p_label, system_settings.label),
        description = COALESCE(p_description, system_settings.description),
        updated_by = auth.uid(),
        updated_at = NOW();

    RETURN jsonb_build_object(
        'success', true,
        'key', p_key,
        'value', p_value
    );
END;
$$;

GRANT EXECUTE ON FUNCTION public.upsert_system_setting TO authenticated;

-- 6. RPC: Get session count for a student
CREATE OR REPLACE FUNCTION public.get_student_session_count(
    p_student_id UUID
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
    v_count INTEGER;
BEGIN
    -- Only super admins can view session counts
    IF NOT EXISTS (
        SELECT 1 FROM public.admins
        WHERE user_id = auth.uid()
        AND role = 'super_admin'
    ) THEN
        RETURN jsonb_build_object(
            'success', false,
            'error', 'Only super admins can view student session counts'
        );
    END IF;

    SELECT COUNT(*) INTO v_count
    FROM public.user_sessions
    WHERE user_id = p_student_id AND is_active = true;

    RETURN jsonb_build_object(
        'success', true,
        'student_id', p_student_id,
        'active_session_count', v_count
    );
END;
$$;

GRANT EXECUTE ON FUNCTION public.get_student_session_count TO authenticated;

-- ============================================
-- 7. RPC: Batch generate activation codes
-- Generates N unique codes for a course in one call.
-- Each code follows format: NZR-2026-XXXX (uppercase alphanumeric)
-- ============================================
CREATE OR REPLACE FUNCTION public.batch_generate_course_access_codes(
    p_course_id UUID,
    p_count INTEGER DEFAULT 50
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
    v_code TEXT;
    v_chars TEXT := 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
    v_i INTEGER;
    v_j INTEGER;
    v_generated INTEGER := 0;
    v_codes TEXT[] := '{}';
    v_max_attempts INTEGER := 100;
    v_attempt INTEGER;
BEGIN
    -- Only super admins can batch generate codes
    IF NOT EXISTS (
        SELECT 1 FROM public.admins
        WHERE user_id = auth.uid()
        AND role = 'super_admin'
    ) THEN
        RETURN jsonb_build_object(
            'success', false,
            'error', 'Only super admins can batch generate codes'
        );
    END IF;

    IF p_count < 1 OR p_count > 1000 THEN
        RETURN jsonb_build_object(
            'success', false,
            'error', 'Count must be between 1 and 1000'
        );
    END IF;

    FOR v_i IN 1..p_count LOOP
        v_attempt := 0;
        LOOP
            v_attempt := v_attempt + 1;
            -- Generate NZR-2026-XXXX format
            v_code := 'NZR-2026-';
            FOR v_j IN 1..4 LOOP
                v_code := v_code || substr(v_chars, floor(random() * length(v_chars) + 1)::int, 1);
            END LOOP;

            -- Exit if unique, retry if collision
            BEGIN
                INSERT INTO public.course_access_codes (course_id, code)
                VALUES (p_course_id, v_code);
                v_generated := v_generated + 1;
                v_codes := array_append(v_codes, v_code);
                EXIT;
            EXCEPTION WHEN unique_violation THEN
                IF v_attempt >= v_max_attempts THEN
                    EXIT;
                END IF;
            END;
        END LOOP;
    END LOOP;

    RETURN jsonb_build_object(
        'success', true,
        'course_id', p_course_id,
        'requested', p_count,
        'generated', v_generated,
        'codes', v_codes
    );
END;
$$;

GRANT EXECUTE ON FUNCTION public.batch_generate_course_access_codes TO authenticated;

-- ============================================
-- 8. RPC: Batch academic year promotion
-- Upgrades all students to the next academic level:
--   1st Secondary -> 2nd Secondary
--   2nd Secondary -> 3rd Secondary
--   3rd Secondary -> Alumni / Graduated
-- ============================================
CREATE OR REPLACE FUNCTION public.batch_academic_year_promotion()
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
    v_first_to_second INTEGER := 0;
    v_second_to_third INTEGER := 0;
    v_third_to_alumni INTEGER := 0;
BEGIN
    -- Only super admins can trigger promotion
    IF NOT EXISTS (
        SELECT 1 FROM public.admins
        WHERE user_id = auth.uid()
        AND role = 'super_admin'
    ) THEN
        RETURN jsonb_build_object(
            'success', false,
            'error', 'Only super admins can trigger academic year promotion'
        );
    END IF;

    -- 1st Secondary -> 2nd Secondary
    UPDATE public.profiles
    SET academic_level = '2nd Secondary', updated_at = NOW()
    WHERE academic_level = '1st Secondary';
    GET DIAGNOSTICS v_first_to_second = ROW_COUNT;

    -- 2nd Secondary -> 3rd Secondary
    UPDATE public.profiles
    SET academic_level = '3rd Secondary', updated_at = NOW()
    WHERE academic_level = '2nd Secondary';
    GET DIAGNOSTICS v_second_to_third = ROW_COUNT;

    -- 3rd Secondary -> Alumni / Graduated
    UPDATE public.profiles
    SET academic_level = 'Alumni / Graduated', updated_at = NOW()
    WHERE academic_level = '3rd Secondary';
    GET DIAGNOSTICS v_third_to_alumni = ROW_COUNT;

    RETURN jsonb_build_object(
        'success', true,
        'message', 'Academic year promotion completed',
        'first_to_second', v_first_to_second,
        'second_to_third', v_second_to_third,
        'third_to_alumni', v_third_to_alumni,
        'total_updated', v_first_to_second + v_second_to_third + v_third_to_alumni
    );
END;
$$;

GRANT EXECUTE ON FUNCTION public.batch_academic_year_promotion TO authenticated;
