-- ============================================
-- 🔧 إعادة إنشاء جداول المصادقة والمستخدمين
-- Auth & Users Tables Reset - Masar X
-- ============================================

-- ⚠️ تحذير: هذا الملف يحذف ويعيد إنشاء الجداول الأساسية
-- قم بعمل نسخة احتياطية من البيانات المهمة قبل التشغيل

-- ============================================
-- 1. حذف الجداول القديمة (Drop Existing)
-- ============================================

-- حذف الـ Views أولاً (لأنها تعتمد على الجداول)
DROP VIEW IF EXISTS public.student_full_profiles;
DROP VIEW IF EXISTS public.admin_students_list;
DROP VIEW IF EXISTS public.admin_users_list;

-- حذف الـ Triggers (بطريقة آمنة - نتحقق من وجود الجدول أولاً)
DO $$
BEGIN
    -- حذف triggers على guardians
    IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_schema = 'public' AND table_name = 'guardians') THEN
        DROP TRIGGER IF EXISTS update_guardians_updated_at ON public.guardians;
    END IF;
    
    -- حذف triggers على student_details
    IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_schema = 'public' AND table_name = 'student_details') THEN
        DROP TRIGGER IF EXISTS update_student_details_updated_at ON public.student_details;
    END IF;
    
    -- حذف triggers على profiles
    IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_schema = 'public' AND table_name = 'profiles') THEN
        DROP TRIGGER IF EXISTS update_profiles_updated_at ON public.profiles;
    END IF;
    
    -- حذف triggers على admins
    IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_schema = 'public' AND table_name = 'admins') THEN
        DROP TRIGGER IF EXISTS update_admins_updated_at ON public.admins;
    END IF;
END $$;

-- حذف الـ Functions (ما عدا اللي مربوطة بـ triggers تانية)
-- ملاحظة: مش بنحذف:
-- - update_updated_at_column() -> مستخدمة في جداول summaries, quizzes, etc.
-- - handle_new_user() -> مربوطة بـ trigger on_auth_user_created على auth.users
DROP FUNCTION IF EXISTS public.check_student_number_exists(TEXT);
DROP FUNCTION IF EXISTS public.check_guardian_number_exists(TEXT);
DROP FUNCTION IF EXISTS public.create_guardian_if_not_exists(TEXT, TEXT);
DROP FUNCTION IF EXISTS public.create_student_profile(UUID, TEXT, TEXT, TEXT, TEXT, TEXT, TEXT);
-- DROP FUNCTION IF EXISTS public.handle_new_user(); -- ⚠️ مربوطة بـ auth trigger

-- حذف الـ Policies (سيتم إعادة إنشائها مع RLS)
-- ملاحظة: Policies تحذف تلقائياً مع الجداول

-- حذف الجداول بالترتيب الصحيح (التابعة أولاً)
-- ⚠️ نستخدم CASCADE عشان نحذف الـ policies اللي معتمدة على الجداول دي
DROP TABLE IF EXISTS public.user_passwords CASCADE;
DROP TABLE IF EXISTS public.student_details CASCADE;
DROP TABLE IF EXISTS public.guardians CASCADE;
DROP TABLE IF EXISTS public.admins CASCADE;
DROP TABLE IF EXISTS public.profiles CASCADE;

-- ============================================
-- 2. تفعيل UUID Extension
-- ============================================

CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- ============================================
-- 3. إنشاء جدول Profiles (معلومات المستخدم الأساسية)
-- ============================================

