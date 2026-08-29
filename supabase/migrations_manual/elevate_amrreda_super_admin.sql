-- ============================================================
-- ELEVATE amrreda736@gmail.com TO SUPER ADMIN
-- Generated migration script
-- ============================================================

DO $$
DECLARE
    v_user_id UUID;
BEGIN
    -- =========================================================
    -- STEP 1: Find user
    -- =========================================================
    SELECT id INTO v_user_id FROM auth.users WHERE email = 'amrreda736@gmail.com';

    IF v_user_id IS NULL THEN
        RAISE EXCEPTION 'User not found: amrreda736@gmail.com — they must sign up first';
    END IF;

    RAISE NOTICE 'Target user ID: %', v_user_id;

    -- =========================================================
    -- STEP 2: Insert/update public.admins
    -- =========================================================
    INSERT INTO public.admins (user_id, role, permissions, is_active, created_at, updated_at)
    VALUES (v_user_id, 'super_admin', '{"all": true}'::jsonb, true, NOW(), NOW())
    ON CONFLICT (user_id)
    DO UPDATE SET
        role = 'super_admin',
        permissions = '{"all": true}'::jsonb,
        is_active = true,
        updated_at = NOW();

    RAISE NOTICE 'admins table: super_admin assigned';

    -- =========================================================
    -- STEP 3: Insert/update public.user_roles (if table exists)
    -- =========================================================
    IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_name = 'user_roles' AND table_schema = 'public') THEN
        INSERT INTO public.user_roles (user_id, role, created_at)
        VALUES (v_user_id, 'super_admin', NOW())
        ON CONFLICT (user_id)
        DO UPDATE SET role = 'super_admin';

        RAISE NOTICE 'user_roles table: super_admin assigned';
    END IF;

    -- =========================================================
    -- STEP 4: Update public.profiles
    -- =========================================================
    -- Ensure role column exists
    ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS role TEXT DEFAULT 'student';

    UPDATE public.profiles
    SET role = 'super_admin', updated_at = NOW()
    WHERE id = v_user_id;

    -- If no profile row exists, create one
    IF NOT EXISTS (SELECT 1 FROM public.profiles WHERE id = v_user_id) THEN
        INSERT INTO public.profiles (id, role, display_name, created_at, updated_at)
        VALUES (v_user_id, 'super_admin', 'Super Admin', NOW(), NOW());
    END IF;

    RAISE NOTICE 'profiles table: super_admin assigned';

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
    WHERE id = v_user_id;

    RAISE NOTICE 'auth.users metadata: is_admin=true, admin_role=super_admin';

END $$;

-- ============================================================
-- VERIFICATION: Confirm super_admin is active
-- ============================================================
SELECT
    u.email,
    a.role as admins_role,
    p.role as profiles_role,
    u.raw_user_meta_data->>'is_admin' as meta_is_admin,
    u.raw_user_meta_data->>'admin_role' as meta_admin_role,
    u.raw_user_meta_data->>'protected' as meta_protected
FROM auth.users u
LEFT JOIN public.admins a ON u.id = a.user_id
LEFT JOIN public.profiles p ON u.id = p.id
WHERE u.email = 'amrreda736@gmail.com';

SELECT id as user_uuid, email FROM auth.users WHERE email = 'amrreda736@gmail.com';
