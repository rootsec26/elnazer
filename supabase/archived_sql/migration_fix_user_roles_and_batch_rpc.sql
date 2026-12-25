-- ============================================================
-- MIGRATION: Fix user_roles 500 error + Create batched initial data RPC
-- Run this in Supabase SQL Editor
-- ============================================================

-- ============================================================
-- 1. FIX: Ensure user_roles table exists with proper structure
-- ============================================================

-- Create table if it doesn't exist (idempotent)
CREATE TABLE IF NOT EXISTS public.user_roles (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE NOT NULL,
  role TEXT NOT NULL DEFAULT 'user',
  created_at TIMESTAMPTZ DEFAULT NOW(),
  UNIQUE(user_id)
);

-- Ensure RLS is enabled
ALTER TABLE public.user_roles ENABLE ROW LEVEL SECURITY;

-- Drop ALL existing policies to start fresh (idempotent)
-- Old naming convention
DROP POLICY IF EXISTS "Enable read access for authenticated users" ON public.user_roles;
DROP POLICY IF EXISTS "Enable insert access for user_roles" ON public.user_roles;
DROP POLICY IF EXISTS "Enable update access for user_roles" ON public.user_roles;
DROP POLICY IF EXISTS "Enable delete access for user_roles" ON public.user_roles;
-- New naming convention (from partial previous runs)
DROP POLICY IF EXISTS "Users can read own role" ON public.user_roles;
DROP POLICY IF EXISTS "Admins can read all roles" ON public.user_roles;
DROP POLICY IF EXISTS "Authenticated users can insert roles" ON public.user_roles;
DROP POLICY IF EXISTS "Authenticated users can update roles" ON public.user_roles;
DROP POLICY IF EXISTS "Authenticated users can delete roles" ON public.user_roles;

-- SELECT: Users can read their own role (needed for admin check in AuthContext)
CREATE POLICY "Users can read own role"
    ON public.user_roles FOR SELECT
    TO authenticated
    USING (user_id = auth.uid());

-- SELECT: Admins can read all roles (needed for admin management)
CREATE POLICY "Admins can read all roles"
    ON public.user_roles FOR SELECT
    TO authenticated
    USING (
        EXISTS (
            SELECT 1 FROM public.admins
            WHERE user_id = auth.uid()
            AND role IN ('super_admin', 'admin')
        )
    );

-- INSERT: Authenticated users can insert (for role assignment)
CREATE POLICY "Authenticated users can insert roles"
    ON public.user_roles FOR INSERT
    TO authenticated
    WITH CHECK (true);

-- UPDATE: Authenticated users can update (for role changes)
CREATE POLICY "Authenticated users can update roles"
    ON public.user_roles FOR UPDATE
    TO authenticated
    USING (true)
    WITH CHECK (true);

-- DELETE: Authenticated users can delete (for role removal)
CREATE POLICY "Authenticated users can delete roles"
    ON public.user_roles FOR DELETE
    TO authenticated
    USING (true);

-- Create indexes for performance
CREATE INDEX IF NOT EXISTS idx_user_roles_user_id ON public.user_roles(user_id);
CREATE INDEX IF NOT EXISTS idx_user_roles_role ON public.user_roles(role);


-- ============================================================
-- 2. CREATE: Batched RPC for initial user data
--    Returns profile, role, and ban status in ONE trip
-- ============================================================

DROP FUNCTION IF EXISTS public.get_user_initial_data(UUID);

CREATE OR REPLACE FUNCTION public.get_user_initial_data(p_user_id UUID)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
    result JSONB;
    profile_data JSONB;
    role_data TEXT;
    ban_data JSONB;
