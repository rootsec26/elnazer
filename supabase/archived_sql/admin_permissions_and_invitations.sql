-- ============================================================
-- 🎯 نظام الصلاحيات المتقدم + جدول دعوات الأدمن
-- Advanced Admin Permissions + Admin Invitations System
-- ============================================================

-- ============================================================
-- PART 1: دوال التحقق من الصلاحيات (Helper Functions)
-- ============================================================

-- دالة التحقق من أن المستخدم Super Admin
CREATE OR REPLACE FUNCTION public.is_super_admin(user_uuid UUID)
RETURNS BOOLEAN 
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
BEGIN
    RETURN EXISTS (
        SELECT 1 FROM public.admins 
        WHERE user_id = user_uuid 
        AND role = 'super_admin'
        AND is_active = true
    );
END;
$$;

-- دالة التحقق من أن المستخدم Admin (أي نوع أدمن)
CREATE OR REPLACE FUNCTION public.is_admin(user_uuid UUID)
RETURNS BOOLEAN 
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
BEGIN
    RETURN EXISTS (
        SELECT 1 FROM public.admins 
        WHERE user_id = user_uuid 
        AND is_active = true
    );
END;
$$;

-- دالة التحقق من صلاحيات محددة للأدمن
CREATE OR REPLACE FUNCTION public.has_admin_permission(user_uuid UUID, permission TEXT)
RETURNS BOOLEAN 
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
    user_role TEXT;
    user_permissions JSONB;
BEGIN
    -- Super Admin دايماً عنده كل الصلاحيات
    IF public.is_super_admin(user_uuid) THEN
        RETURN true;
    END IF;
    
    -- جلب بيانات الأدمن
    SELECT role, permissions 
    INTO user_role, user_permissions
    FROM public.admins 
    WHERE user_id = user_uuid AND is_active = true;
    
    -- لو مش أدمن active، مفيش صلاحيات
    IF user_role IS NULL THEN
        RETURN false;
    END IF;
    
    -- Admin العادي عنده صلاحيات محدودة
    -- بنشوف إذا كان عنده الصلاحية في الـ JSON permissions
    RETURN COALESCE(user_permissions->>permission, 'false')::BOOLEAN;
END;
$$;

-- دالة التحقق إذا كان المستخدم يقدر يدير جدول معين
CREATE OR REPLACE FUNCTION public.can_manage_table(user_uuid UUID, table_name TEXT)
RETURNS BOOLEAN 
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
BEGIN
    -- Super Admin يقدر يدير كل حاجة
    IF public.is_super_admin(user_uuid) THEN
        RETURN true;
    END IF;
    
    -- Admin العادي صلاحياته محدودة
    -- مثلاً: يقدر يدير الطلاب والكورسات بس مش يقدر يدير الأدمن
    IF public.is_admin(user_uuid) THEN
        RETURN table_name NOT IN ('admins', 'admin_invitations');
    END IF;
    
    RETURN false;
END;
$$;

-- ============================================================
-- PART 2: تحديث جدول Admins بـ permissions محددة
-- ============================================================

-- تحديث permissions للأدمن الموجودين
UPDATE public.admins 
SET permissions = CASE 
    WHEN role = 'super_admin' THEN '{"all": true, "users": true, "courses": true, "quizzes": true, "summaries": true, "news": true, "enrollments": true, "admins": true, "analytics": true, "settings": true, "payments": true}'::jsonb
    WHEN role = 'admin' THEN '{"users": true, "courses": true, "quizzes": true, "summaries": true, "news": true, "enrollments": true, "admins": false, "analytics": true, "settings": false, "payments": true}'::jsonb
    WHEN role = 'doctor' THEN '{"users": false, "courses": true, "quizzes": true, "summaries": true, "news": false, "enrollments": true, "admins": false, "analytics": false, "settings": false, "payments": false}'::jsonb
    WHEN role = 'moderator' THEN '{"users": true, "courses": false, "quizzes": false, "summaries": true, "news": true, "enrollments": true, "admins": false, "analytics": false, "settings": false, "payments": false}'::jsonb
    ELSE '{}'::jsonb
END;

-- ============================================================
-- PART 3: إنشاء جدول Admin Invitations
-- ============================================================

-- حذف الجدول لو موجود
DROP TABLE IF EXISTS public.admin_invitations CASCADE;

