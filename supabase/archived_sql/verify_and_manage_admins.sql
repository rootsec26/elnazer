-- ============================================================
-- ✅ Verification + Admin Management System (Supabase Owner)
-- Verify Platform + Simple Admin Management
-- ============================================================

-- ============================================================
-- PART 1: System Verification
-- ============================================================

-- 1. Check Core Tables
SELECT 
    'Tables Check' as check_type,
    table_name,
    EXISTS (SELECT 1 FROM information_schema.tables WHERE table_schema = 'public' AND table_name = t.table_name) as exists
FROM (VALUES 
    ('profiles'), ('admins'), ('admin_invitations'), ('auth.users')
) AS t(table_name);

-- 2. Check Functions
SELECT 
    'Functions Check' as check_type,
    function_name,
    EXISTS (SELECT 1 FROM pg_proc WHERE proname = f.function_name) as exists
FROM (VALUES 
    ('is_super_admin'), ('is_admin'), ('has_admin_permission'), 
    ('create_admin_invitation'), ('accept_admin_invitation')
) AS f(function_name);

-- 3. Check Constraints on profiles
SELECT 
    constraint_name,
    column_name,
    CASE 
        WHEN constraint_name = 'profiles_user_type_check' THEN 
            (SELECT pg_get_constraintdef(oid) FROM pg_constraint WHERE conname = 'profiles_user_type_check')
        ELSE 'N/A'
    END as constraint_definition
FROM information_schema.constraint_column_usage
WHERE table_name = 'profiles' AND column_name = 'user_type';

-- ============================================================
-- PART 2: Permissions Matrix
-- ============================================================

-- Show permission differences between Admin and Super Admin
SELECT 
    permission_name,
    super_admin_status,
    admin_status,
    description
FROM (VALUES
    ('👑 Admin Management (Add/Remove)',   '✅ Allowed', '❌ Forbidden', 'Only Super Admin can add/remove admins'),
    ('⚙️ General Settings',              '✅ Allowed', '❌ Forbidden', 'Change platform settings'),
    ('💰 Payment Management',              '✅ Allowed', '✅ Allowed', 'Control payments and subscriptions'),
    ('📊 Analytics & Statistics',          '✅ Allowed', '✅ Allowed', 'View platform statistics'),
    ('👥 User Management',                 '✅ Allowed', '✅ Allowed', 'Add/Edit/Remove users'),
    ('📚 Course Management',               '✅ Allowed', '✅ Allowed', 'Add/Edit/Remove courses'),
    ('📝 Quiz Management',                 '✅ Allowed', '✅ Allowed', 'Add/Edit/Remove quizzes'),
    ('📄 Summary Management',               '✅ Allowed', '✅ Allowed', 'Add/Edit/Remove summaries'),
    ('📰 News Management',                  '✅ Allowed', '✅ Allowed', 'Add/Edit/Remove news'),
    ('🎓 Enrollment Management',            '✅ Allowed', '✅ Allowed', 'Accept/Reject student enrollments')
) AS permissions(permission_name, super_admin_status, admin_status, description);

-- ============================================================
-- PART 3: Direct Admin Add Function (Owner Only)
-- ============================================================

