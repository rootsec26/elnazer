-- Migration: Protected Super Admin & User Management
-- Created: May 8, 2026
-- Purpose: 
--   1. Make user 1c87ba98-0e81-4cea-b327-d5a6ab426f54 a protected super admin
--   2. Create user management system to view all emails and assign roles

-- ============================================================================
-- 1. ENSURE USER IS SUPER ADMIN (Protected ID)
-- ============================================================================

-- Insert or update the protected super admin
INSERT INTO public.admins (user_id, role, created_at, updated_at)
VALUES ('1c87ba98-0e81-4cea-b327-d5a6ab426f54'::UUID, 'super_admin', NOW(), NOW())
ON CONFLICT (user_id) 
DO UPDATE SET 
    role = 'super_admin',
    updated_at = NOW();

-- Update user metadata to reflect admin status
UPDATE auth.users
SET raw_user_meta_data = COALESCE(raw_user_meta_data, '{}'::jsonb) || 
    jsonb_build_object('is_admin', true, 'admin_role', 'super_admin', 'protected', true)
WHERE id = '1c87ba98-0e81-4cea-b327-d5a6ab426f54'::UUID;

-- ============================================================================
-- 2. VIEW: ALL REGISTERED USERS (Simple Email & Role Management)
-- ============================================================================

-- Drop existing view if exists
DROP VIEW IF EXISTS public.all_users_view;

-- Create view showing all registered users with their roles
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
-- 3. FUNCTION: Assign Role to User (Protected)
-- ============================================================================

-- Drop existing function
DROP FUNCTION IF EXISTS public.assign_user_role(UUID, TEXT);

-- Function to assign role with protection for super admin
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
            'error', 'This user is protected and cannot be modified'
        );
    END IF;

    -- Validate role
    IF p_role NOT IN ('super_admin', 'admin', 'doctor', 'viewer', 'student') THEN
        RETURN jsonb_build_object(
            'success', false,
            'error', 'Invalid role. Must be: super_admin, admin, doctor, viewer, or student'
        );
    END IF;

    -- Only super_admin can assign super_admin role
    IF p_role = 'super_admin' AND NOT EXISTS (
        SELECT 1 FROM public.admins 
        WHERE user_id = auth.uid() 
        AND role = 'super_admin'
    ) THEN
        RETURN jsonb_build_object(
            'success', false,
            'error', 'Only Super Admin can assign super_admin role'
        );
    END IF;

    -- Get user email
    SELECT email INTO v_email FROM auth.users WHERE id = p_user_id;
    
    IF v_email IS NULL THEN
        RETURN jsonb_build_object(
            'success', false,
            'error', 'User not found'
        );
    END IF;

    -- Get current role
    SELECT role INTO v_old_role FROM public.admins WHERE user_id = p_user_id;

    -- Handle role assignment
    IF p_role = 'student' THEN
        -- Remove from admins table (make regular student)
        DELETE FROM public.admins WHERE user_id = p_user_id;
        
        -- Update user metadata
        UPDATE auth.users
        SET raw_user_meta_data = raw_user_meta_data - 'is_admin' - 'admin_role'
        WHERE id = p_user_id;
        
        RETURN jsonb_build_object(
            'success', true,
            'message', 'User role removed - now a student',
            'user_id', p_user_id,
            'email', v_email,
            'old_role', COALESCE(v_old_role, 'student'),
            'new_role', 'student'
        );
    ELSE
        -- Insert or update admin record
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
    END IF;
END;
$$;

-- ============================================================================
-- 4. FUNCTION: Remove User Role (Protected)
-- ============================================================================

-- Drop existing function
DROP FUNCTION IF EXISTS public.remove_user_role(UUID);