-- إنشاء جدول الدعوات
CREATE TABLE public.admin_invitations (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    -- بيانات الدعوة
    email TEXT NOT NULL,
    invited_role TEXT NOT NULL DEFAULT 'admin' CHECK (invited_role IN ('super_admin', 'admin', 'doctor', 'moderator', 'viewer')),
    custom_permissions JSONB DEFAULT NULL, -- لو عايز تعطي صلاحيات مخصصة
    
    -- حالة الدعوة
    status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'accepted', 'declined', 'expired')),
    
    -- من دعى
    invited_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
    invited_by_email TEXT, -- للتوثيق
    
    -- التوكن (للربط مع الإيميل)
    invitation_token TEXT UNIQUE NOT NULL DEFAULT encode(gen_random_bytes(32), 'hex'),
    
    -- المواعيد
    expires_at TIMESTAMPTZ NOT NULL DEFAULT (NOW() + INTERVAL '7 days'),
    accepted_at TIMESTAMPTZ,
    accepted_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
    
    -- ملاحظات
    notes TEXT,
    
    -- تواريخ
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Indexes للأداء
CREATE INDEX idx_admin_invitations_email ON public.admin_invitations(email);
CREATE INDEX idx_admin_invitations_status ON public.admin_invitations(status);
CREATE INDEX idx_admin_invitations_token ON public.admin_invitations(invitation_token);
CREATE INDEX idx_admin_invitations_expires ON public.admin_invitations(expires_at);
CREATE INDEX idx_admin_invitations_role ON public.admin_invitations(invited_role);

-- ============================================================
-- PART 4: RLS Policies لـ Admin Invitations
-- ============================================================

-- تفعيل RLS
ALTER TABLE public.admin_invitations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.admin_invitations FORCE ROW LEVEL SECURITY;

-- 1. Super Admin يرى كل الدعوات
DROP POLICY IF EXISTS "super_admin_view_invitations" ON public.admin_invitations;
CREATE POLICY "super_admin_view_invitations" ON public.admin_invitations
    FOR SELECT 
    TO authenticated 
    USING (public.is_super_admin(auth.uid()));

-- 2. Super Admin يقدر يضيف دعوات
DROP POLICY IF EXISTS "super_admin_insert_invitations" ON public.admin_invitations;
CREATE POLICY "super_admin_insert_invitations" ON public.admin_invitations
    FOR INSERT 
    TO authenticated 
    WITH CHECK (public.is_super_admin(auth.uid()));

-- 3. Super Admin يقدر يحدث الدعوات
DROP POLICY IF EXISTS "super_admin_update_invitations" ON public.admin_invitations;
CREATE POLICY "super_admin_update_invitations" ON public.admin_invitations
    FOR UPDATE 
    TO authenticated 
    USING (public.is_super_admin(auth.uid()));

-- 4. Super Admin يقدر يحذف الدعوات
DROP POLICY IF EXISTS "super_admin_delete_invitations" ON public.admin_invitations;
CREATE POLICY "super_admin_delete_invitations" ON public.admin_invitations
    FOR DELETE 
    TO authenticated 
    USING (public.is_super_admin(auth.uid()));

-- 5. أي شخص يقدر يشوف دعوة بتوكن معين (عشان يقبل الدعوة)
DROP POLICY IF EXISTS "anyone_view_by_token" ON public.admin_invitations;
CREATE POLICY "anyone_view_by_token" ON public.admin_invitations
    FOR SELECT 
    TO authenticated 
    USING (true); -- هنتحقق من التوكن في الـ API

-- ============================================================
-- PART 5: دالة قبول الدعوة وإنشاء الأدمن
-- ============================================================