CREATE TABLE public.profiles (
    id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
    username TEXT UNIQUE,
    first_name TEXT,
    last_name TEXT,
    full_name TEXT,
    display_name TEXT,
    avatar_url TEXT,
    website TEXT,
    email TEXT,
    phone TEXT,
    academic_level TEXT,
    department TEXT,
    user_type TEXT DEFAULT 'student' CHECK (user_type IN ('student', 'teacher', 'parent', 'admin', 'super_admin')),
    is_active BOOLEAN DEFAULT true,
    last_login_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- ============================================
-- 4. إنشاء جدول Admins (المدراء والصلاحيات)
-- ============================================

CREATE TABLE public.admins (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    role TEXT NOT NULL DEFAULT 'viewer' CHECK (role IN ('super_admin', 'admin', 'doctor', 'viewer', 'moderator')),
    permissions JSONB DEFAULT '{}',
    is_active BOOLEAN DEFAULT true,
    created_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW(),
    UNIQUE(user_id)
);

-- ============================================
-- 5. إنشاء جدول Guardians (أولياء الأمور)
-- ============================================

CREATE TABLE public.guardians (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    guardian_number TEXT UNIQUE NOT NULL,
    full_name TEXT NOT NULL,
    phone TEXT,
    email TEXT,
    address TEXT,
    id_number TEXT,
    is_active BOOLEAN DEFAULT true,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- ============================================
-- 6. إنشاء جدول Student Details (تفاصيل الطلاب)
-- ============================================

CREATE TABLE public.student_details (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    student_number TEXT UNIQUE NOT NULL,
    guardian_id UUID REFERENCES public.guardians(id) ON DELETE SET NULL,
    guardian_number TEXT,
    academic_level TEXT,
    department TEXT,
    year TEXT,
    section TEXT,
    enrollment_date DATE,
    graduation_date DATE,
    is_active BOOLEAN DEFAULT true,
    notes TEXT,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW(),
    UNIQUE(user_id),
    UNIQUE(student_number)
);

-- ============================================
-- 7. إنشاء جدول User Passwords (معلومات إضافية للكلمات المرور)
-- ============================================

CREATE TABLE public.user_passwords (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    password_hint TEXT,
    last_changed_at TIMESTAMPTZ DEFAULT NOW(),
    created_at TIMESTAMPTZ DEFAULT NOW(),
    UNIQUE(user_id)
);

-- ============================================
-- 8. تفعيل Row Level Security (RLS)
-- ============================================

ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.admins ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.guardians ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.student_details ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.user_passwords ENABLE ROW LEVEL SECURITY;

-- ============================================
-- 9. سياسات الأمان لجدول Profiles
-- ============================================

-- السماح للمستخدم برؤية بياناته الخاصة
CREATE POLICY "Users can view own profile" ON public.profiles
    FOR SELECT USING (auth.uid() = id);

-- السماح للمستخدم بتحديث بياناته الخاصة
CREATE POLICY "Users can update own profile" ON public.profiles
    FOR UPDATE USING (auth.uid() = id);

-- السماح للأدمن برؤية جميع البيانات
CREATE POLICY "Admins can view all profiles" ON public.profiles
    FOR SELECT USING (
        EXISTS (SELECT 1 FROM public.admins a WHERE a.user_id = auth.uid())
    );

-- السماح للأدمن بتحديث جميع البيانات
CREATE POLICY "Admins can update all profiles" ON public.profiles
    FOR ALL USING (
        EXISTS (SELECT 1 FROM public.admins a WHERE a.user_id = auth.uid())
    );

-- ============================================
-- 10. سياسات الأمان لجدول Admins
-- ============================================

-- الأدمن يرون بياناتهم وبيانات الأدمن الآخرين
CREATE POLICY "Admins can view admin data" ON public.admins
    FOR SELECT USING (
        EXISTS (SELECT 1 FROM public.admins a WHERE a.user_id = auth.uid())
    );

-- السوبر أدمن فقط يمكنه إدارة الأدمن
CREATE POLICY "Only super admins can manage admins" ON public.admins
    FOR ALL USING (
        EXISTS (SELECT 1 FROM public.admins a WHERE a.user_id = auth.uid() AND a.role = 'super_admin')
    );

-- ============================================
-- 11. سياسات الأمان لجدول Guardians
-- ============================================

-- الجميع يمكنه قراءة بيانات أولياء الأمور
CREATE POLICY "Guardians viewable by everyone" ON public.guardians
    FOR SELECT USING (true);

-- الأدمن فقط يمكنه التعديل
CREATE POLICY "Only admins can manage guardians" ON public.guardians
    FOR ALL USING (
        EXISTS (SELECT 1 FROM public.admins a WHERE a.user_id = auth.uid())
    );

-- ============================================
-- 12. سياسات الأمان لجدول Student Details
-- ============================================

-- الطالب يرى بياناته فقط
CREATE POLICY "Students can view own details" ON public.student_details
    FOR SELECT USING (
        auth.uid() = user_id OR 
        EXISTS (SELECT 1 FROM public.admins a WHERE a.user_id = auth.uid())
    );

-- الطالب يمكنه إدخال بياناته الخاصة
CREATE POLICY "Users can insert own student details" ON public.student_details
    FOR INSERT WITH CHECK (auth.uid() = user_id);

-- الطالب يمكنه تحديث بياناته الخاصة
CREATE POLICY "Users can update own student details" ON public.student_details
    FOR UPDATE USING (
        auth.uid() = user_id OR 
        EXISTS (SELECT 1 FROM public.admins a WHERE a.user_id = auth.uid())
    );

-- ============================================
-- 13. سياسات الأمان لجدول User Passwords
-- ============================================

-- المستخدم يرى بياناته فقط
CREATE POLICY "Users can view own password info" ON public.user_passwords
    FOR SELECT USING (auth.uid() = user_id);

-- المستخدم يدير بياناته فقط
CREATE POLICY "Users can manage own password info" ON public.user_passwords
    FOR ALL USING (auth.uid() = user_id);

-- ============================================
-- 14. الـ Functions (الدوال المساعدة)
-- ============================================

-- دالة لتحديث updated_at تلقائياً (مش بننشئها من جديد لأنها موجودة وجداول تانية بتستخدمها)
-- CREATE OR REPLACE FUNCTION public.update_updated_at_column()
-- RETURNS TRIGGER AS $$
-- BEGIN
--     NEW.updated_at = NOW();
--     RETURN NEW;
-- END;
-- $$ LANGUAGE plpgsql;
-- ملاحظة: الفنكشن update_updated_at_column() موجودة بالفعل ومستخدمة في جداول تانية

-- دالة للتحقق من وجود رقم الطالب
CREATE OR REPLACE FUNCTION public.check_student_number_exists(p_student_number TEXT)
RETURNS BOOLEAN AS $$
BEGIN
    RETURN EXISTS (
        SELECT 1 FROM public.student_details 
        WHERE student_number = p_student_number
    );
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- دالة للتحقق من وجود رقم ولي الأمر
CREATE OR REPLACE FUNCTION public.check_guardian_number_exists(p_guardian_number TEXT)
RETURNS BOOLEAN AS $$
BEGIN
    RETURN EXISTS (
        SELECT 1 FROM public.guardians 
        WHERE guardian_number = p_guardian_number
    );
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- دالة لإنشاء guardian جديد
CREATE OR REPLACE FUNCTION public.create_guardian_if_not_exists(
    p_guardian_number TEXT,
    p_full_name TEXT DEFAULT NULL
)
RETURNS UUID AS $$
DECLARE
    v_guardian_id UUID;
BEGIN
    SELECT id INTO v_guardian_id 
    FROM public.guardians 
    WHERE guardian_number = p_guardian_number;
    
    IF v_guardian_id IS NULL THEN
        INSERT INTO public.guardians (guardian_number, full_name)
        VALUES (p_guardian_number, p_full_name)
        RETURNING id INTO v_guardian_id;
    END IF;
    
    RETURN v_guardian_id;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- دالة لإنشاء بروفايل طالب كامل
CREATE OR REPLACE FUNCTION public.create_student_profile(
    p_user_id UUID,
    p_student_number TEXT,
    p_guardian_number TEXT,
    p_first_name TEXT,
    p_last_name TEXT,
    p_academic_level TEXT DEFAULT NULL,
    p_department TEXT DEFAULT NULL
)
RETURNS UUID AS $$
DECLARE
    v_guardian_id UUID;
    v_student_detail_id UUID;
BEGIN
    -- التحقق من عدم وجود رقم الطالب مسبقاً
    IF public.check_student_number_exists(p_student_number) THEN
        RAISE EXCEPTION 'رقم الطالب % مستخدم بالفعل', p_student_number;
    END IF;
    
    -- إنشاء أو الحصول على Guardian
    v_guardian_id := public.create_guardian_if_not_exists(p_guardian_number);
    
    -- إنشاء student_details
    INSERT INTO public.student_details (
        user_id, student_number, guardian_id, guardian_number, 
        academic_level, department
    ) VALUES (
        p_user_id, p_student_number, v_guardian_id, p_guardian_number,
        p_academic_level, p_department
    )
    RETURNING id INTO v_student_detail_id;
    
    -- تحديث profiles بالاسم المنفصل
    UPDATE public.profiles 
    SET first_name = p_first_name,
        last_name = p_last_name,
        full_name = p_first_name || ' ' || p_last_name,
        updated_at = NOW()
    WHERE id = p_user_id;
    
    RETURN v_student_detail_id;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- دالة لإنشاء بروفايل تلقائياً عند تسجيل مستخدم جديد
-- ⚠️ الفنكشن دي موجودة بالفعل ومربوطة بـ trigger on_auth_user_created على auth.users
-- CREATE OR REPLACE FUNCTION public.handle_new_user()
-- RETURNS TRIGGER AS $$
-- BEGIN
--     INSERT INTO public.profiles (id, email, full_name, avatar_url)
--     VALUES (
--         NEW.id,
--         NEW.email,
--         COALESCE(NEW.raw_user_meta_data->>'full_name', NEW.raw_user_meta_data->>'name', NEW.email),
--         NEW.raw_user_meta_data->>'avatar_url'
--     );
--     RETURN NEW;
-- END;
-- $$ LANGUAGE plpgsql SECURITY DEFINER;

-- ============================================
-- 15. الـ Triggers (المحفزات)
-- ============================================

-- تحديث تلقائي لـ updated_at
CREATE TRIGGER update_profiles_updated_at
    BEFORE UPDATE ON public.profiles
    FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

CREATE TRIGGER update_admins_updated_at
    BEFORE UPDATE ON public.admins
    FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

CREATE TRIGGER update_guardians_updated_at
    BEFORE UPDATE ON public.guardians
    FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

CREATE TRIGGER update_student_details_updated_at
    BEFORE UPDATE ON public.student_details
    FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

-- ============================================
-- 16. الـ Indexes (الفهارس للأداء)
-- ============================================

-- Profiles indexes
CREATE INDEX idx_profiles_username ON public.profiles(username);
CREATE INDEX idx_profiles_email ON public.profiles(email);
CREATE INDEX idx_profiles_user_type ON public.profiles(user_type);
CREATE INDEX idx_profiles_academic_level ON public.profiles(academic_level);
CREATE INDEX idx_profiles_department ON public.profiles(department);
CREATE INDEX idx_profiles_first_name ON public.profiles(first_name);
CREATE INDEX idx_profiles_last_name ON public.profiles(last_name);

-- Admins indexes
CREATE INDEX idx_admins_user_id ON public.admins(user_id);
CREATE INDEX idx_admins_role ON public.admins(role);
CREATE INDEX idx_admins_is_active ON public.admins(is_active);

-- Guardians indexes
CREATE INDEX idx_guardians_number ON public.guardians(guardian_number);
CREATE INDEX idx_guardians_phone ON public.guardians(phone);
CREATE INDEX idx_guardians_email ON public.guardians(email);

-- Student Details indexes
CREATE INDEX idx_student_details_user_id ON public.student_details(user_id);
CREATE INDEX idx_student_details_student_number ON public.student_details(student_number);
CREATE INDEX idx_student_details_guardian_id ON public.student_details(guardian_id);
CREATE INDEX idx_student_details_guardian_number ON public.student_details(guardian_number);
CREATE INDEX idx_student_details_academic_level ON public.student_details(academic_level);

-- User Passwords indexes
CREATE INDEX idx_user_passwords_user_id ON public.user_passwords(user_id);

-- ============================================
-- 17. الـ Views (المناظير للاستعلام السريع)
-- ============================================

-- View: بيانات الطالب الكاملة
CREATE OR REPLACE VIEW public.student_full_profiles AS
SELECT 
    p.id AS user_id,
    p.username,
    p.first_name,
    p.last_name,
    p.full_name,
    p.display_name,
    p.email,
    p.phone,
    p.avatar_url,
    p.academic_level,
    p.department,
    p.user_type,
    p.is_active,
    p.last_login_at,
    p.created_at AS profile_created_at,
    p.updated_at AS profile_updated_at,
    sd.id AS student_detail_id,
    sd.student_number,
    sd.guardian_number,
    sd.year,
    sd.section,
    sd.enrollment_date,
    sd.graduation_date,
    sd.notes AS student_notes,
    g.full_name AS guardian_name,
    g.phone AS guardian_phone,
    g.email AS guardian_email,
    g.address AS guardian_address,
    sd.created_at AS registration_date
FROM public.profiles p
LEFT JOIN public.student_details sd ON p.id = sd.user_id
LEFT JOIN public.guardians g ON sd.guardian_id = g.id;

-- View: قائمة الطلاب للأدمن
CREATE OR REPLACE VIEW public.admin_students_list AS
SELECT 
    sd.user_id,
    sd.student_number,
    p.username,
    p.email,
    p.first_name,
    p.last_name,
    p.full_name,
    p.phone,
    sd.guardian_number,
    g.full_name AS guardian_name,
    g.phone AS guardian_phone,
    p.academic_level,
    p.department,
    sd.year,
    sd.section,
    sd.enrollment_date,
    sd.is_active AS student_active,
    sd.created_at AS registration_date,
    sd.updated_at AS last_updated
FROM public.student_details sd
JOIN public.profiles p ON sd.user_id = p.id
LEFT JOIN public.guardians g ON sd.guardian_id = g.id;

-- View: قائمة الأدمن
CREATE OR REPLACE VIEW public.admin_users_list AS
SELECT 
    a.id AS admin_id,
    a.user_id,
    a.role,
    a.permissions,
    a.is_active AS admin_active,
    a.created_at AS admin_created_at,
    p.username,
    p.email,
    p.first_name,
    p.last_name,
    p.full_name,
    p.phone,
    p.avatar_url,
    p.last_login_at
FROM public.admins a
JOIN public.profiles p ON a.user_id = p.id;

-- ============================================
-- 18. Seed Data (بيانات أولية اختيارية)
-- ============================================

/*
-- مثال: إضافة أول سوبر أدمن (قم بتشغيل هذا بعد إنشاء المستخدم في auth.users)
-- استبدل 'user-uuid-here' بـ UUID المستخدم الفعلي

INSERT INTO public.admins (user_id, role, permissions, is_active, created_by)
VALUES (
    'user-uuid-here',  -- استبدل هذا بـ UUID من auth.users
    'super_admin',
    '{"all": true}'::jsonb,
    true,
    NULL
);
*/

-- ============================================
-- ✅ انتهاء إنشاء الجداول بنجاح!
-- ============================================

/*
📝 ملاحظات هامة:

1. هذا الملف يستخدم Supabase Auth المدمج (auth.users)
   - لا تقم بإنشاء جدول users منفصل
   - استخدم auth.users للمصادقة

2. لتسجيل مستخدم جديد:
   - استخدم supabase.auth.signUp() في الكود
   - سيتم إنشاء البروفايل تلقائياً (إذا فعلت الـ trigger على auth.users)

3. لإنشاء بروفايل طالب كامل بعد التسجيل:
   SELECT public.create_student_profile(
       'user-uuid-here',
       'STU-2024-001',
       'GUA-2024-001',
       'أحمد',
       'محمد',
       'ثالثة ثانوي',
       'علمي'
   );

4. للتحقق من بيانات الطالب:
   SELECT * FROM public.student_full_profiles WHERE user_id = 'user-uuid-here';

5. لإنشاء سوبر أدمن:
   - أنشئ المستخدم أولاً في auth.users
   - ثم أضفه في جدول admins مع role = 'super_admin'
*/
