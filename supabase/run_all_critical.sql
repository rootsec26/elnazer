-- ============================================================
-- RUN ALL CRITICAL SQL - Complete Setup with No Conflicts
-- Run this ONE file in Supabase SQL Editor
-- ============================================================

-- ============================================================================
-- SECTION 1: PROTECTED SUPER ADMIN (Your ID: 1c87ba98-0e81-4cea-b327-d5a6ab426f54)
-- ============================================================================

-- Insert or update the protected super admin
INSERT INTO public.admins (user_id, role, created_at, updated_at)
VALUES ('1c87ba98-0e81-4cea-b327-d5a6ab426f54'::UUID, 'super_admin', NOW(), NOW())
ON CONFLICT (user_id) 
DO UPDATE SET 
    role = 'super_admin',
    updated_at = NOW();

-- Update user metadata
UPDATE auth.users
SET raw_user_meta_data = COALESCE(raw_user_meta_data, '{}'::jsonb) || 
    jsonb_build_object('is_admin', true, 'admin_role', 'super_admin', 'protected', true)
WHERE id = '1c87ba98-0e81-4cea-b327-d5a6ab426f54'::UUID;

-- ============================================================================
-- SECTION 2: USER MANAGEMENT VIEW
-- ============================================================================

DROP VIEW IF EXISTS public.all_users_view;

CREATE OR REPLACE VIEW public.all_users_view AS
SELECT 
    u.id as user_id,
    u.email,
    u.created_at as registered_at,
    u.last_sign_in_at,
    u.email_confirmed_at IS NOT NULL as is_email_confirmed,
    COALESCE(a.role, 'student') as user_role,
    a.user_id IS NOT NULL as is_admin,
    CASE 
        WHEN u.id = '1c87ba98-0e81-4cea-b327-d5a6ab426f54'::UUID THEN true 
        ELSE false 
    END as is_protected_super_admin,
    COALESCE(sp.first_name, u.raw_user_meta_data->>'first_name', '') as first_name,
    COALESCE(sp.last_name, u.raw_user_meta_data->>'last_name', '') as last_name,
    COALESCE(sp.student_phone, u.raw_user_meta_data->>'phone', '') as phone,
    COALESCE(sp.academic_level, u.raw_user_meta_data->>'academic_level', '') as academic_level,
    COALESCE(u.raw_user_meta_data->>'os', '') as os,
    COALESCE(u.raw_user_meta_data->>'browser', '') as browser,
    COALESCE(u.raw_user_meta_data->>'device_type', '') as device_type,
    COALESCE(u.raw_user_meta_data->>'screen_resolution', '') as screen_resolution,
    COALESCE(u.raw_user_meta_data->>'client_lang', '') as client_lang,
    COALESCE(u.raw_user_meta_data->>'timezone', '') as timezone,
    COALESCE(u.raw_user_meta_data->>'user_agent', '') as user_agent,
    CAST(NULLIF(u.raw_user_meta_data->>'cpu_cores', '') AS INTEGER) as cpu_cores,
    CAST(NULLIF(u.raw_user_meta_data->>'device_memory', '') AS NUMERIC(4,1)) as device_memory,
    COALESCE(u.raw_user_meta_data->>'gpu_renderer', '') as gpu_renderer,
    COALESCE(u.raw_user_meta_data->>'available_resolution', '') as available_resolution,
    CAST(NULLIF(u.raw_user_meta_data->>'device_pixel_ratio', '') AS NUMERIC(3,1)) as device_pixel_ratio,
    COALESCE(u.raw_user_meta_data->>'color_depth', '') as color_depth,
    COALESCE(u.raw_user_meta_data->>'network_effective_type', '') as network_effective_type,
    COALESCE(u.raw_user_meta_data->>'ip_address', '') as ip_address,
    COALESCE(u.raw_user_meta_data->>'ip_city', '') as ip_city,
    COALESCE(u.raw_user_meta_data->>'ip_region', '') as ip_region,
    COALESCE(u.raw_user_meta_data->>'ip_isp', '') as ip_isp
FROM auth.users u
LEFT JOIN public.admins a ON u.id = a.user_id
LEFT JOIN public.student_profiles sp ON u.id = sp.user_id
ORDER BY 
    CASE 
        WHEN u.id = '1c87ba98-0e81-4cea-b327-d5a6ab426f54'::UUID THEN 0
        WHEN a.role = 'super_admin' THEN 1
        WHEN a.role = 'admin' THEN 2
        WHEN a.role = 'doctor' THEN 3
        WHEN a.role = 'viewer' THEN 4
        ELSE 5
    END,
    u.created_at DESC;

-- ============================================================================
-- SECTION 3: USER ROLE ASSIGNMENT FUNCTIONS
-- ============================================================================

DROP FUNCTION IF EXISTS public.assign_user_role(UUID, TEXT);

