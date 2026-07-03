-- ============================================================
-- ➕ إضافة أدمن بسيطة (Simple Add Admin)
-- انسخ الكود المناسب وشغله مباشرة
-- ============================================================

-- ============================================================
-- ✅ الطريقة 1: باستخدام الإيميل (الأسهل)
-- ============================================================

-- أولاً: نشئ الدالة لو مش موجودة
CREATE OR REPLACE FUNCTION public.add_admin_by_email(
    p_email TEXT,
    p_role TEXT DEFAULT 'admin'
)
RETURNS TEXT
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
    v_user_id UUID;
BEGIN
    -- البحث عن المستخدم
    SELECT id INTO v_user_id FROM auth.users WHERE email = p_email;
    
    IF v_user_id IS NULL THEN
        RETURN '❌ المستخدم غير موجود: ' || p_email;
    END IF;
    
    -- إضافة للـ admins
    INSERT INTO public.admins (user_id, role, permissions, is_active, created_by)
    VALUES (
        v_user_id,
        p_role,
        CASE p_role
            WHEN 'super_admin' THEN '{"all": true}'::jsonb
            ELSE '{"users": true, "courses": true}'::jsonb
        END,
        true,
        auth.uid()
    )
    ON CONFLICT (user_id) DO UPDATE SET
        role = p_role,
        permissions = CASE p_role
            WHEN 'super_admin' THEN '{"all": true}'::jsonb
            ELSE '{"users": true, "courses": true}'::jsonb
        END,
        updated_at = NOW();
    
    -- تحديث الـ profile
    UPDATE public.profiles 
    SET user_type = p_role 
    WHERE id = v_user_id;
    
    RETURN '✅ تم بنجاح! ' || p_email || ' بقى ' || p_role;
END;
$$;

-- ============================================================
-- ✅ الطريقة 2: كود مباشر بدون دالة
-- ============================================================

/*

-- 🔧 غير الإيميل والنوع هنا:

-- 1. جيب الـ ID من الإيميل:
DO $$
DECLARE
    v_user_id UUID;
    v_email TEXT := 'your-email@example.com';  -- 📧 غير الإيميل هنا
    v_role TEXT := 'admin';                     -- 👤 أو 'super_admin'
BEGIN
    -- جيب الـ ID
    SELECT id INTO v_user_id FROM auth.users WHERE email = v_email;
    
    IF v_user_id IS NULL THEN
        RAISE NOTICE '❌ المستخدم مش موجود: %', v_email;
    ELSE
        -- أضف للـ admins
        INSERT INTO public.admins (user_id, role, permissions, is_active)
        VALUES (
            v_user_id,
            v_role,
            CASE v_role WHEN 'super_admin' THEN '{"all":true}'::jsonb ELSE '{"users":true}'::jsonb END,
            true
        )
        ON CONFLICT (user_id) DO UPDATE SET
            role = v_role,
            permissions = CASE v_role WHEN 'super_admin' THEN '{"all":true}'::jsonb ELSE '{"users":true}'::jsonb END,
            updated_at = NOW();
        
        -- حدث الـ profile
        UPDATE public.profiles SET user_type = v_role WHERE id = v_user_id;
        
        RAISE NOTICE '✅ تم! % بقى %', v_email, v_role;
    END IF;
END $$;

*/

-- ============================================================
-- 🎯 أمثلة جاهزة للنسخ واللصق:
-- ============================================================

-- مثال 1: إضافة أدمن
-- SELECT public.add_admin_by_email('email@example.com', 'admin');

-- مثال 2: إضافة Super Admin
-- SELECT public.add_admin_by_email('email@example.com', 'super_admin');

-- ============================================================
-- 📊 عرض النتائج
-- ============================================================

SELECT '👥 الأدمن الحاليين:' as title;

SELECT 
    au.email as "📧 الإيميل",
    a.role as "🎖️ الرتبة",
    a.is_active as "✅ نشط"
FROM public.admins a
JOIN auth.users au ON a.user_id = au.id
ORDER BY a.created_at DESC;