-- Function to remove role with protection
CREATE OR REPLACE FUNCTION public.remove_user_role(
    p_user_id UUID
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
    v_email TEXT;
    v_role TEXT;
BEGIN
    -- Check if current user is super_admin
    IF NOT EXISTS (
        SELECT 1 FROM public.admins 
        WHERE user_id = auth.uid() 
        AND role = 'super_admin'
    ) THEN
        RETURN jsonb_build_object(
            'success', false,
            'error', 'Only Super Admin can remove roles'
        );
    END IF;

    -- Protect specific super admin
    IF p_user_id = '1c87ba98-0e81-4cea-b327-d5a6ab426f54'::UUID THEN
        RETURN jsonb_build_object(
            'success', false,
            'error', 'This Super Admin is protected and cannot be removed'
        );
    END IF;

    -- Get admin info
    SELECT u.email, a.role 
    INTO v_email, v_role
    FROM auth.users u
    JOIN public.admins a ON u.id = a.user_id
    WHERE u.id = p_user_id;

    IF v_email IS NULL THEN
        RETURN jsonb_build_object(
            'success', false,
            'error', 'Admin not found'
        );
    END IF;

    -- Prevent removing last super_admin
    IF v_role = 'super_admin' THEN
        IF (SELECT COUNT(*) FROM public.admins WHERE role = 'super_admin') <= 1 THEN
            RETURN jsonb_build_object(
                'success', false,
                'error', 'Cannot remove the last Super Admin'
            );
        END IF;
    END IF;

    -- Remove from admins
    DELETE FROM public.admins WHERE user_id = p_user_id;

    -- Update user metadata
    UPDATE auth.users
    SET raw_user_meta_data = raw_user_meta_data - 'is_admin' - 'admin_role'
    WHERE id = p_user_id;

    RETURN jsonb_build_object(
        'success', true,
        'message', 'Role removed - user is now a student',
        'user_id', p_user_id,
        'email', v_email,
        'removed_role', v_role
    );
END;
$$;

-- ============================================================================
-- 5. FUNCTION: Search Users by Email
-- ============================================================================

-- Drop existing function
DROP FUNCTION IF EXISTS public.search_users_by_email(TEXT);

-- Function to search users
CREATE OR REPLACE FUNCTION public.search_users_by_email(
    p_search_query TEXT
)
RETURNS TABLE (
    user_id UUID,
    email TEXT,
    user_role TEXT,
    is_admin BOOLEAN,
    first_name TEXT,
    last_name TEXT,
    registered_at TIMESTAMPTZ,
    last_sign_in_at TIMESTAMPTZ
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
    -- Check if current user is admin
    IF NOT EXISTS (
        SELECT 1 FROM public.admins 
        WHERE user_id = auth.uid() 
        AND role IN ('super_admin', 'admin')
    ) THEN
        RAISE EXCEPTION 'Only admins can search users';
    END IF;

    RETURN QUERY
    SELECT 
        u.id,
        u.email::TEXT,
        COALESCE(a.role, 'student')::TEXT as user_role,
        a.user_id IS NOT NULL as is_admin,
        COALESCE(sp.first_name, u.raw_user_meta_data->>'first_name', '')::TEXT as first_name,
        COALESCE(sp.last_name, u.raw_user_meta_data->>'last_name', '')::TEXT as last_name,
        u.created_at,
        u.last_sign_in_at
    FROM auth.users u
    LEFT JOIN public.admins a ON u.id = a.user_id
    LEFT JOIN public.student_profiles sp ON u.id = sp.user_id
    WHERE u.email ILIKE '%' || p_search_query || '%'
    ORDER BY u.created_at DESC
    LIMIT 50;
END;
$$;

-- ============================================================================
-- 6. RLS POLICIES FOR all_users_view
-- ============================================================================

-- Allow admins to view all users
DROP POLICY IF EXISTS "Admins can view all users" ON auth.users;
CREATE POLICY "Admins can view all users"
    ON auth.users FOR SELECT
    TO authenticated
    USING (
        EXISTS (
            SELECT 1 FROM public.admins 
            WHERE user_id = auth.uid() 
            AND role IN ('super_admin', 'admin')
        )
    );

-- ============================================================================
-- 7. GRANT PERMISSIONS
-- ============================================================================

GRANT SELECT ON public.all_users_view TO authenticated;
GRANT EXECUTE ON FUNCTION public.assign_user_role TO authenticated;
GRANT EXECUTE ON FUNCTION public.remove_user_role TO authenticated;
GRANT EXECUTE ON FUNCTION public.search_users_by_email TO authenticated;

-- ============================================================================
-- COMPLETION MESSAGE
-- ============================================================================

DO $$
BEGIN
    RAISE NOTICE '========================================';
    RAISE NOTICE 'Protected Super Admin & User Management Setup Complete!';
    RAISE NOTICE '========================================';
    RAISE NOTICE 'Protected Super Admin ID: 1c87ba98-0e81-4cea-b327-d5a6ab426f54';
    RAISE NOTICE 'This user CANNOT be removed or demoted!';
    RAISE NOTICE '';
    RAISE NOTICE 'New Features:';
    RAISE NOTICE '  - View: all_users_view (see all registered emails)';
    RAISE NOTICE '  - Function: assign_user_role(user_id, role)';
    RAISE NOTICE '  - Function: remove_user_role(user_id)';
    RAISE NOTICE '  - Function: search_users_by_email(query)';
    RAISE NOTICE '';
    RAISE NOTICE 'Available Roles: super_admin, admin, doctor, viewer, student';
    RAISE NOTICE '========================================';
END $$;
