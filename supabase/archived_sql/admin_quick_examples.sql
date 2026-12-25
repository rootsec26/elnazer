-- ============================================================
-- 🔥 أمثلة جاهزة للتشغيل - Admin System Examples
-- انسخ أي كود من هنا وشغله في Supabase SQL Editor
-- ============================================================

-- ============================================================
-- مثال 1: التحقق إن النظام شغال
-- ============================================================

-- تحقق من الدوال موجودة
SELECT 
    'is_super_admin' as function_name,
    EXISTS (SELECT 1 FROM pg_proc WHERE proname = 'is_super_admin') as exists
UNION ALL
SELECT 
    'is_admin',
    EXISTS (SELECT 1 FROM pg_proc WHERE proname = 'is_admin')
UNION ALL
SELECT 
    'create_admin_invitation',
    EXISTS (SELECT 1 FROM pg_proc WHERE proname = 'create_admin_invitation')
UNION ALL
SELECT 
    'accept_admin_invitation',
    EXISTS (SELECT 1 FROM pg_proc WHERE proname = 'accept_admin_invitation');

-- ============================================================
-- مثال 2: شوف كل الأدمن الموجودين
-- ============================================================

SELECT 
    a.user_id,
    p.email,
    p.full_name,
    a.role,
    a.is_active,
    a.permissions,
    a.created_at
FROM public.admins a
JOIN public.profiles p ON a.user_id = p.id
ORDER BY a.created_at DESC;

-- ============================================================
-- مثال 3: شوف الدعوات المعلقة
-- ============================================================

SELECT 
    email,
    invited_role,
    status,
    invited_by_email,
    invitation_token,
    expires_at,
    notes
FROM public.admin_invitations
WHERE status = 'pending'
ORDER BY created_at DESC;

-- ============================================================
-- مثال 4: إنشاء دعوة لأدمن جديد
-- ⚠️ غير الإيميل والنوع حسب اللي عايزه
-- ============================================================

-- لازم تكون Super Admin عشان ده يشتغل
-- SELECT public.create_admin_invitation(
--     'newadmin@example.com',  -- 📧 إيميل الأدمن الجديد
--     'admin',                 -- 👤 النوع: admin, doctor, moderator
--     NULL,                    -- 📋 صلاحيات مخصصة (optional)
--     'أدمن للكورسات',          -- 📝 ملاحظات
--     auth.uid()               -- 🆔 ID بتاعك (اتركه auth.uid())
-- );

-- ============================================================
-- مثال 5: قبول دعوة (الأدمن الجديد يشغل ده)
-- ⚠️ غير التوكن بالتوكن الفعلي من الإيميل
-- ============================================================

-- SELECT public.accept_admin_invitation(
--     'paste-token-here',      -- 🔑 التوكن من الإيميل
--     auth.uid()               -- 🆔 ID بتاعك
-- );

-- ============================================================
-- مثال 6: التحقق من صلاحيات مستخدم
-- ⚠️ غير user-id-here بالـ ID الحقيقي
-- ============================================================

-- SELECT public.is_super_admin('user-id-here') as is_super;
-- SELECT public.is_admin('user-id-here') as is_admin;
-- SELECT public.has_admin_permission('user-id-here', 'courses') as can_manage_courses;
-- SELECT public.has_admin_permission('user-id-here', 'users') as can_manage_users;

-- ============================================================
-- مثال 7: تحديث صلاحيات أدمن
-- ⚠️ غير user-id-here بالـ ID الحقيقي
-- ============================================================

-- -- تحديث صلاحيات أدمن عادي
-- UPDATE public.admins 
-- SET permissions = '{
--     "users": true,
--     "courses": true,
--     "quizzes": false,
--     "summaries": true,
--     "news": false,
--     "enrollments": true,
--     "admins": false,
--     "analytics": false,
--     "settings": false,
--     "payments": true
-- }'::jsonb
-- WHERE user_id = 'user-id-here';

-- ============================================================
-- مثال 8: تعطيل/تفعيل أدمن (بدون حذف)
-- ============================================================

-- -- تعطيل أدمن
-- UPDATE public.admins 
-- SET is_active = false
-- WHERE user_id = 'user-id-here';

-- -- تفعيل أدمن
-- UPDATE public.admins 
-- SET is_active = true
-- WHERE user_id = 'user-id-here';

-- ============================================================
-- مثال 9: حذف دعوة منتهية
-- ============================================================

-- DELETE FROM public.admin_invitations 
-- WHERE status = 'expired' 
-- OR expires_at < NOW();

-- ============================================================
-- مثال 10: إحصائيات سريعة
-- ============================================================

SELECT 
    'total_admins' as metric,
    COUNT(*)::TEXT as value
FROM public.admins
UNION ALL
SELECT 
    'active_admins',
    COUNT(*)::TEXT
FROM public.admins
WHERE is_active = true
UNION ALL
SELECT 
    'super_admins',
    COUNT(*)::TEXT
FROM public.admins
WHERE role = 'super_admin'
UNION ALL
SELECT 
    'pending_invitations',
    COUNT(*)::TEXT
FROM public.admin_invitations
WHERE status = 'pending';