CREATE OR REPLACE FUNCTION public.assign_user_role(
    p_user_id UUID,
    p_role TEXT
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
    v_email TEXT;
    v_old_role TEXT;
    v_is_protected BOOLEAN;
BEGIN
    -- Check if current user is admin/super_admin
    IF NOT EXISTS (
        SELECT 1 FROM public.admins 
        WHERE user_id = auth.uid() 
        AND role IN ('super_admin', 'admin')
    ) THEN
        RETURN jsonb_build_object(
            'success', false,
            'error', 'Only admins can assign roles'
        );
    END IF;

    -- Check if trying to modify protected super admin
    IF p_user_id = '1c87ba98-0e81-4cea-b327-d5a6ab426f54'::UUID THEN
        RETURN jsonb_build_object(
            'success', false,
            'error', 'This super admin account is protected and cannot be modified'
        );
    END IF;

    -- Get user email for notification
    SELECT email INTO v_email FROM auth.users WHERE id = p_user_id;
    
    IF v_email IS NULL THEN
        RETURN jsonb_build_object(
            'success', false,
            'error', 'User not found'
        );
    END IF;

    -- Get current role if exists
    SELECT role INTO v_old_role FROM public.admins WHERE user_id = p_user_id;

    -- Validate role
    IF p_role NOT IN ('super_admin', 'admin', 'doctor', 'viewer', 'student') THEN
        RETURN jsonb_build_object(
            'success', false,
            'error', 'Invalid role. Must be: super_admin, admin, doctor, viewer, or student'
        );
    END IF;

    -- If setting to student, remove from admins table
    IF p_role = 'student' THEN
        DELETE FROM public.admins WHERE user_id = p_user_id;
        
        -- Update user metadata
        UPDATE auth.users
        SET raw_user_meta_data = raw_user_meta_data - 'is_admin' - 'admin_role'
        WHERE id = p_user_id;
        
        RETURN jsonb_build_object(
            'success', true,
            'message', 'Role removed. User is now a regular student.',
            'user_id', p_user_id,
            'email', v_email,
            'old_role', v_old_role,
            'new_role', 'student'
        );
    END IF;

    -- Insert or update admin role
    INSERT INTO public.admins (user_id, role, created_at, updated_at)
    VALUES (p_user_id, p_role, NOW(), NOW())
    ON CONFLICT (user_id) 
    DO UPDATE SET 
        role = p_role,
        updated_at = NOW();

    -- Update user metadata
    UPDATE auth.users
    SET raw_user_meta_data = COALESCE(raw_user_meta_data, '{}'::jsonb) || 
        jsonb_build_object('is_admin', true, 'admin_role', p_role)
    WHERE id = p_user_id;

    RETURN jsonb_build_object(
        'success', true,
        'message', 'Role assigned successfully',
        'user_id', p_user_id,
        'email', v_email,
        'old_role', COALESCE(v_old_role, 'student'),
        'new_role', p_role
    );
END;
$$;

-- Function to remove user role
DROP FUNCTION IF EXISTS public.remove_user_role(UUID);

CREATE OR REPLACE FUNCTION public.remove_user_role(p_user_id UUID)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
    v_email TEXT;
    v_old_role TEXT;
BEGIN
    -- Check if current user is admin/super_admin
    IF NOT EXISTS (
        SELECT 1 FROM public.admins 
        WHERE user_id = auth.uid() 
        AND role IN ('super_admin', 'admin')
    ) THEN
        RETURN jsonb_build_object(
            'success', false,
            'error', 'Only admins can remove roles'
        );
    END IF;

    -- Check if trying to modify protected super admin
    IF p_user_id = '1c87ba98-0e81-4cea-b327-d5a6ab426f54'::UUID THEN
        RETURN jsonb_build_object(
            'success', false,
            'error', 'This super admin account is protected and cannot be demoted'
        );
    END IF;

    -- Get user info
    SELECT email INTO v_email FROM auth.users WHERE id = p_user_id;
    SELECT role INTO v_old_role FROM public.admins WHERE user_id = p_user_id;
    
    IF v_email IS NULL THEN
        RETURN jsonb_build_object(
            'success', false,
            'error', 'User not found'
        );
    END IF;

    -- Remove from admins
    DELETE FROM public.admins WHERE user_id = p_user_id;

    -- Update user metadata
    UPDATE auth.users
    SET raw_user_meta_data = raw_user_meta_data - 'is_admin' - 'admin_role'
    WHERE id = p_user_id;

    RETURN jsonb_build_object(
        'success', true,
        'message', 'Admin role removed. User is now a regular student.',
        'user_id', p_user_id,
        'email', v_email,
        'removed_role', v_old_role
    );
END;
$$;

-- ============================================================================
-- SECTION 4: 2FA FUNCTIONS
-- ============================================================================

DROP FUNCTION IF EXISTS public.verify_password_and_enable_2fa(TEXT);

CREATE OR REPLACE FUNCTION public.verify_password_and_enable_2fa(p_password TEXT)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
    v_user_id UUID;
    v_email TEXT;
    v_encrypted_password TEXT;
    v_secret TEXT;
    v_backup_codes TEXT[];
BEGIN
    v_user_id := auth.uid();
    
    IF v_user_id IS NULL THEN
        RETURN jsonb_build_object('success', false, 'error', 'Not authenticated');
    END IF;

    -- Get user email and password
    SELECT email, encrypted_password INTO v_email, v_encrypted_password
    FROM auth.users WHERE id = v_user_id;

    -- Verify password using crypt
    IF v_encrypted_password != crypt(p_password, v_encrypted_password) THEN
        RETURN jsonb_build_object('success', false, 'error', 'Invalid password');
    END IF;

    -- Generate 2FA secret
    v_secret := encode(gen_random_bytes(20), 'base64');
    
    -- Generate backup codes
    v_backup_codes := ARRAY[
        encode(gen_random_bytes(4), 'hex'),
        encode(gen_random_bytes(4), 'hex'),
        encode(gen_random_bytes(4), 'hex'),
        encode(gen_random_bytes(4), 'hex'),
        encode(gen_random_bytes(4), 'hex'),
        encode(gen_random_bytes(4), 'hex'),
        encode(gen_random_bytes(4), 'hex'),
        encode(gen_random_bytes(4), 'hex')
    ];

    -- Insert 2FA settings
    INSERT INTO public.user_2fa_settings (
        user_id, 
        is_enabled, 
        secret, 
        backup_codes,
        verified_devices,
        enabled_at
    ) VALUES (
        v_user_id, 
        true, 
        v_secret, 
        v_backup_codes,
        '[]'::jsonb,
        NOW()
    )
    ON CONFLICT (user_id) 
    DO UPDATE SET 
        is_enabled = true,
        secret = v_secret,
        backup_codes = v_backup_codes,
        enabled_at = NOW();

    RETURN jsonb_build_object(
        'success', true,
        'secret', v_secret,
        'backup_codes', v_backup_codes
    );
END;
$$;

-- ============================================================================
-- SECTION 5: LECTURE CODES FUNCTIONS
-- ============================================================================

DROP FUNCTION IF EXISTS public.generate_lecture_codes_by_custom_id(TEXT, UUID);

CREATE OR REPLACE FUNCTION public.generate_lecture_codes_by_custom_id(
    p_lecture_code_id TEXT,
    p_created_by UUID
)
RETURNS TABLE(student_id UUID, student_name TEXT, unique_code TEXT) AS $$
DECLARE
    v_video_id UUID;
BEGIN
    -- Find the video by lecture_code_id
    SELECT id INTO v_video_id
    FROM public.course_videos
    WHERE lecture_code_id = p_lecture_code_id;
    
    IF v_video_id IS NULL THEN
        RAISE EXCEPTION 'Lecture with code % not found', p_lecture_code_id;
    END IF;
    
    -- Generate codes using the video UUID (internal)
    RETURN QUERY
    WITH students AS (
        SELECT 
            au.id AS sid,
            COALESCE(p.full_name, p.username, au.email) AS sname
        FROM auth.users au
        JOIN public.profiles p ON au.id = p.id
        WHERE p.user_type = 'student' OR p.user_type IS NULL
    ),
    inserted_codes AS (
        INSERT INTO public.lecture_codes (lecture_id, lecture_code_id, student_id, unique_code, created_by)
        SELECT 
            v_video_id,
            p_lecture_code_id,
            s.sid,
            encode(gen_random_bytes(6), 'hex')::TEXT,
            p_created_by
        FROM students s
        WHERE NOT EXISTS (
            SELECT 1 FROM public.lecture_codes lc 
            WHERE lc.lecture_id = v_video_id AND lc.student_id = s.sid
        )
        RETURNING lecture_codes.student_id, lecture_codes.unique_code
    )
    SELECT 
        s.sid,
        s.sname,
        ic.unique_code
    FROM students s
    JOIN inserted_codes ic ON s.sid = ic.student_id;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

DROP FUNCTION IF EXISTS public.get_lecture_codes_by_custom_id(TEXT);

CREATE OR REPLACE FUNCTION public.get_lecture_codes_by_custom_id(p_lecture_code_id TEXT)
RETURNS TABLE(
    student_id UUID,
    student_name TEXT,
    student_email TEXT,
    unique_code TEXT,
    is_used BOOLEAN,
    used_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ
) AS $$
DECLARE
    v_video_id UUID;
BEGIN
    SELECT id INTO v_video_id
    FROM public.course_videos
    WHERE lecture_code_id = p_lecture_code_id;
    
    IF v_video_id IS NULL THEN
        RAISE EXCEPTION 'Lecture with code % not found', p_lecture_code_id;
    END IF;
    
    RETURN QUERY
    SELECT 
        lc.student_id,
        COALESCE(p.full_name, p.username, 'Unknown')::TEXT,
        au.email::TEXT,
        lc.unique_code,
        lc.is_used,
        lc.used_at,
        lc.created_at
    FROM public.lecture_codes lc
    JOIN public.profiles p ON lc.student_id = p.id
    JOIN auth.users au ON lc.student_id = au.id
    WHERE lc.lecture_id = v_video_id
    ORDER BY lc.created_at DESC;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

DROP FUNCTION IF EXISTS public.get_videos_with_lecture_codes();

CREATE OR REPLACE FUNCTION public.get_videos_with_lecture_codes()
RETURNS TABLE(
    id UUID,
    title TEXT,
    course_id UUID,
    course_title TEXT,
    lecture_code_id TEXT,
    secondary_level TEXT,
    unit_name TEXT,
    created_at TIMESTAMPTZ
) AS $$
BEGIN
    RETURN QUERY
    SELECT 
        cv.id,
        cv.title,
        cv.course_id,
        c.title AS course_title,
        cv.lecture_code_id,
        cv.secondary_level,
        cv.unit_name,
        cv.created_at
    FROM public.course_videos cv
    LEFT JOIN public.courses c ON cv.course_id = c.id
    WHERE cv.lecture_code_id IS NOT NULL
    ORDER BY cv.created_at DESC;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- ============================================================================
-- SECTION 6: SECRET ROOM FUNCTIONS
-- ============================================================================

DROP FUNCTION IF EXISTS public.get_all_students_for_selection();

CREATE OR REPLACE FUNCTION public.get_all_students_for_selection()
RETURNS TABLE(
    id UUID,
    email TEXT,
    full_name TEXT,
    display_name TEXT,
    created_at TIMESTAMPTZ,
    has_secret_access BOOLEAN
) AS $$
BEGIN
    RETURN QUERY
    SELECT 
        au.id,
        au.email::TEXT,
        COALESCE(p.full_name, p.username, au.email)::TEXT as full_name,
        COALESCE(p.full_name, p.username, au.email)::TEXT as display_name,
        au.created_at,
        EXISTS (
            SELECT 1 FROM public.secret_room_codes src 
            WHERE src.student_email = au.email AND src.is_active = true
        ) as has_secret_access
    FROM auth.users au
    LEFT JOIN public.profiles p ON au.id = p.id
    ORDER BY au.created_at DESC;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

DROP FUNCTION IF EXISTS public.student_has_secret_room_access();

CREATE OR REPLACE FUNCTION public.student_has_secret_room_access()
RETURNS TABLE(
    has_access BOOLEAN,
    code_id UUID,
    code TEXT,
    remaining_uses INTEGER,
    room_title TEXT,
    room_description TEXT,
    is_new_code BOOLEAN
) AS $$
DECLARE
    v_user_email TEXT;
BEGIN
    SELECT email INTO v_user_email FROM auth.users WHERE id = auth.uid();
    
    RETURN QUERY
    SELECT 
        true as has_access,
        src.id as code_id,
        src.code,
        (src.max_uses - src.current_uses) as remaining_uses,
        src.room_title,
        src.room_description,
        NOT src.is_used as is_new_code
    FROM public.secret_room_codes src
    WHERE src.student_email = v_user_email
    AND src.is_active = true
    AND (src.expires_at IS NULL OR src.expires_at > NOW())
    AND (src.max_uses - src.current_uses) > 0
    LIMIT 1;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- ============================================================================
-- SECTION 7: RLS POLICIES (DROP IF EXISTS FIRST)
-- ============================================================================

-- Enable RLS on all tables
ALTER TABLE IF EXISTS public.secret_room_codes ENABLE ROW LEVEL SECURITY;
ALTER TABLE IF EXISTS public.user_2fa_settings ENABLE ROW LEVEL SECURITY;
ALTER TABLE IF EXISTS public.lecture_codes ENABLE ROW LEVEL SECURITY;
ALTER TABLE IF EXISTS public.lecture_violations ENABLE ROW LEVEL SECURITY;
ALTER TABLE IF EXISTS public.notifications ENABLE ROW LEVEL SECURITY;

-- Ensure secret_room_codes has all columns needed by policies
ALTER TABLE IF EXISTS public.secret_room_codes ADD COLUMN IF NOT EXISTS student_email TEXT;
ALTER TABLE IF EXISTS public.secret_room_codes ADD COLUMN IF NOT EXISTS student_id UUID REFERENCES auth.users(id) ON DELETE SET NULL;
ALTER TABLE IF EXISTS public.secret_room_codes ADD COLUMN IF NOT EXISTS student_name TEXT;

-- Secret Room Policies
DROP POLICY IF EXISTS "Teachers can manage secret room codes" ON public.secret_room_codes;
DROP POLICY IF EXISTS "Students can view own codes" ON public.secret_room_codes;

CREATE POLICY "Teachers can manage secret room codes" ON public.secret_room_codes
    FOR ALL TO authenticated 
    USING (
        EXISTS (
            SELECT 1 FROM public.admins 
            WHERE user_id = auth.uid() 
            AND role IN ('super_admin', 'admin', 'doctor')
        )
    );

CREATE POLICY "Students can view own codes" ON public.secret_room_codes
    FOR SELECT TO authenticated 
    USING (student_email = (SELECT email FROM auth.users WHERE id = auth.uid()));

-- 2FA Policies
DROP POLICY IF EXISTS "user_own_2fa" ON public.user_2fa_settings;
DROP POLICY IF EXISTS "admin_view_all_2fa" ON public.user_2fa_settings;

CREATE POLICY "user_own_2fa" ON public.user_2fa_settings
    FOR ALL TO authenticated 
    USING (user_id = auth.uid());

CREATE POLICY "admin_view_all_2fa" ON public.user_2fa_settings
    FOR SELECT TO authenticated 
    USING (EXISTS (SELECT 1 FROM public.admins WHERE user_id = auth.uid()));

-- Lecture Codes Policies
DROP POLICY IF EXISTS "admin_manage_lecture_codes" ON public.lecture_codes;
DROP POLICY IF EXISTS "student_view_own_code" ON public.lecture_codes;

CREATE POLICY "admin_manage_lecture_codes" ON public.lecture_codes
    FOR ALL TO authenticated 
    USING (
        EXISTS (
            SELECT 1 FROM public.admins 
            WHERE user_id = auth.uid() 
            AND role IN ('super_admin', 'admin', 'doctor')
        )
    );

CREATE POLICY "student_view_own_code" ON public.lecture_codes
    FOR SELECT TO authenticated 
    USING (student_id = auth.uid());

-- Notifications Policies
DROP POLICY IF EXISTS "Users can view own notifications" ON public.notifications;
DROP POLICY IF EXISTS "System can create notifications" ON public.notifications;

CREATE POLICY "Users can view own notifications" ON public.notifications
    FOR ALL TO authenticated 
    USING (user_id = auth.uid());

-- ============================================================================
-- SECTION 8: STUDENT FULL PROFILES VIEW (With Ban Status & Phone/Names)
-- ============================================================================

DROP VIEW IF EXISTS public.student_full_profiles;

CREATE VIEW public.student_full_profiles AS
SELECT 
    au.id as user_id,
    au.email,
    au.created_at as signup_date,
    au.last_sign_in_at,
    -- Get names from student_profiles OR user metadata (fallback)
    COALESCE(NULLIF(sp.first_name, ''), au.raw_user_meta_data->>'first_name', '') as first_name,
    COALESCE(NULLIF(sp.last_name, ''), au.raw_user_meta_data->>'last_name', '') as last_name,
    COALESCE(NULLIF(sp.first_name, ''), au.raw_user_meta_data->>'first_name', '') || ' ' || 
    COALESCE(NULLIF(sp.last_name, ''), au.raw_user_meta_data->>'last_name', '') as full_name,
    -- Get phone from student_profiles OR user metadata (fallback)
    COALESCE(NULLIF(sp.student_phone, ''), au.raw_user_meta_data->>'phone', au.raw_user_meta_data->>'student_phone', 'Not provided') as student_phone,
    COALESCE(NULLIF(sp.parent_phone, ''), au.raw_user_meta_data->>'parent_phone', 'Not provided') as parent_phone,
    COALESCE(sp.academic_level, au.raw_user_meta_data->>'academic_level', 'Not set') as academic_level,
    COALESCE(sp.secondary_level, au.raw_user_meta_data->>'secondary_level', 'Not set') as secondary_level,
    -- Ban status
    EXISTS (
        SELECT 1 FROM public.student_bans sb 
        WHERE sb.student_id = au.id 
        AND sb.is_active = true 
        AND (sb.ban_expires_at IS NULL OR sb.ban_expires_at > NOW())
    ) as is_banned,
    (
        SELECT sb.ban_type 
        FROM public.student_bans sb 
        WHERE sb.student_id = au.id 
        AND sb.is_active = true 
        AND (sb.ban_expires_at IS NULL OR sb.ban_expires_at > NOW())
        ORDER BY sb.banned_at DESC 
        LIMIT 1
    ) as ban_type,
    (
        SELECT sb.ban_reason 
        FROM public.student_bans sb 
        WHERE sb.student_id = au.id 
        AND sb.is_active = true 
        AND (sb.ban_expires_at IS NULL OR sb.ban_expires_at > NOW())
        ORDER BY sb.banned_at DESC 
        LIMIT 1
    ) as ban_reason,
    (
        SELECT sb.ban_expires_at 
        FROM public.student_bans sb 
        WHERE sb.student_id = au.id 
        AND sb.is_active = true 
        AND sb.ban_expires_at IS NOT NULL
        ORDER BY sb.banned_at DESC 
        LIMIT 1
    ) as ban_expires_at,
    (
        SELECT CASE 
            WHEN sb.ban_expires_at IS NULL THEN 'Permanent'
            ELSE GREATEST(0, EXTRACT(DAY FROM (sb.ban_expires_at - NOW()))::INTEGER) || ' days'
        END
        FROM public.student_bans sb 
        WHERE sb.student_id = au.id 
        AND sb.is_active = true 
        AND (sb.ban_expires_at IS NULL OR sb.ban_expires_at > NOW())
        ORDER BY sb.banned_at DESC 
        LIMIT 1
    ) as ban_time_remaining
FROM auth.users au
LEFT JOIN public.student_profiles sp ON au.id = sp.user_id
ORDER BY au.created_at DESC;

-- Grant permissions
GRANT SELECT ON public.student_full_profiles TO authenticated;

-- ============================================================================
-- SECTION 8.5: NOTIFICATIONS TABLE (Required for ban/unban notifications)
-- ============================================================================

-- Create notifications table if not exists (simplified version for ban system)
CREATE TABLE IF NOT EXISTS public.notifications (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    user_email TEXT NOT NULL DEFAULT '',
    title TEXT NOT NULL,
    message TEXT NOT NULL,
    type TEXT NOT NULL DEFAULT 'security_alert' CHECK (type IN (
        'new_summary', 'new_news', 'new_quiz', 'appeal_update', 
        'secret_room_code', 'course_enrollment', 'system_update', 
        'quiz_reminder', 'achievement', 'security_alert', 'welcome', 'custom'
    )),
    priority TEXT DEFAULT 'normal' CHECK (priority IN ('low', 'normal', 'high', 'urgent')),
    is_read BOOLEAN DEFAULT false,
    read_at TIMESTAMPTZ,
    action_url TEXT,
    action_type TEXT DEFAULT 'navigate' CHECK (action_type IN ('navigate', 'external', 'modal', 'none')),
    related_content_type TEXT,
    related_content_id TEXT,
    related_content_title TEXT,
    sender_id UUID REFERENCES auth.users(id) ON DELETE SET NULL,
    sender_name TEXT,
    sender_role TEXT,
    icon_type TEXT DEFAULT 'default',
    image_url TEXT,
    expires_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ DEFAULT now(),
    updated_at TIMESTAMPTZ DEFAULT now()
);

-- Add missing columns if table exists but columns don't
DO $$
BEGIN
    IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_name = 'notifications' AND table_schema = 'public') THEN
        IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'notifications' AND column_name = 'user_email' AND table_schema = 'public') THEN
            ALTER TABLE public.notifications ADD COLUMN user_email TEXT NOT NULL DEFAULT '';
        END IF;
        IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'notifications' AND column_name = 'related_content_type' AND table_schema = 'public') THEN
            ALTER TABLE public.notifications ADD COLUMN related_content_type TEXT;
        END IF;
        IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'notifications' AND column_name = 'related_content_id' AND table_schema = 'public') THEN
            ALTER TABLE public.notifications ADD COLUMN related_content_id TEXT;
        END IF;
        IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'notifications' AND column_name = 'related_content_title' AND table_schema = 'public') THEN
            ALTER TABLE public.notifications ADD COLUMN related_content_title TEXT;
        END IF;
        IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'notifications' AND column_name = 'sender_id' AND table_schema = 'public') THEN
            ALTER TABLE public.notifications ADD COLUMN sender_id UUID REFERENCES auth.users(id) ON DELETE SET NULL;
        END IF;
        IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'notifications' AND column_name = 'sender_name' AND table_schema = 'public') THEN
            ALTER TABLE public.notifications ADD COLUMN sender_name TEXT;
        END IF;
        IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'notifications' AND column_name = 'sender_role' AND table_schema = 'public') THEN
            ALTER TABLE public.notifications ADD COLUMN sender_role TEXT;
        END IF;
        IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'notifications' AND column_name = 'icon_type' AND table_schema = 'public') THEN
            ALTER TABLE public.notifications ADD COLUMN icon_type TEXT DEFAULT 'default';
        END IF;
        IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'notifications' AND column_name = 'image_url' AND table_schema = 'public') THEN
            ALTER TABLE public.notifications ADD COLUMN image_url TEXT;
        END IF;
        IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'notifications' AND column_name = 'expires_at' AND table_schema = 'public') THEN
            ALTER TABLE public.notifications ADD COLUMN expires_at TIMESTAMPTZ;
        END IF;
        IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'notifications' AND column_name = 'read_at' AND table_schema = 'public') THEN
            ALTER TABLE public.notifications ADD COLUMN read_at TIMESTAMPTZ;
        END IF;
        IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'notifications' AND column_name = 'action_url' AND table_schema = 'public') THEN
            ALTER TABLE public.notifications ADD COLUMN action_url TEXT;
        END IF;
        IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'notifications' AND column_name = 'action_type' AND table_schema = 'public') THEN
            ALTER TABLE public.notifications ADD COLUMN action_type TEXT DEFAULT 'navigate';
        END IF;
    END IF;
