-- ==========================================
-- Quick Role Change - غيّر الـ Role بسرعة
-- ==========================================

-- ⚠️ اكتب الإيميل هنا
-- CHANGE THIS EMAIL:
DO $$
DECLARE
    target_email TEXT := 'USER_EMAIL_HERE@example.com';  -- <-- غيّر الإيميل
    new_role TEXT := 'super_admin';  -- <-- super_admin, admin, doctor, or viewer
    v_user_id UUID;
BEGIN
    -- Find user
    SELECT id INTO v_user_id
    FROM auth.users 
    WHERE email = target_email;
    
    IF v_user_id IS NULL THEN
        RAISE NOTICE '❌ User not found: %', target_email;
        RETURN;
    END IF;
    
    -- Update admins table
    INSERT INTO public.admins (user_id, role, created_at, updated_at)
    VALUES (v_user_id, new_role, NOW(), NOW())
    ON CONFLICT (user_id) DO UPDATE SET
        role = new_role,
        updated_at = NOW();
    
    -- Update auth.users metadata
    UPDATE auth.users 
    SET raw_user_meta_data = COALESCE(raw_user_meta_data, '{}'::jsonb) || 
        jsonb_build_object('is_admin', true, 'admin_role', new_role)
    WHERE id = v_user_id;
    
    RAISE NOTICE '✅ Role changed successfully!';
    RAISE NOTICE '   Email: %', target_email;
    RAISE NOTICE '   New Role: %', new_role;
    RAISE NOTICE '   User ID: %', v_user_id;
    
END $$;

-- ==========================================
-- OR - Simple Direct Update (أسهل)
-- ==========================================

-- لو عايز تغير مباشر (استبدل الإيميل والدور):
-- UPDATE public.admins SET role = 'super_admin' 
-- WHERE user_id = (SELECT id FROM auth.users WHERE email = 'YOUR_EMAIL@example.com');

-- ==========================================
-- Verification - تأكد إن التغيير تم
-- ==========================================
SELECT 
    u.email,
    a.role,
    u.raw_user_meta_data->>'admin_role' as metadata_role
FROM public.admins a
JOIN auth.users u ON a.user_id = u.id
WHERE a.role IN ('super_admin', 'admin', 'doctor', 'viewer')
ORDER BY 
    CASE a.role 
        WHEN 'super_admin' THEN 1 
        WHEN 'doctor' THEN 2
        WHEN 'admin' THEN 3
        ELSE 4 
    END;