CREATE OR REPLACE FUNCTION public.add_admin_direct(
    p_email TEXT,
    p_role TEXT DEFAULT 'admin'
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
    v_user_id UUID;
    v_existing_admin BOOLEAN;
BEGIN
    -- Validate role
    IF p_role NOT IN ('super_admin', 'admin', 'doctor', 'moderator') THEN
        RETURN jsonb_build_object(
            'success', false,
            'error', 'Invalid admin type. Use: super_admin, admin, doctor, moderator'
        );
    END IF;
    
    -- Search for user by email
    SELECT id INTO v_user_id
    FROM auth.users
    WHERE email = p_email;
    
    IF v_user_id IS NULL THEN
        RETURN jsonb_build_object(
            'success', false,
            'error', 'User not found in system. Must register first!'
        );
    END IF;
    
    -- Check if already admin
    SELECT EXISTS(
        SELECT 1 FROM public.admins WHERE user_id = v_user_id
    ) INTO v_existing_admin;
    
    IF v_existing_admin THEN
        -- Update role if exists
        UPDATE public.admins 
        SET role = p_role,
            permissions = CASE p_role
                WHEN 'super_admin' THEN '{"all": true, "users": true, "courses": true, "quizzes": true, "summaries": true, "news": true, "enrollments": true, "admins": true, "analytics": true, "settings": true, "payments": true}'::jsonb
                WHEN 'admin' THEN '{"users": true, "courses": true, "quizzes": true, "summaries": true, "news": true, "enrollments": true, "admins": false, "analytics": true, "settings": false, "payments": true}'::jsonb
                WHEN 'doctor' THEN '{"users": false, "courses": true, "quizzes": true, "summaries": true, "news": false, "enrollments": true, "admins": false, "analytics": false, "settings": false, "payments": false}'::jsonb
                ELSE '{}'::jsonb
            END,
            updated_at = NOW()
        WHERE user_id = v_user_id;
        
        -- Update profile
        UPDATE public.profiles
        SET user_type = p_role,
            updated_at = NOW()
        WHERE id = v_user_id;
        
        RETURN jsonb_build_object(
            'success', true,
            'message', 'Admin role updated to ' || p_role,
            'user_id', v_user_id,
            'email', p_email,
            'role', p_role,
            'updated_existing', true
        );
    END IF;
    
    -- Add new admin
    INSERT INTO public.admins (
        user_id,
        role,
        permissions,
        is_active,
        updated_at, created_by
    ) VALUES (
        v_user_id,
        p_role,
        CASE p_role
            WHEN 'super_admin' THEN '{"all": true}'::jsonb
            WHEN 'admin' THEN '{"users": true, "courses": true, "quizzes": true, "summaries": true, "news": true, "enrollments": true}'::jsonb
            ELSE '{}'::jsonb
        END,
        true,
        NOW(),
        NOW(),
        auth.uid()
    );
    
    -- Update profile
    UPDATE public.profiles
    SET user_type = p_role,
        updated_at = NOW()
    WHERE id = v_user_id;
    
    RETURN jsonb_build_object(
        'success', true,
        'message', 'Admin added successfully!',
        'user_id', v_user_id,
        'email', p_email,
        'role', p_role,
        'updated_existing', false
    );
END;
$$;

-- ============================================================
-- PART 4: Admin Removal Function
-- ============================================================

CREATE OR REPLACE FUNCTION public.remove_admin(
    p_email TEXT
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
    v_user_id UUID;
    v_is_super_admin BOOLEAN;
BEGIN
    -- Search for user
    SELECT id INTO v_user_id
    FROM auth.users
    WHERE email = p_email;
    
    IF v_user_id IS NULL THEN
        RETURN jsonb_build_object(
            'success', false,
            'error', 'User not found'
        );
    END IF;
    
    -- Check if Super Admin
    SELECT role = 'super_admin' INTO v_is_super_admin
    FROM public.admins
    WHERE user_id = v_user_id;
    
    -- Delete from admins table
    DELETE FROM public.admins WHERE user_id = v_user_id;
    
    -- Update profile
    UPDATE public.profiles
    SET user_type = 'student',
        updated_at = NOW()
    WHERE id = v_user_id;
    
    RETURN jsonb_build_object(
        'success', true,
        'message', CASE 
            WHEN v_is_super_admin THEN 'Super Admin removed'
            ELSE 'Admin removed'
        END,
        'email', p_email,
        'user_id', v_user_id,
        'was_super_admin', v_is_super_admin
    );
END;
$$;

-- ============================================================
-- PART 5: Simple View for Admin Management
-- ============================================================

-- View showing all users with their permissions
CREATE OR REPLACE VIEW public.all_users_management AS
SELECT 
    au.id as user_id,
    au.email,
    au.created_at as signup_date,
    au.last_sign_in_at,
    COALESCE(p.full_name, au.raw_user_meta_data->>'full_name', 'Unknown') as full_name,
    COALESCE(p.user_type, 'student') as current_role,
    CASE 
        WHEN a.role IS NOT NULL THEN a.role
        ELSE 'user'
    END as admin_role,
    COALESCE(a.is_active, false) as is_admin_active,
    a.created_at as admin_since,
    a.permissions
FROM auth.users au
LEFT JOIN public.profiles p ON au.id = p.id
LEFT JOIN public.admins a ON au.id = a.user_id
ORDER BY au.created_at DESC;

-- View showing admins only
CREATE OR REPLACE VIEW public.admins_management AS
SELECT 
    a.user_id,
    au.email,
    p.full_name,
    a.role,
    a.is_active,
    a.created_at as admin_since,
    a.permissions,
    inv.email as invited_by_email
FROM public.admins a
JOIN auth.users au ON a.user_id = au.id
LEFT JOIN public.profiles p ON a.user_id = p.id
LEFT JOIN public.admin_invitations inv ON a.user_id = inv.accepted_by
WHERE a.is_active = true
ORDER BY a.created_at DESC;

-- ============================================================
-- PART 6: Show Current Admins
-- ============================================================

SELECT '👥 Current Admins List' as info;

SELECT 
    au.email as "📧 Email",
    COALESCE(p.full_name, 'Unknown') as "👤 Name",
    a.role as "🎖️ Role",
    CASE 
        WHEN a.role = 'super_admin' THEN '👑 Full Permissions'
        WHEN a.role = 'admin' THEN '⚡ Regular Admin'
        ELSE '📋 ' || a.role
    END as "📋 Permission Type",
    a.is_active as "✅ Active",
    a.created_at as "📅 Date Added"
FROM public.admins a
JOIN auth.users au ON a.user_id = au.id
LEFT JOIN public.profiles p ON a.user_id = p.id
ORDER BY 
    CASE a.role 
        WHEN 'super_admin' THEN 1 
        WHEN 'admin' THEN 2 
        ELSE 3 
    END,
    a.created_at DESC;

-- ============================================================
-- PART 7: Ready Examples for Use
-- ============================================================

SELECT '📝 Ready Examples (Copy and Run):' as info;

/*

-- ✅ Add New Admin:
SELECT public.add_admin_direct('email@example.com', 'admin');

-- ✅ Add Super Admin:
SELECT public.add_admin_direct('email@example.com', 'super_admin');

-- ✅ Add Doctor:
SELECT public.add_admin_direct('email@example.com', 'doctor');

-- ❌ Remove Admin:
SELECT public.remove_admin('email@example.com');

-- 👀 View All Users:
SELECT * FROM public.all_users_management;

-- 👀 View Admins Only:
SELECT * FROM public.admins_management;

*/

-- ============================================================
-- ✅ Done! System is Ready
-- ============================================================

SELECT '🎉 System Ready! Use public.add_admin_direct() to add admin' as status;