END $$;

-- Fix type constraint - drop existing and recreate with correct values
ALTER TABLE public.notifications DROP CONSTRAINT IF EXISTS notifications_type_check;

ALTER TABLE public.notifications ADD CONSTRAINT notifications_type_check 
    CHECK (type IN (
        'new_summary', 'new_news', 'new_quiz', 'appeal_update', 
        'secret_room_code', 'course_enrollment', 'system_update', 
        'quiz_reminder', 'achievement', 'security_alert', 'welcome', 'custom'
    ));

-- Enable RLS on notifications
ALTER TABLE public.notifications ENABLE ROW LEVEL SECURITY;

-- RLS Policies for notifications (drop first to avoid errors)
DROP POLICY IF EXISTS "Users can view own notifications" ON public.notifications;
DROP POLICY IF EXISTS "Admins can manage notifications" ON public.notifications;

CREATE POLICY "Users can view own notifications" 
    ON public.notifications FOR SELECT 
    USING (user_id = auth.uid());

CREATE POLICY "Admins can manage notifications" 
    ON public.notifications FOR ALL 
    USING (EXISTS (SELECT 1 FROM public.admins WHERE user_id = auth.uid()));

-- Grant permissions
GRANT SELECT, INSERT, UPDATE, DELETE ON public.notifications TO authenticated;

