-- ============================================
-- ACCESS CODES AUDIT TRAIL
-- Add created_by tracking + update RPCs
-- Run this SQL in Supabase SQL Editor
-- ============================================

-- ============================================
-- 1. Add audit trail columns to course_access_codes
-- ============================================
DO $$
BEGIN
    IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'course_access_codes' AND column_name = 'created_by_name') THEN
        ALTER TABLE public.course_access_codes ADD COLUMN created_by_name TEXT DEFAULT NULL;
    END IF;
    IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'course_access_codes' AND column_name = 'created_by_email') THEN
        ALTER TABLE public.course_access_codes ADD COLUMN created_by_email TEXT DEFAULT NULL;
    END IF;
END $$;

-- ============================================
-- 2. Update RPC: Generate batch access codes (with admin tracking)
-- ============================================
CREATE OR REPLACE FUNCTION public.generate_course_access_codes_batch(
    p_course_id UUID,
    p_quantity INTEGER DEFAULT 5,
    p_expires_at TIMESTAMPTZ DEFAULT NULL,
    p_created_by_name TEXT DEFAULT NULL,
    p_created_by_email TEXT DEFAULT NULL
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
        INSERT INTO public.course_access_codes (course_id, code, expires_at, created_by_name, created_by_email)
        VALUES (p_course_id, v_code, p_expires_at, p_created_by_name, p_created_by_email)
        RETURNING id INTO v_new_id;

        -- Build result object
        v_result := json_build_object(
            'id', v_new_id,
            'code', v_code,
            'is_used', false,
            'created_at', NOW(),
            'expires_at', p_expires_at,
            'created_by_name', p_created_by_name,
            'created_by_email', p_created_by_email
        );

        v_codes := v_codes || v_result;
    END LOOP;

    RETURN v_codes;
END;
$$;

-- ============================================
-- 3. Update RPC: Get all access codes (return audit fields)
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
            'redeemer_name', p.full_name,
            'created_by_name', cac.created_by_name,
            'created_by_email', cac.created_by_email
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
-- 4. Update RPC: Batch generate activation codes (Super Admin Control Panel)
-- ============================================
CREATE OR REPLACE FUNCTION public.batch_generate_course_access_codes(
    p_course_id UUID,
    p_count INTEGER DEFAULT 50,
    p_created_by_name TEXT DEFAULT NULL,
    p_created_by_email TEXT DEFAULT NULL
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
                INSERT INTO public.course_access_codes (course_id, code, created_by_name, created_by_email)
                VALUES (p_course_id, v_code, p_created_by_name, p_created_by_email);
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
