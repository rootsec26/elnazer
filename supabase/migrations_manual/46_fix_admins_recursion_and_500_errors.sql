-- ============================================
-- MIGRATION 46: Fix admins recursion + 500 errors
-- Root cause: infinite recursion in admins RLS policies
-- ============================================

-- ============================================
-- STEP 1: Drop ALL policies on admins table
-- Multiple migrations created conflicting policies
-- ============================================

DO $$ DECLARE
    pol RECORD;
BEGIN
    FOR pol IN
        SELECT policyname FROM pg_policies WHERE tablename = 'admins' AND schemaname = 'public'
    LOOP
        EXECUTE format('DROP POLICY IF EXISTS %I ON public.admins', pol.policyname);
    END LOOP;
END $$;

-- ============================================
-- STEP 1.5: Ensure is_admin/is_super_admin functions are correct
-- These are SECURITY DEFINER and break RLS recursion
-- ============================================

CREATE OR REPLACE FUNCTION public.is_super_admin(user_uuid UUID)
RETURNS BOOLEAN
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
    RETURN EXISTS (
        SELECT 1 FROM public.admins
        WHERE user_id = user_uuid
        AND role = 'super_admin'
    );
END;
$$;

CREATE OR REPLACE FUNCTION public.is_admin(user_uuid UUID)
RETURNS BOOLEAN
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
    RETURN EXISTS (
        SELECT 1 FROM public.admins
        WHERE user_id = user_uuid
        AND role IN ('super_admin', 'admin', 'doctor')
    );
END;
$$;

-- ============================================
-- STEP 2: Recreate clean admins policies
-- Use SECURITY DEFINER functions only (no inline subqueries)
-- ============================================

-- Everyone authenticated can read (needed for RLS to not recurse)
CREATE POLICY "admins_select" ON public.admins
    FOR SELECT TO authenticated
    USING (true);

-- Only super admins can insert
CREATE POLICY "admins_insert" ON public.admins
    FOR INSERT TO authenticated
    WITH CHECK (public.is_super_admin(auth.uid()));

-- Only super admins can update
CREATE POLICY "admins_update" ON public.admins
    FOR UPDATE TO authenticated
    USING (public.is_super_admin(auth.uid()))
    WITH CHECK (public.is_super_admin(auth.uid()));

-- Only super admins can delete
CREATE POLICY "admins_delete" ON public.admins
    FOR DELETE TO authenticated
    USING (public.is_super_admin(auth.uid()));

-- ============================================
-- STEP 3: Drop conflicting duplicate policies
-- from migrations 39, 43, 44 on other tables
-- that may have been added on top of originals
-- ============================================

-- secret_tips: drop admin-only select added by migration 43
DROP POLICY IF EXISTS "secret_tips_admin_only_select" ON public.secret_tips;

-- ============================================
-- STEP 4: Recreate get_user_initial_data with
-- correct parameter name (p_user_id) matching frontend call
-- ============================================

DROP FUNCTION IF EXISTS public.get_user_initial_data(UUID);

CREATE OR REPLACE FUNCTION public.get_user_initial_data(p_user_id UUID)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, auth
AS $$
DECLARE
    v_profile JSONB;
    v_role TEXT;
    v_ban JSONB;
BEGIN
    -- Get profile
    SELECT jsonb_build_object(
        'id', p.id,
        'display_name', COALESCE(p.display_name, au.raw_user_meta_data->>'full_name', au.raw_user_meta_data->>'name'),
        'avatar_url', p.avatar_url,
        'academic_level', p.academic_level,
        'email', au.email
    ) INTO v_profile
    FROM auth.users au
    LEFT JOIN public.profiles p ON p.id = au.id
    WHERE au.id = p_user_id;

    -- Get role (priority: admins > user_roles > profiles)
    IF EXISTS (SELECT 1 FROM public.admins WHERE user_id = p_user_id AND role = 'super_admin') THEN
        v_role := 'super_admin';
    ELSIF EXISTS (SELECT 1 FROM public.admins WHERE user_id = p_user_id AND role = 'admin') THEN
        v_role := 'admin';
    ELSIF EXISTS (SELECT 1 FROM public.admins WHERE user_id = p_user_id AND role = 'doctor') THEN
        v_role := 'doctor';
    ELSE
        SELECT role INTO v_role FROM public.user_roles WHERE user_id = p_user_id;
        IF v_role IS NULL THEN
            SELECT role INTO v_role FROM public.profiles WHERE id = p_user_id;
        END IF;
    END IF;

    -- Get ban status (safe query - handles missing columns)
    BEGIN
        SELECT jsonb_build_object(
            'is_banned', true,
            'ban_type', ban_type,
            'ban_reason', ban_reason,
            'ban_expires_at', ban_expires_at,
            'days_remaining', GREATEST(0, EXTRACT(DAY FROM (ban_expires_at - NOW()))::INTEGER),
            'requires_admin', COALESCE(requires_admin, false)
        ) INTO v_ban
        FROM public.student_bans
        WHERE user_id = p_user_id
          AND is_active = true
          AND (ban_expires_at IS NULL OR ban_expires_at > NOW())
        LIMIT 1;
    EXCEPTION WHEN OTHERS THEN
        v_ban := NULL;
    END;

    RETURN jsonb_build_object(
        'profile', v_profile,
        'role', v_role,
        'ban_status', COALESCE(v_ban, jsonb_build_object(
            'is_banned', false,
            'ban_type', null,
            'ban_reason', null,
            'ban_expires_at', null,
            'days_remaining', null,
            'requires_admin', false
        ))
    );
END;
$$;

GRANT EXECUTE ON FUNCTION public.get_user_initial_data(UUID) TO authenticated;

-- ============================================
-- LOG
-- ============================================
DO $$ BEGIN
    INSERT INTO public.system_logs (level, message, metadata, created_at)
    VALUES (
        'warning',
        'Migration 46 applied - fixed admins recursion + get_user_initial_data signature',
        jsonb_build_object(
            'fix1', 'Dropped all conflicting policies on admins table',
            'fix2', 'Recreated clean admins policies using SECURITY DEFINER functions only',
            'fix3', 'Recreated get_user_initial_data with p_user_id parameter name',
            'fix4', 'Dropped secret_tips_admin_only_select policy from migration 43'
        ),
        NOW()
    );
EXCEPTION WHEN OTHERS THEN NULL;
END $$;