BEGIN
    -- 1. Fetch profile data (fast, indexed)
    SELECT jsonb_build_object(
        'id', p.id,
        'display_name', COALESCE(p.display_name, p.full_name, au.email),
        'avatar_url', p.avatar_url,
        'academic_level', p.academic_level,
        'email', au.email
    )
    INTO profile_data
    FROM public.profiles p
    JOIN auth.users au ON p.id = au.id
    WHERE p.id = p_user_id;

    -- If no profile found, build minimal from auth.users
    IF profile_data IS NULL THEN
        SELECT jsonb_build_object(
            'id', au.id,
            'display_name', COALESCE(au.raw_user_meta_data->>'display_name', au.email),
            'avatar_url', au.raw_user_meta_data->>'avatar_url',
            'academic_level', au.raw_user_meta_data->>'academic_level',
            'email', au.email
        )
        INTO profile_data
        FROM auth.users au
        WHERE au.id = p_user_id;
    END IF;

    -- 2. Fetch role (priority: admins > user_roles > profiles)
    -- Check admins table FIRST (highest priority - super_admin lives here)
    SELECT role INTO role_data
    FROM public.admins
    WHERE user_id = p_user_id
    LIMIT 1;

    -- Fallback to user_roles table
    IF role_data IS NULL THEN
        SELECT role INTO role_data
        FROM public.user_roles
        WHERE user_id = p_user_id
        LIMIT 1;
    END IF;

    -- Fallback to profiles.role
    IF role_data IS NULL THEN
        SELECT role INTO role_data
        FROM public.profiles
        WHERE id = p_user_id
        AND role IS NOT NULL
        LIMIT 1;
    END IF;

    -- 3. Check ban status
    IF EXISTS (
        SELECT 1 FROM public.student_bans
        WHERE student_id = p_user_id
        AND is_active = true
        AND (ban_expires_at IS NULL OR ban_expires_at > NOW())
    ) THEN
        SELECT jsonb_build_object(
            'is_banned', true,
            'ban_type', sb.ban_type,
            'ban_reason', sb.ban_reason,
            'ban_expires_at', sb.ban_expires_at,
            'days_remaining', CASE
                WHEN sb.ban_expires_at IS NOT NULL
                THEN EXTRACT(DAY FROM sb.ban_expires_at - NOW())::INTEGER
                ELSE NULL
            END,
            'requires_admin', (sb.ban_type = 'permanent' OR sb.ban_expires_at IS NULL)
        )
        INTO ban_data
        FROM public.student_bans sb
        WHERE sb.student_id = p_user_id
        AND sb.is_active = true
        AND (sb.ban_expires_at IS NULL OR sb.ban_expires_at > NOW())
        ORDER BY sb.banned_at DESC
        LIMIT 1;
    ELSE
        ban_data := jsonb_build_object(
            'is_banned', false,
            'ban_type', null,
            'ban_reason', null,
            'ban_expires_at', null,
            'days_remaining', null,
            'requires_admin', false
        );
    END IF;

    -- 4. Build final result
    result := jsonb_build_object(
        'profile', COALESCE(profile_data, '{}'::jsonb),
        'role', role_data,
        'ban_status', COALESCE(ban_data, jsonb_build_object(
            'is_banned', false,
            'ban_type', null,
            'ban_reason', null,
            'ban_expires_at', null,
            'days_remaining', null,
            'requires_admin', false
        ))
    );

    RETURN result;
END;
$$;

-- Grant access to authenticated users
GRANT EXECUTE ON FUNCTION public.get_user_initial_data(UUID) TO authenticated;


-- ============================================================
-- 3. VERIFICATION
-- ============================================================

-- Verify table exists
SELECT
    column_name,
    data_type,
    is_nullable,
    column_default
FROM information_schema.columns
WHERE table_name = 'user_roles'
AND table_schema = 'public'
ORDER BY ordinal_position;

-- Verify RLS policies
SELECT policyname, roles, cmd
FROM pg_policies
WHERE tablename = 'user_roles'
ORDER BY policyname;

-- Verify RPC function exists
SELECT
    p.proname AS function_name,
    pg_get_function_result(p.oid) AS return_type,
    pg_get_function_arguments(p.oid) AS arguments
FROM pg_proc p
WHERE p.proname = 'get_user_initial_data'
AND p.pronamespace = (SELECT oid FROM pg_namespace WHERE nspname = 'public');

SELECT 'Migration completed successfully!' AS status;
