-- ==========================================
-- Create Admins Table - جدول الأدمنز
-- ==========================================

-- 1. Create the table
CREATE TABLE IF NOT EXISTS public.admins (
    id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
    user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    role TEXT NOT NULL DEFAULT 'admin' CHECK (role IN ('super_admin', 'admin', 'doctor', 'viewer')),
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    UNIQUE(user_id)
);

-- 2. Enable RLS
ALTER TABLE public.admins ENABLE ROW LEVEL SECURITY;

-- 3. Create indexes
CREATE INDEX IF NOT EXISTS idx_admins_user_id ON public.admins(user_id);
CREATE INDEX IF NOT EXISTS idx_admins_role ON public.admins(role);

-- 4. RLS Policies

-- Super Admin can do everything
CREATE POLICY "Super Admin full access" ON public.admins
    FOR ALL
    TO authenticated
    USING (EXISTS (SELECT 1 FROM public.admins WHERE user_id = auth.uid() AND role = 'super_admin'));

-- Users can view their own admin record
CREATE POLICY "Users can view own admin record" ON public.admins
    FOR SELECT
    TO authenticated
    USING (user_id = auth.uid());

-- 5. Grant permissions
GRANT ALL ON public.admins TO authenticated;

-- ==========================================
-- VIEW: Admin List (easy viewing)
-- ==========================================
DROP VIEW IF EXISTS public.admin_list_view;
CREATE VIEW public.admin_list_view AS
SELECT 
    a.id,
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

GRANT SELECT ON public.admin_list_view TO authenticated;

-- ==========================================
-- FUNCTIONS for Super Admin
-- ==========================================

-- Function: Add/Update Admin
CREATE OR REPLACE FUNCTION public.add_admin_by_super_admin(
    p_email TEXT,
    p_role TEXT DEFAULT 'admin'
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
    v_user_id UUID;
BEGIN
    -- Check if caller is super_admin
    IF NOT EXISTS (
        SELECT 1 FROM public.admins 
        WHERE user_id = auth.uid() AND role = 'super_admin'
    ) THEN
        RETURN jsonb_build_object('success', false, 'error', 'Only Super Admin');
    END IF;

    -- Validate role
    IF p_role NOT IN ('admin', 'super_admin', 'doctor', 'viewer') THEN
        RETURN jsonb_build_object('success', false, 'error', 'Invalid role');
    END IF;

    -- Find user
    SELECT id INTO v_user_id FROM auth.users WHERE email = p_email;
    IF v_user_id IS NULL THEN
        RETURN jsonb_build_object('success', false, 'error', 'User not found');
    END IF;

    -- Insert or update
    INSERT INTO public.admins (user_id, role, created_at, updated_at)
    VALUES (v_user_id, p_role, NOW(), NOW())
    ON CONFLICT (user_id) DO UPDATE SET
        role = p_role,
        updated_at = NOW();

    -- Update metadata
    UPDATE auth.users 
    SET raw_user_meta_data = COALESCE(raw_user_meta_data, '{}'::jsonb) || 
        jsonb_build_object('is_admin', true, 'admin_role', p_role)
    WHERE id = v_user_id;

    RETURN jsonb_build_object('success', true, 'message', 'Role set to ' || p_role);
END;
$$;

-- Function: Remove Admin
CREATE OR REPLACE FUNCTION public.remove_admin_by_super_admin(p_user_id UUID)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
BEGIN
    IF NOT EXISTS (SELECT 1 FROM public.admins WHERE user_id = auth.uid() AND role = 'super_admin') THEN
        RETURN jsonb_build_object('success', false, 'error', 'Only Super Admin');
    END IF;
    
    IF p_user_id = auth.uid() THEN
        RETURN jsonb_build_object('success', false, 'error', 'Cannot remove yourself');
    END IF;

    DELETE FROM public.admins WHERE user_id = p_user_id;
    
    RETURN jsonb_build_object('success', true, 'message', 'Admin removed');
END;
$$;

-- Grant function permissions
GRANT EXECUTE ON FUNCTION public.add_admin_by_super_admin TO authenticated;
GRANT EXECUTE ON FUNCTION public.remove_admin_by_super_admin TO authenticated;

-- ==========================================
-- DONE!
-- ==========================================
SELECT 'Admins table created successfully!' as status;

-- Show current admins (if any)
SELECT * FROM public.admin_list_view;
