-- ============================================================
-- TRANSFER SUPER ADMIN: sherifomar20077@gmail.com -> rootsec68@gmail.com
-- Run this ONE file in Supabase SQL Editor
-- ============================================================

DO $$
DECLARE
    v_old_user_id UUID;
    v_new_user_id UUID;
BEGIN
    -- =========================================================
    -- STEP 1: Find both users
    -- =========================================================
    SELECT id INTO v_old_user_id FROM auth.users WHERE email = 'sherifomar20077@gmail.com';
    SELECT id INTO v_new_user_id FROM auth.users WHERE email = 'rootsec68@gmail.com';

    IF v_old_user_id IS NULL THEN
        RAISE EXCEPTION 'Old admin user not found: sherifomar20077@gmail.com';
    END IF;

    IF v_new_user_id IS NULL THEN
        RAISE EXCEPTION 'New admin user not found: rootsec68@gmail.com';
    END IF;

    RAISE NOTICE 'Old user ID: %', v_old_user_id;
    RAISE NOTICE 'New user ID: %', v_new_user_id;

    -- =========================================================
    -- STEP 2: Promote rootsec68@gmail.com to super_admin
    -- =========================================================
    INSERT INTO public.admins (user_id, role, created_at, updated_at)
    VALUES (v_new_user_id, 'super_admin', NOW(), NOW())
    ON CONFLICT (user_id)
    DO UPDATE SET
        role = 'super_admin',
        updated_at = NOW();

    UPDATE auth.users
    SET raw_user_meta_data = COALESCE(raw_user_meta_data, '{}'::jsonb) ||
        jsonb_build_object('is_admin', true, 'admin_role', 'super_admin', 'protected', true)
    WHERE id = v_new_user_id;

    RAISE NOTICE '✅ Promoted rootsec68@gmail.com to super_admin';

    -- =========================================================
    -- STEP 3: Demote sherifomar20077@gmail.com to student
    -- =========================================================
    DELETE FROM public.admins WHERE user_id = v_old_user_id;

    UPDATE auth.users
    SET raw_user_meta_data = raw_user_meta_data - 'is_admin' - 'admin_role' - 'protected'
    WHERE id = v_old_user_id;

    RAISE NOTICE '✅ Demoted sherifomar20077@gmail.com to student';

    -- =========================================================
    -- STEP 4: Update the hardcoded ROOT_OWNER_ID in admins table
    --         (run_all_critical.sql references this UUID everywhere)
    -- =========================================================
    -- If the old UUID 1c87ba98-0e81-4cea-b327-d5a6ab426f54 belongs to
    -- sherifomar20077@gmail.com, you may want to update it.
    -- Uncomment the block below ONLY if you want to remap the protected UUID:

    /*
    -- Remove old protected UUID entry
    DELETE FROM public.admins WHERE user_id = '1c87ba98-0e81-4cea-b327-d5a6ab426f54'::UUID;
    UPDATE auth.users
    SET raw_user_meta_data = raw_user_meta_data - 'is_admin' - 'admin_role' - 'protected'
    WHERE id = '1c87ba98-0e81-4cea-b327-d5a6ab426f54'::UUID;

    -- Assign new protected UUID to rootsec68@gmail.com
    -- (only if rootsec68 has a different UUID)
    UPDATE public.admins SET user_id = v_new_user_id WHERE user_id = '1c87ba98-0e81-4cea-b327-d5a6ab426f54'::UUID;
    */

END $$;

-- ============================================================
-- VERIFICATION
-- ============================================================
SELECT
    u.email,
    a.role,
    u.raw_user_meta_data->>'is_admin' as is_admin_meta,
    u.raw_user_meta_data->>'admin_role' as admin_role_meta,
    u.raw_user_meta_data->>'protected' as protected_meta
FROM public.admins a
JOIN auth.users u ON a.user_id = u.id
WHERE u.email IN ('sherifomar20077@gmail.com', 'rootsec68@gmail.com')
ORDER BY a.role;

-- Check that old user has NO admin entry
SELECT
    u.email,
    COALESCE(a.role, 'NO ADMIN ROW') as role
FROM auth.users u
LEFT JOIN public.admins a ON u.id = a.user_id
WHERE u.email = 'sherifomar20077@gmail.com';

-- IMPORTANT: After running this, check the UUID of rootsec68@gmail.com
-- You may need to update ROOT_OWNER_ID in src/contexts/AuthContext.tsx
SELECT
    u.email,
    u.id as user_id
FROM auth.users u
WHERE u.email IN ('sherifomar20077@gmail.com', 'rootsec68@gmail.com');
