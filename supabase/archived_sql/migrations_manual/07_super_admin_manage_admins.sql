-- Migration: Allow Super Admin to Manage Other Admins
-- Created: April 16, 2026
-- Purpose: Super Admin can add/remove admins from dashboard

-- ==========================================
-- 1. FUNCTION: Add new admin (Super Admin only)
-- ==========================================
CREATE OR REPLACE FUNCTION public.add_admin_by_super_admin(
    p_email TEXT,
    p_role TEXT DEFAULT 'admin',
    p_first_name TEXT DEFAULT NULL,
    p_last_name TEXT DEFAULT NULL
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
    v_user_id UUID;
    v_result JSONB;
BEGIN
    -- Check if current user is super_admin
    IF NOT EXISTS (
        SELECT 1 FROM public.admins 
        WHERE user_id = auth.uid() AND role = 'super_admin'
    ) THEN
        RETURN jsonb_build_object(
            'success', false,
            'error', 'Only Super Admin can add admins'
        );
    END IF;

    -- Validate role
    IF p_role NOT IN ('admin', 'super_admin', 'doctor', 'viewer') THEN
        RETURN jsonb_build_object(
            'success', false,
            'error', 'Invalid role. Must be: admin, super_admin, doctor, or viewer'
        );
    END IF;

    -- Find user by email
    SELECT id INTO v_user_id
    FROM auth.users
    WHERE email = p_email;

    IF v_user_id IS NULL THEN
        RETURN jsonb_build_object(
            'success', false,
            'error', 'User with email ' || p_email || ' not found'
        );
    END IF;

    -- Check if already admin
    IF EXISTS (SELECT 1 FROM public.admins WHERE user_id = v_user_id) THEN
        -- Update role if different
        UPDATE public.admins 
        SET role = p_role,
            updated_at = NOW()
        WHERE user_id = v_user_id;
        
        RETURN jsonb_build_object(
            'success', true,
            'message', 'Admin role updated to ' || p_role,
            'user_id', v_user_id,
            'email', p_email,
            'role', p_role
        );
    END IF;

    -- Insert new admin
    INSERT INTO public.admins (user_id, role, created_at, updated_at)
    VALUES (v_user_id, p_role, NOW(), NOW());

    -- Update user metadata to reflect admin status
    UPDATE auth.users
    SET raw_user_meta_data = COALESCE(raw_user_meta_data, '{}'::jsonb) || 
        jsonb_build_object('is_admin', true, 'admin_role', p_role)
    WHERE id = v_user_id;

    -- If names provided, update student_profiles
    IF p_first_name IS NOT NULL OR p_last_name IS NOT NULL THEN
        INSERT INTO public.student_profiles (user_id, first_name, last_name)
        VALUES (v_user_id, p_first_name, p_last_name)
        ON CONFLICT (user_id) DO UPDATE SET
            first_name = COALESCE(EXCLUDED.first_name, public.student_profiles.first_name),
            last_name = COALESCE(EXCLUDED.last_name, public.student_profiles.last_name),
            updated_at = NOW();
    END IF;

    RETURN jsonb_build_object(
        'success', true,
        'message', 'Admin added successfully',
        'user_id', v_user_id,
        'email', p_email,
        'role', p_role
    );
END;
$$;

-- ==========================================
-- 2. FUNCTION: Remove admin (Super Admin only)
-- ==========================================
CREATE OR REPLACE FUNCTION public.remove_admin_by_super_admin(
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
        WHERE user_id = auth.uid() AND role = 'super_admin'
    ) THEN
        RETURN jsonb_build_object(
            'success', false,
            'error', 'Only Super Admin can remove admins'
        );
    END IF;

    -- Prevent removing yourself
    IF p_user_id = auth.uid() THEN
        RETURN jsonb_build_object(
            'success', false,
            'error', 'You cannot remove yourself'
        );
    END IF;

    -- Get admin info before deletion
    SELECT email, a.role 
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

    -- Delete admin record
    DELETE FROM public.admins WHERE user_id = p_user_id;

    -- Remove admin status from user metadata
    UPDATE auth.users
    SET raw_user_meta_data = raw_user_meta_data - 'is_admin' - 'admin_role'
    WHERE id = p_user_id;

    RETURN jsonb_build_object(
        'success', true,
        'message', 'Admin removed successfully',
        'user_id', p_user_id,
        'email', v_email,
        'role', v_role
    );
END;
$$;

-- ==========================================
-- 3. FUNCTION: Update admin role (Super Admin only)
-- ==========================================
CREATE OR REPLACE FUNCTION public.update_admin_role(
    p_user_id UUID,
    p_new_role TEXT
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
    v_email TEXT;
    v_old_role TEXT;
BEGIN
    -- Check if current user is super_admin
    IF NOT EXISTS (
        SELECT 1 FROM public.admins 
        WHERE user_id = auth.uid() AND role = 'super_admin'
    ) THEN
        RETURN jsonb_build_object(
            'success', false,
            'error', 'Only Super Admin can update roles'
        );
    END IF;

    -- Validate role
    IF p_new_role NOT IN ('admin', 'super_admin', 'doctor', 'viewer') THEN
        RETURN jsonb_build_object(
            'success', false,
            'error', 'Invalid role. Must be: admin, super_admin, doctor, or viewer'
        );
    END IF;

    -- Get current role
    SELECT role INTO v_old_role
    FROM public.admins
    WHERE user_id = p_user_id;

    IF v_old_role IS NULL THEN
        RETURN jsonb_build_object(
            'success', false,
            'error', 'Admin not found'
        );
    END IF;

    -- Prevent demoting last super_admin
    IF v_old_role = 'super_admin' AND p_new_role != 'super_admin' THEN
        IF (SELECT COUNT(*) FROM public.admins WHERE role = 'super_admin') <= 1 THEN
            RETURN jsonb_build_object(
                'success', false,
                'error', 'Cannot demote the last Super Admin'
            );
        END IF;
    END IF;

    -- Update role
    UPDATE public.admins 
    SET role = p_new_role,
        updated_at = NOW()
    WHERE user_id = p_user_id;

    -- Update user metadata
    UPDATE auth.users
    SET raw_user_meta_data = COALESCE(raw_user_meta_data, '{}'::jsonb) || 
        jsonb_build_object('admin_role', p_new_role)
    WHERE id = p_user_id;

    RETURN jsonb_build_object(
        'success', true,
        'message', 'Role updated from ' || v_old_role || ' to ' || p_new_role,
        'user_id', p_user_id,
        'old_role', v_old_role,
        'new_role', p_new_role
    );
END;
$$;

-- ==========================================
-- 4. VIEW: List all admins (for Super Admin)
-- ==========================================
CREATE OR REPLACE VIEW public.admin_list_view AS
SELECT 
    a.user_id,
    u.email,
    a.role,
    a.created_at as admin_since,
    a.updated_at,
    COALESCE(sp.first_name, u.raw_user_meta_data->>'first_name', '') as first_name,
    COALESCE(sp.last_name, u.raw_user_meta_data->>'last_name', '') as last_name,
    u.last_sign_in_at
FROM public.admins a
JOIN auth.users u ON a.user_id = u.id
LEFT JOIN public.student_profiles sp ON u.id = sp.user_id
ORDER BY 
    CASE a.role 
        WHEN 'super_admin' THEN 1 
        WHEN 'doctor' THEN 2
        WHEN 'admin' THEN 3
        ELSE 4 
    END,
    a.created_at DESC;

-- ==========================================
-- 5. RLS POLICY: Only Super Admin can view all admins
-- ==========================================
CREATE POLICY "Super Admin can view all admins"
    ON public.admins FOR SELECT
    TO authenticated
    USING (
        EXISTS (
            SELECT 1 FROM public.admins 
            WHERE user_id = auth.uid() AND role = 'super_admin'
        )
    );

-- Regular admins can only view themselves
CREATE POLICY "Admins can view own record"
    ON public.admins FOR SELECT
    TO authenticated
    USING (user_id = auth.uid());

-- ==========================================
-- 6. GRANT PERMISSIONS
-- ==========================================
GRANT EXECUTE ON FUNCTION public.add_admin_by_super_admin TO authenticated;
GRANT EXECUTE ON FUNCTION public.remove_admin_by_super_admin TO authenticated;
GRANT EXECUTE ON FUNCTION public.update_admin_role TO authenticated;
GRANT SELECT ON public.admin_list_view TO authenticated;

-- ==========================================
-- COMPLETION MESSAGE
-- ==========================================
DO $$
BEGIN
    RAISE NOTICE '========================================';
    RAISE NOTICE 'Super Admin Management Functions Created!';
    RAISE NOTICE 'Functions:';
    RAISE NOTICE '  - add_admin_by_super_admin(email, role, first_name, last_name)';
    RAISE NOTICE '  - remove_admin_by_super_admin(user_id)';
    RAISE NOTICE '  - update_admin_role(user_id, new_role)';
    RAISE NOTICE 'View: admin_list_view';
    RAISE NOTICE '========================================';
END $$;
