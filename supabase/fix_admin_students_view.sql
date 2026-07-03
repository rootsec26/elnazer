-- ============================================================
-- 🔧 FIX: Admin Students View + Student Tables
-- ============================================================

-- ============================================================
-- PART 1: Create Missing Tables (if not exist)
-- ============================================================

-- 1. Student Details Table
CREATE TABLE IF NOT EXISTS public.student_details (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    student_number TEXT UNIQUE NOT NULL,
    guardian_id UUID,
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

-- 2. Guardians Table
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

-- Add foreign key if not exists (safe way)
DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM information_schema.table_constraints 
        WHERE constraint_name = 'student_details_guardian_id_fkey'
    ) THEN
        ALTER TABLE public.student_details 
        ADD CONSTRAINT student_details_guardian_id_fkey 
        FOREIGN KEY (guardian_id) REFERENCES public.guardians(id) ON DELETE SET NULL;
    END IF;
END $$;

-- ============================================================
-- PART 2: Create Views for Admin
-- ============================================================

-- View: Student Full Profiles (for admin)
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
LEFT JOIN public.guardians g ON sd.guardian_id = g.id
WHERE p.user_type = 'student' OR sd.id IS NOT NULL;

-- View: Admin Students List (simple view for admin panel)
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

-- View: All Users for Admin (with student info)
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
-- PART 3: Enable RLS on New Tables
-- ============================================================

ALTER TABLE public.student_details ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.student_details FORCE ROW LEVEL SECURITY;

ALTER TABLE public.guardians ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.guardians FORCE ROW LEVEL SECURITY;

-- Policies for student_details
DROP POLICY IF EXISTS "admin_view_students" ON public.student_details;
CREATE POLICY "admin_view_students" ON public.student_details
    FOR SELECT TO authenticated 
    USING (public.is_admin(auth.uid()) OR auth.uid() = user_id);

DROP POLICY IF EXISTS "admin_manage_students" ON public.student_details;
CREATE POLICY "admin_manage_students" ON public.student_details
    FOR ALL TO authenticated 
    USING (public.is_admin(auth.uid()));

-- Policies for guardians
DROP POLICY IF EXISTS "admin_view_guardians" ON public.guardians;
CREATE POLICY "admin_view_guardians" ON public.guardians
    FOR SELECT TO authenticated 
    USING (public.is_admin(auth.uid()));

DROP POLICY IF EXISTS "admin_manage_guardians" ON public.guardians;
CREATE POLICY "admin_manage_guardians" ON public.guardians
    FOR ALL TO authenticated 
    USING (public.is_admin(auth.uid()));

-- ============================================================
-- PART 4: Helper Functions
-- ============================================================

-- Check if student exists
CREATE OR REPLACE FUNCTION public.check_student_number_exists(p_student_number TEXT)
RETURNS BOOLEAN AS $$
BEGIN
    RETURN EXISTS (
        SELECT 1 FROM public.student_details 
        WHERE student_number = p_student_number
    );
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Check if guardian exists
CREATE OR REPLACE FUNCTION public.check_guardian_number_exists(p_guardian_number TEXT)
RETURNS BOOLEAN AS $$
BEGIN
    RETURN EXISTS (
        SELECT 1 FROM public.guardians 
        WHERE guardian_number = p_guardian_number
    );
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Create guardian if not exists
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

-- Create student profile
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
    -- Check if student number exists
    IF public.check_student_number_exists(p_student_number) THEN
        RAISE EXCEPTION 'Student number % already exists', p_student_number;
    END IF;
    
    -- Create or get guardian
    v_guardian_id := public.create_guardian_if_not_exists(p_guardian_number);
    
    -- Create student_details
    INSERT INTO public.student_details (
        user_id, student_number, guardian_id, guardian_number, 
        academic_level, department
    ) VALUES (
        p_user_id, p_student_number, v_guardian_id, p_guardian_number,
        p_academic_level, p_department
    )
    RETURNING id INTO v_student_detail_id;
    
    -- Update profiles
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
-- PART 5: Sample Data (Optional - for testing)
-- ============================================================

/*
-- Uncomment to add sample data for testing:

-- Add sample guardian
INSERT INTO public.guardians (guardian_number, full_name, phone, email)
VALUES ('GUA-001', 'Ahmed Parent', '+201000000001', 'parent@example.com')
ON CONFLICT (guardian_number) DO NOTHING;

-- Add sample student (replace with actual user_id)
-- SELECT public.create_student_profile(
--     'user-uuid-here',
--     'STU-001',
--     'GUA-001',
--     'Student',
--     'Name',
--     '1st Secondary',
--     'Science'
-- );
*/

-- ============================================================
-- PART 6: Verify Tables Created
-- ============================================================

SELECT '✅ Tables Created Successfully' as status;

SELECT 
    table_name,
    EXISTS (SELECT 1 FROM information_schema.tables WHERE table_schema = 'public' AND table_name = t.table_name) as exists
FROM (VALUES 
    ('student_details'),
    ('guardians'),
    ('profiles'),
    ('admins')
) AS t(table_name);

-- Show views
SELECT 
    table_name as view_name,
    EXISTS (SELECT 1 FROM information_schema.views WHERE table_schema = 'public' AND table_name = v.view_name) as exists
FROM (VALUES 
    ('student_full_profiles'),
    ('admin_students_list'),
    ('admin_all_users_view')
) AS v(view_name);

-- Show count of students (if any)
SELECT 
    'Students Count' as info,
    COUNT(*)::TEXT as count
FROM public.student_details;

SELECT 
    'Guardians Count' as info,
    COUNT(*)::TEXT as count
FROM public.guardians;

