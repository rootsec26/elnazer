-- ============================================================
-- 🔧 FINAL FIX: Admin Students View (Working Version)
-- ============================================================

-- ============================================================
-- PART 1: Fix Profiles Table (Add missing columns if not exist)
-- ============================================================

-- Add display_name if not exists
DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM information_schema.columns 
        WHERE table_name = 'profiles' AND column_name = 'display_name'
    ) THEN
        ALTER TABLE public.profiles ADD COLUMN display_name TEXT;
    END IF;
END $$;

-- Add website if not exists
DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM information_schema.columns 
        WHERE table_name = 'profiles' AND column_name = 'website'
    ) THEN
        ALTER TABLE public.profiles ADD COLUMN website TEXT;
    END IF;
END $$;

-- Add last_login_at if not exists
DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM information_schema.columns 
        WHERE table_name = 'profiles' AND column_name = 'last_login_at'
    ) THEN
        ALTER TABLE public.profiles ADD COLUMN last_login_at TIMESTAMPTZ;
    END IF;
END $$;

-- ============================================================
-- PART 2: Create Student Tables
-- ============================================================

-- Guardians Table
CREATE TABLE IF NOT EXISTS public.guardians (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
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

-- Student Details Table
CREATE TABLE IF NOT EXISTS public.student_details (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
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
    UNIQUE(user_id)
);

-- ============================================================
-- PART 3: Create Views (SIMPLIFIED - Without display_name)
-- ============================================================

-- View 1: Student Full Profiles (Simple - Safe Version)
CREATE OR REPLACE VIEW public.student_full_profiles AS
SELECT 
    p.id AS user_id,
    p.username,
    p.first_name,
    p.last_name,
    p.full_name,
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
LEFT JOIN public.guardians g ON sd.guardian_id = g.id
WHERE p.user_type = 'student' OR sd.id IS NOT NULL;

-- View 2: Admin Students List (Simple Version)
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
LEFT JOIN public.guardians g ON sd.guardian_id = g.id
ORDER BY sd.created_at DESC;

-- View 3: All Users for Admin
CREATE OR REPLACE VIEW public.admin_all_users_view AS
SELECT 
    au.id as user_id,
    au.email,
    au.created_at as signup_date,
    au.last_sign_in_at,
    COALESCE(p.full_name, au.raw_user_meta_data->>'full_name', 'Unknown') as full_name,
    COALESCE(p.user_type, 'student') as user_type,
    sd.student_number,
    sd.guardian_number,
    g.full_name as guardian_name,
    g.phone as guardian_phone,
    sd.year,
    sd.academic_level,
    sd.department,
    sd.is_active as is_student_active,
    CASE 
        WHEN a.role IS NOT NULL THEN a.role
        ELSE 'user'
    END as admin_role,
    COALESCE(a.is_active, false) as is_admin
FROM auth.users au
LEFT JOIN public.profiles p ON au.id = p.id
LEFT JOIN public.student_details sd ON au.id = sd.user_id
LEFT JOIN public.guardians g ON sd.guardian_id = g.id
LEFT JOIN public.admins a ON au.id = a.user_id
ORDER BY au.created_at DESC;

-- ============================================================
-- PART 4: Enable RLS
-- ============================================================

ALTER TABLE public.student_details ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.guardians ENABLE ROW LEVEL SECURITY;

-- Simple RLS Policies
CREATE POLICY "admin_view_students" ON public.student_details
    FOR SELECT TO authenticated 
    USING (public.is_admin(auth.uid()) OR auth.uid() = user_id);

CREATE POLICY "admin_manage_students" ON public.student_details
    FOR ALL TO authenticated 
    USING (public.is_admin(auth.uid()));

CREATE POLICY "admin_view_guardians" ON public.guardians
    FOR SELECT TO authenticated 
    USING (public.is_admin(auth.uid()));

CREATE POLICY "admin_manage_guardians" ON public.guardians
    FOR ALL TO authenticated 
    USING (public.is_admin(auth.uid()));

-- ============================================================
-- PART 5: Helper Functions
-- ============================================================

CREATE OR REPLACE FUNCTION public.check_student_number_exists(p_student_number TEXT)
RETURNS BOOLEAN AS $$
BEGIN
    RETURN EXISTS (
        SELECT 1 FROM public.student_details 
        WHERE student_number = p_student_number
    );
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

CREATE OR REPLACE FUNCTION public.create_guardian_if_not_exists(
    p_guardian_number TEXT,
    p_full_name TEXT DEFAULT NULL
)
RETURNS UUID AS $$
DECLARE
    v_guardian_id UUID;
BEGIN
    SELECT id INTO v_guardian_id FROM public.guardians WHERE guardian_number = p_guardian_number;
    IF v_guardian_id IS NULL THEN
        INSERT INTO public.guardians (guardian_number, full_name)
        VALUES (p_guardian_number, p_full_name)
        RETURNING id INTO v_guardian_id;
    END IF;
    RETURN v_guardian_id;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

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
    IF public.check_student_number_exists(p_student_number) THEN
        RAISE EXCEPTION 'Student number % already exists', p_student_number;
    END IF;
    
    v_guardian_id := public.create_guardian_if_not_exists(p_guardian_number);
    
    INSERT INTO public.student_details (
        user_id, student_number, guardian_id, guardian_number, 
        academic_level, department
    ) VALUES (
        p_user_id, p_student_number, v_guardian_id, p_guardian_number,
        p_academic_level, p_department
    )
    RETURNING id INTO v_student_detail_id;
    
    UPDATE public.profiles 
    SET first_name = p_first_name,
        last_name = p_last_name,
        full_name = p_first_name || ' ' || p_last_name,
        updated_at = NOW()
    WHERE id = p_user_id;
    
    RETURN v_student_detail_id;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- ============================================================
-- PART 6: Verify
-- ============================================================

SELECT '✅ FIX APPLIED SUCCESSFULLY!' as status;

SELECT 
    'student_details' as table_name,
    EXISTS (SELECT 1 FROM information_schema.tables WHERE table_schema = 'public' AND table_name = 'student_details') as exists
UNION ALL
SELECT 
    'guardians',
    EXISTS (SELECT 1 FROM information_schema.tables WHERE table_schema = 'public' AND table_name = 'guardians')
UNION ALL
SELECT 
    'student_full_profiles (view)',
    EXISTS (SELECT 1 FROM information_schema.views WHERE table_schema = 'public' AND table_name = 'student_full_profiles');

-- Show sample data count
SELECT 
    'Students: ' || COUNT(*)::TEXT as count
FROM public.student_details
UNION ALL
SELECT 
    'Guardians: ' || COUNT(*)::TEXT 
FROM public.guardians;