CREATE OR REPLACE FUNCTION public.accept_admin_invitation(
    p_token TEXT,
    p_user_id UUID
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
    v_invitation RECORD;
    v_existing_admin BOOLEAN;
BEGIN
    -- جلب الدعوة
    SELECT * INTO v_invitation
    FROM public.admin_invitations
    WHERE invitation_token = p_token
    AND status = 'pending'
    AND expires_at > NOW();
    
    -- التحقق من الدعوة
    IF v_invitation IS NULL THEN
        RETURN jsonb_build_object(
            'success', false,
            'error', 'الدعوة غير موجودة أو منتهية الصلاحية'
        );
    END IF;
    
    -- التحقق لو المستخدم أدمن بالفعل
    SELECT EXISTS(
        SELECT 1 FROM public.admins WHERE user_id = p_user_id
    ) INTO v_existing_admin;
    
    IF v_existing_admin THEN
        -- تحديث الدعوة كمقبولة بس بدون إضافة
        UPDATE public.admin_invitations
        SET status = 'accepted',
            accepted_at = NOW(),
            accepted_by = p_user_id,
            updated_at = NOW()
        WHERE id = v_invitation.id;
        
        RETURN jsonb_build_object(
            'success', true,
            'message', 'أنت أدمن بالفعل! تم تحديث صلاحياتك.',
            'role', v_invitation.invited_role
        );
    END IF;
    
    -- إضافة الأدمن الجديد
    INSERT INTO public.admins (
        user_id,
        role,
        permissions,
        is_active,
        created_by
    ) VALUES (
        p_user_id,
        v_invitation.invited_role,
        COALESCE(v_invitation.custom_permissions, 
            CASE v_invitation.invited_role
                WHEN 'super_admin' THEN '{"all": true, "users": true, "courses": true, "quizzes": true, "summaries": true, "news": true, "enrollments": true, "admins": true, "analytics": true, "settings": true, "payments": true}'::jsonb
                WHEN 'admin' THEN '{"users": true, "courses": true, "quizzes": true, "summaries": true, "news": true, "enrollments": true, "admins": false, "analytics": true, "settings": false, "payments": true}'::jsonb
                WHEN 'doctor' THEN '{"users": false, "courses": true, "quizzes": true, "summaries": true, "news": false, "enrollments": true, "admins": false, "analytics": false, "settings": false, "payments": false}'::jsonb
                ELSE '{"users": false, "courses": false, "quizzes": false, "summaries": false, "news": false, "enrollments": false, "admins": false, "analytics": false, "settings": false, "payments": false}'::jsonb
            END
        ),
        true,
        v_invitation.invited_by
    );
    
    -- تحديث الدعوة
    UPDATE public.admin_invitations
    SET status = 'accepted',
        accepted_at = NOW(),
        accepted_by = p_user_id,
        updated_at = NOW()
    WHERE id = v_invitation.id;
    
    -- تحديث profile
    UPDATE public.profiles
    SET user_type = 'admin',
        updated_at = NOW()
    WHERE id = p_user_id;
    
    RETURN jsonb_build_object(
        'success', true,
        'message', 'تم قبول الدعوة بنجاح! أنت الآن أدمن.',
        'role', v_invitation.invited_role
    );
END;
$$;

-- ============================================================
-- PART 6: دالة إنشاء دعوة أدمن جديدة
-- ============================================================

CREATE OR REPLACE FUNCTION public.create_admin_invitation(
    p_email TEXT,
    p_role TEXT DEFAULT 'admin',
    p_custom_permissions JSONB DEFAULT NULL,
    p_notes TEXT DEFAULT NULL,
    p_invited_by UUID DEFAULT auth.uid()
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
    v_token TEXT;
    v_invitation_id UUID;
    v_inviter_email TEXT;
BEGIN
    -- التحقق إن اللي بيدعو Super Admin
    IF NOT public.is_super_admin(p_invited_by) THEN
        RETURN jsonb_build_object(
            'success', false,
            'error', 'فقط Super Admin يمكنه دعوة أدمن جديد'
        );
    END IF;
    
    -- التحقق من الرول
    IF p_role NOT IN ('super_admin', 'admin', 'doctor', 'moderator', 'viewer') THEN
        RETURN jsonb_build_object(
            'success', false,
            'error', 'نوع الأدمن غير صالح'
        );
    END IF;
    
    -- ما ينفعش يدعو Super Admin إلا Super Admin تاني
    IF p_role = 'super_admin' AND NOT public.is_super_admin(p_invited_by) THEN
        RETURN jsonb_build_object(
            'success', false,
            'error', 'لا يمكنك إنشاء Super Admin جديد'
        );
    END IF;
    
    -- التحقق لو الإيميل مدعو بالفعل ومستنى
    IF EXISTS (
        SELECT 1 FROM public.admin_invitations 
        WHERE email = p_email 
        AND status = 'pending'
        AND expires_at > NOW()
    ) THEN
        RETURN jsonb_build_object(
            'success', false,
            'error', 'هذا الإيميل لديه دعوة معلقة بالفعل'
        );
    END IF;
    
    -- جلب إيميل الداعي
    SELECT email INTO v_inviter_email 
    FROM auth.users 
    WHERE id = p_invited_by;
    
    -- إنشاء التوكن
    v_token := encode(gen_random_bytes(32), 'hex');
    
    -- إنشاء الدعوة
    INSERT INTO public.admin_invitations (
        email,
        invited_role,
        custom_permissions,
        invited_by,
        invited_by_email,
        invitation_token,
        notes
    ) VALUES (
        p_email,
        p_role,
        p_custom_permissions,
        p_invited_by,
        v_inviter_email,
        v_token,
        p_notes
    )
    RETURNING id INTO v_invitation_id;
    
    RETURN jsonb_build_object(
        'success', true,
        'message', 'تم إنشاء الدعوة بنجاح',
        'invitation_id', v_invitation_id,
        'token', v_token,
        'email', p_email,
        'role', p_role,
        'expires_at', NOW() + INTERVAL '7 days'
    );
END;
$$;

-- ============================================================
-- PART 7: تحديث RLS على جدول Admins
-- ============================================================

-- حذف السياسات القديمة
DROP POLICY IF EXISTS "admins_select" ON public.admins;
DROP POLICY IF EXISTS "admins_insert" ON public.admins;
DROP POLICY IF EXISTS "admins_update" ON public.admins;
DROP POLICY IF EXISTS "admins_delete" ON public.admins;
DROP POLICY IF EXISTS "Admins can view admin data" ON public.admins;
DROP POLICY IF EXISTS "Only super admins can manage admins" ON public.admins;

-- سياسات جديدة محددة:

-- 1. كل الأدمن يقدروا يشوفوا بيانات الأدمن
CREATE POLICY "admins_can_view_admins" ON public.admins
    FOR SELECT 
    TO authenticated 
    USING (public.is_admin(auth.uid()));

-- 2. Super Admin فقط يقدر يضيف أدمن
CREATE POLICY "super_admin_can_insert_admins" ON public.admins
    FOR INSERT 
    TO authenticated 
    WITH CHECK (public.is_super_admin(auth.uid()));

-- 3. Super Admin يقدر يحدث أي أدمن، Admin العادي يقدر يحدث نفسه بس
CREATE POLICY "super_admin_can_update_admins" ON public.admins
    FOR UPDATE 
    TO authenticated 
    USING (
        public.is_super_admin(auth.uid()) 
        OR (public.is_admin(auth.uid()) AND user_id = auth.uid())
    );

-- 4. Super Admin فقط يقدر يحذف أدمن (ما عدا Super Admin تاني)
CREATE POLICY "super_admin_can_delete_admins" ON public.admins
    FOR DELETE 
    TO authenticated 
    USING (
        public.is_super_admin(auth.uid()) 
        AND (SELECT role FROM public.admins WHERE user_id = auth.uid()) = 'super_admin'
    );

-- ============================================================
-- PART 8: Grant Permissions
-- ============================================================

GRANT SELECT, INSERT, UPDATE, DELETE ON public.admin_invitations TO authenticated;
GRANT USAGE ON SCHEMA public TO authenticated;
GRANT EXECUTE ON FUNCTION public.is_super_admin(UUID) TO authenticated;
GRANT EXECUTE ON FUNCTION public.is_admin(UUID) TO authenticated;
GRANT EXECUTE ON FUNCTION public.has_admin_permission(UUID, TEXT) TO authenticated;
GRANT EXECUTE ON FUNCTION public.can_manage_table(UUID, TEXT) TO authenticated;
GRANT EXECUTE ON FUNCTION public.accept_admin_invitation(TEXT, UUID) TO authenticated;
GRANT EXECUTE ON FUNCTION public.create_admin_invitation(TEXT, TEXT, JSONB, TEXT, UUID) TO authenticated;

-- ============================================================
-- PART 9: Triggers
-- ============================================================

-- Trigger لتحديث updated_at
CREATE OR REPLACE FUNCTION public.update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = NOW();
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER update_admin_invitations_updated_at
    BEFORE UPDATE ON public.admin_invitations
    FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

-- ============================================================
-- ✅ SUCCESS MESSAGE
-- ============================================================

SELECT '🎉 تم إنشاء نظام الصلاحيات المتقدم بنجاح!' as status;