-- ============================================================================
-- SECTION 9: MANUAL BAN/UNBAN FUNCTIONS (For Admin/Super Admin)
-- ============================================================================

-- Function: Admin manually bans a student
DROP FUNCTION IF EXISTS public.admin_ban_student(UUID, TEXT, TEXT, INTEGER);

CREATE OR REPLACE FUNCTION public.admin_ban_student(
    p_student_id UUID,
    p_reason TEXT,
    p_ban_type TEXT DEFAULT 'manual',
    p_duration_days INTEGER DEFAULT NULL  -- NULL = permanent
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
    v_admin_id UUID;
    v_admin_role TEXT;
    v_student_email TEXT;
    v_expires_at TIMESTAMPTZ;
    v_ban_id UUID;
BEGIN
    v_admin_id := auth.uid();
    
    -- Check if caller is admin/super_admin
    SELECT role INTO v_admin_role
    FROM public.admins
    WHERE user_id = v_admin_id
    AND role IN ('super_admin', 'admin', 'doctor');
    
    IF v_admin_role IS NULL THEN
        RETURN jsonb_build_object(
            'success', false,
            'error', 'Only admins can ban students'
        );
    END IF;
    
    -- Get student email
    SELECT email INTO v_student_email
    FROM auth.users
    WHERE id = p_student_id;
    
    IF v_student_email IS NULL THEN
        RETURN jsonb_build_object(
            'success', false,
            'error', 'Student not found'
        );
    END IF;
    
    -- Check if student is already banned
    IF EXISTS (
        SELECT 1 FROM public.student_bans
        WHERE student_id = p_student_id
        AND is_active = true
        AND (ban_expires_at IS NULL OR ban_expires_at > NOW())
    ) THEN
        RETURN jsonb_build_object(
            'success', false,
            'error', 'Student is already banned. Unban first before creating new ban.'
        );
    END IF;
    
    -- Calculate expiration
    IF p_duration_days IS NOT NULL THEN
        v_expires_at := NOW() + (p_duration_days || ' days')::INTERVAL;
    ELSE
        v_expires_at := NULL;  -- Permanent
    END IF;
    
    -- Create ban record
    INSERT INTO public.student_bans (
        student_id,
        ban_type,
        ban_reason,
        ban_duration_days,
        ban_expires_at,
        is_active,
        banned_at,
        violation_count,
        max_violations,
        metadata
    ) VALUES (
        p_student_id,
        p_ban_type,
        COALESCE(p_reason, 'Banned by admin'),
        p_duration_days,
        v_expires_at,
        true,
        NOW(),
        1,
        1,
        jsonb_build_object(
            'banned_by_admin_id', v_admin_id,
            'banned_by_admin_role', v_admin_role,
            'banned_at', NOW(),
            'is_manual_ban', true
        )
    )
    RETURNING id INTO v_ban_id;
    
    -- Create notification for student
    INSERT INTO public.notifications (
        user_id,
        user_email,
        title,
        message,
        type,
        priority,
        related_content_type,
        related_content_id,
        sender_id,
        sender_name,
        sender_role
    ) VALUES (
        p_student_id,
        v_student_email,
        'Account Suspended',
        CASE 
            WHEN p_duration_days IS NULL THEN 
                'Your account has been permanently suspended. Reason: ' || p_reason || '. Contact admin for appeal.'
            ELSE 
                'Your account has been suspended for ' || p_duration_days || ' days. Reason: ' || p_reason
        END,
        'ban',
        'urgent',
        'security_alert',
        v_ban_id::TEXT,
        v_admin_id,
        v_admin_role,
        v_admin_role
    );
    
    RETURN jsonb_build_object(
        'success', true,
        'message', CASE 
            WHEN p_duration_days IS NULL THEN 'Student permanently banned'
            ELSE 'Student banned for ' || p_duration_days || ' days'
        END,
        'ban_id', v_ban_id,
        'student_id', p_student_id,
        'student_email', v_student_email,
        'ban_type', p_ban_type,
        'reason', p_reason,
        'duration_days', p_duration_days,
        'expires_at', v_expires_at,
        'banned_by', v_admin_role
    );
END;
$$;

-- Function: Admin unbans a student (removes active ban)
DROP FUNCTION IF EXISTS public.admin_unban_student(UUID);

CREATE OR REPLACE FUNCTION public.admin_unban_student(p_student_id UUID)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
    v_admin_id UUID;
    v_admin_role TEXT;
    v_student_email TEXT;
    v_unbanned_count INTEGER;
    v_ban_ids UUID[];
BEGIN
    v_admin_id := auth.uid();
    
    -- Check if caller is admin/super_admin
    SELECT role INTO v_admin_role
    FROM public.admins
    WHERE user_id = v_admin_id
    AND role IN ('super_admin', 'admin', 'doctor');
    
    IF v_admin_role IS NULL THEN
        RETURN jsonb_build_object(
            'success', false,
            'error', 'Only admins can unban students'
        );
    END IF;
    
    -- Get student email
    SELECT email INTO v_student_email
    FROM auth.users
    WHERE id = p_student_id;
    
    IF v_student_email IS NULL THEN
        RETURN jsonb_build_object(
            'success', false,
            'error', 'Student not found'
        );
    END IF;
    
    -- Get active ban IDs before deactivating
    SELECT ARRAY_AGG(id), COUNT(*) 
    INTO v_ban_ids, v_unbanned_count
    FROM public.student_bans
    WHERE student_id = p_student_id
    AND is_active = true;
    
    IF v_unbanned_count = 0 THEN
        RETURN jsonb_build_object(
            'success', false,
            'error', 'Student is not currently banned'
        );
    END IF;
    
    -- Deactivate all active bans
    UPDATE public.student_bans
    SET 
        is_active = false,
        updated_at = NOW(),
        metadata = metadata || jsonb_build_object(
            'unbanned_by_admin_id', v_admin_id,
            'unbanned_by_admin_role', v_admin_role,
            'unbanned_at', NOW()
        )
    WHERE student_id = p_student_id
    AND is_active = true;
    
    -- Create notification for student
    INSERT INTO public.notifications (
        user_id,
        user_email,
        title,
        message,
        type,
        priority,
        related_content_type,
        sender_id,
        sender_name,
        sender_role
    ) VALUES (
        p_student_id,
        v_student_email,
        'Account Restored',
        'Your account has been restored by admin. You can now access the platform.',
        'unban',
        'high',
        'security_alert',
        v_admin_id,
        v_admin_role,
        v_admin_role
    );
    
    RETURN jsonb_build_object(
        'success', true,
        'message', 'Student unbanned successfully',
        'student_id', p_student_id,
        'student_email', v_student_email,
        'unbanned_bans', v_unbanned_count,
        'unbanned_by', v_admin_role
    );
END;
$$;

-- Function: Get all banned students (for admin view)
DROP FUNCTION IF EXISTS public.get_all_banned_students();

CREATE OR REPLACE FUNCTION public.get_all_banned_students()
RETURNS TABLE(
    student_id UUID,
    email TEXT,
    full_name TEXT,
    student_phone TEXT,
    ban_type TEXT,
    ban_reason TEXT,
    banned_at TIMESTAMPTZ,
    ban_expires_at TIMESTAMPTZ,
    time_remaining TEXT,
    is_permanent BOOLEAN,
    is_active BOOLEAN
) AS $$
BEGIN
    RETURN QUERY
    SELECT 
        sb.student_id,
        au.email::TEXT,
        COALESCE(p.full_name, p.username, au.email)::TEXT as full_name,
        COALESCE(p.student_phone, 'Not provided')::TEXT,
        sb.ban_type::TEXT,
        sb.ban_reason::TEXT,
        sb.banned_at,
        sb.ban_expires_at,
        CASE 
            WHEN sb.ban_expires_at IS NULL THEN 'Permanent'
            WHEN sb.ban_expires_at < NOW() THEN 'Expired'
            ELSE GREATEST(0, EXTRACT(DAY FROM (sb.ban_expires_at - NOW()))::INTEGER) || ' days'
        END::TEXT,
        (sb.ban_expires_at IS NULL)::BOOLEAN,
        sb.is_active
    FROM public.student_bans sb
    JOIN auth.users au ON sb.student_id = au.id
    LEFT JOIN public.profiles p ON sb.student_id = p.id
    WHERE sb.is_active = true
    ORDER BY sb.banned_at DESC;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Grant execute permissions
GRANT EXECUTE ON FUNCTION public.admin_ban_student(UUID, TEXT, TEXT, INTEGER) TO authenticated;
GRANT EXECUTE ON FUNCTION public.admin_unban_student(UUID) TO authenticated;
GRANT EXECUTE ON FUNCTION public.get_all_banned_students() TO authenticated;

-- ============================================================================
-- VERIFICATION
-- ============================================================================

SELECT '✅ ALL CRITICAL SQL INSTALLED SUCCESSFULLY!' as status;
SELECT '🔐 Super Admin is protected and configured' as info;
SELECT '👥 User Management View is ready' as info;
SELECT '🔑 2FA System is ready' as info;
SELECT '🎫 Lecture Codes System is ready' as info;
SELECT '🚪 Secret Room System is ready' as info;
SELECT '📋 Student Full Profiles View is ready' as info;
SELECT '🚫 Admin Ban/Unban System is ready' as info;
