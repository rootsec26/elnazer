-- ============================================================
-- FORCE ELEVATE rootsec68@gmail.com TO SUPER ADMIN
-- Run this ONE file in Supabase SQL Editor
-- ============================================================

DO $$
DECLARE
    v_new_user_id UUID;
    v_old_user_id UUID;
BEGIN
    -- =========================================================
    -- STEP 1: Find users
    -- =========================================================
    SELECT id INTO v_new_user_id FROM auth.users WHERE email = 'rootsec68@gmail.com';
    SELECT id INTO v_old_user_id FROM auth.users WHERE email = 'sherifomar20077@gmail.com';

    IF v_new_user_id IS NULL THEN
        RAISE EXCEPTION 'User not found: rootsec68@gmail.com — they must sign up first';
    END IF;

    RAISE NOTICE 'Target user ID: %', v_new_user_id;

    -- =========================================================
    -- STEP 2: PRIMARY — Insert/update public.admins (highest priority in RPC)
    -- =========================================================
    INSERT INTO public.admins (user_id, role, permissions, is_active, created_at, updated_at)
    VALUES (v_new_user_id, 'super_admin', '{"all": true}'::jsonb, true, NOW(), NOW())
    ON CONFLICT (user_id)
    DO UPDATE SET
        role = 'super_admin',
        permissions = '{"all": true}'::jsonb,
        is_active = true,
        updated_at = NOW();

    RAISE NOTICE '✅ admins table: super_admin assigned';

    -- =========================================================
    -- STEP 3: SECONDARY — Insert/update public.user_roles (fallback #1)
    -- =========================================================
    INSERT INTO public.user_roles (user_id, role, created_at)
    VALUES (v_new_user_id, 'super_admin', NOW())
    ON CONFLICT (user_id)
    DO UPDATE SET role = 'super_admin';

    RAISE NOTICE '✅ user_roles table: super_admin assigned';

    -- =========================================================
    -- STEP 4: TERTIARY — Update public.profiles.role (fallback #2)
    -- =========================================================
    -- Ensure role column exists
    ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS role TEXT DEFAULT 'student';

    UPDATE public.profiles
    SET role = 'super_admin', updated_at = NOW()
    WHERE id = v_new_user_id;

    -- If no profile row exists, create one
    IF NOT EXISTS (SELECT 1 FROM public.profiles WHERE id = v_new_user_id) THEN
        INSERT INTO public.profiles (id, role, display_name, created_at, updated_at)
        VALUES (v_new_user_id, 'super_admin', 'Super Admin', NOW(), NOW());
    END IF;

    RAISE NOTICE '✅ profiles table: super_admin assigned';

    -- =========================================================
    -- STEP 5: Update auth.users metadata
    -- =========================================================
    UPDATE auth.users
    SET raw_user_meta_data = COALESCE(raw_user_meta_data, '{}'::jsonb) ||
        jsonb_build_object(
            'is_admin', true,
            'admin_role', 'super_admin',
            'protected', true
        )
    WHERE id = v_new_user_id;

    RAISE NOTICE '✅ auth.users metadata: is_admin=true, admin_role=super_admin';

    -- =========================================================
    -- STEP 6: Demote old admin (if exists)
    -- =========================================================
    IF v_old_user_id IS NOT NULL AND v_old_user_id != v_new_user_id THEN
        DELETE FROM public.admins WHERE user_id = v_old_user_id;
        DELETE FROM public.user_roles WHERE user_id = v_old_user_id;

        UPDATE public.profiles SET role = 'student', updated_at = NOW()
        WHERE id = v_old_user_id;

        UPDATE auth.users
        SET raw_user_meta_data = raw_user_meta_data - 'is_admin' - 'admin_role' - 'protected'
        WHERE id = v_old_user_id;

        RAISE NOTICE '✅ Old admin demoted to student';
    END IF;

END $$;

-- ============================================================
-- VERIFICATION: Confirm super_admin is active
-- ============================================================
SELECT
    u.email,
    a.role as admins_role,
    ur.role as user_roles_role,
    p.role as profiles_role,
    u.raw_user_meta_data->>'is_admin' as meta_is_admin,
    u.raw_user_meta_data->>'admin_role' as meta_admin_role,
    u.raw_user_meta_data->>'protected' as meta_protected
FROM auth.users u
LEFT JOIN public.admins a ON u.id = a.user_id
LEFT JOIN public.user_roles ur ON u.id = ur.user_id
LEFT JOIN public.profiles p ON u.id = p.id
WHERE u.email = 'rootsec68@gmail.com';

-- Show user UUID (needed for ROOT_OWNER_ID update in code)
SELECT id as user_uuid, email FROM auth.users WHERE email = 'rootsec68@gmail.com';
