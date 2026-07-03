-- ============================================
-- Student Registration System
-- Run this file in Supabase SQL Editor
-- ============================================

-- Enable UUID extension (if not already enabled)
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- ============================================
-- 1. Guardians Table
-- ============================================
CREATE TABLE IF NOT EXISTS public.guardians (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    guardian_number TEXT UNIQUE NOT NULL,  -- Guardian number (required)
    full_name TEXT,
    phone TEXT,
    email TEXT,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- ============================================
-- 2. Student Details Table
-- ============================================
CREATE TABLE IF NOT EXISTS public.student_details (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    student_number TEXT UNIQUE NOT NULL,  -- Student number (required)
    guardian_id UUID REFERENCES public.guardians(id) ON DELETE SET NULL,
    guardian_number TEXT,  -- Guardian number for quick storage
    academic_level TEXT,
    department TEXT,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW(),
    UNIQUE(user_id),
    UNIQUE(student_number)
);

-- ============================================
-- 3. Password Storage Table
-- Note: Supabase stores passwords securely in auth.users
-- This table is for additional documentation if needed
-- ============================================
CREATE TABLE IF NOT EXISTS public.user_passwords (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    password_hint TEXT,  -- Password hint (optional)
    last_changed_at TIMESTAMPTZ DEFAULT NOW(),
    created_at TIMESTAMPTZ DEFAULT NOW(),
    UNIQUE(user_id)
);

-- ============================================
-- 4. Update profiles table to accept separate names
-- ============================================

-- Add new columns if they don't exist
DO $$
BEGIN
    IF NOT EXISTS (SELECT 1 FROM information_schema.columns 
                   WHERE table_name = 'profiles' AND column_name = 'first_name') THEN
        ALTER TABLE public.profiles ADD COLUMN first_name TEXT;
    END IF;
    
    IF NOT EXISTS (SELECT 1 FROM information_schema.columns 
                   WHERE table_name = 'profiles' AND column_name = 'last_name') THEN
        ALTER TABLE public.profiles ADD COLUMN last_name TEXT;
    END IF;
END $$;

-- ============================================
-- 5. Helper Functions
-- ============================================

-- Function to check if student number exists
CREATE OR REPLACE FUNCTION public.check_student_number_exists(p_student_number TEXT)
RETURNS BOOLEAN AS $$
BEGIN
    RETURN EXISTS (
        SELECT 1 FROM public.student_details 
        WHERE student_number = p_student_number
    );
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Function to check if guardian number exists
CREATE OR REPLACE FUNCTION public.check_guardian_number_exists(p_guardian_number TEXT)
RETURNS BOOLEAN AS $$
BEGIN
    RETURN EXISTS (
        SELECT 1 FROM public.guardians 
        WHERE guardian_number = p_guardian_number
    );
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Function to create guardian on registration
CREATE OR REPLACE FUNCTION public.create_guardian_if_not_exists(
    p_guardian_number TEXT,
    p_full_name TEXT DEFAULT NULL
)
RETURNS UUID AS $$
DECLARE
    v_guardian_id UUID;
BEGIN
    -- Check if Guardian exists
    SELECT id INTO v_guardian_id 
    FROM public.guardians 
    WHERE guardian_number = p_guardian_number;
    
    -- If not exists, create it
    IF v_guardian_id IS NULL THEN
        INSERT INTO public.guardians (guardian_number, full_name)
        VALUES (p_guardian_number, p_full_name)
        RETURNING id INTO v_guardian_id;
    END IF;
    
    RETURN v_guardian_id;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Function to create student_details on registration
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
    -- Check if student number already exists
    IF public.check_student_number_exists(p_student_number) THEN
        RAISE EXCEPTION 'Student number % already exists', p_student_number;
    END IF;
    
    -- Create or get Guardian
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
    
    -- Update profiles with separate names
    UPDATE public.profiles 
    SET first_name = p_first_name,
        last_name = p_last_name,
        full_name = p_first_name || ' ' || p_last_name
    WHERE id = p_user_id;
    
    RETURN v_student_detail_id;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- ============================================
-- 6. Triggers
-- ============================================

-- Trigger to update updated_at automatically
CREATE OR REPLACE FUNCTION public.update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = NOW();
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Apply automatic update on tables
DROP TRIGGER IF EXISTS update_guardians_updated_at ON public.guardians;
CREATE TRIGGER update_guardians_updated_at
    BEFORE UPDATE ON public.guardians
    FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

DROP TRIGGER IF EXISTS update_student_details_updated_at ON public.student_details;
CREATE TRIGGER update_student_details_updated_at
    BEFORE UPDATE ON public.student_details
    FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

-- ============================================
-- 7. RLS Policies (Security Policies)
-- ============================================

-- Enable RLS on new tables
ALTER TABLE public.guardians ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.student_details ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.user_passwords ENABLE ROW LEVEL SECURITY;

-- Guardians: Everyone can read, only admins can modify
CREATE POLICY "Guardians viewable by everyone" ON public.guardians
    FOR SELECT USING (true);

CREATE POLICY "Only admins can manage guardians" ON public.guardians
    FOR ALL USING (
        EXISTS (SELECT 1 FROM public.admins a WHERE a.user_id = auth.uid())
    );

-- Student Details: Students see their own data, admins see all
CREATE POLICY "Students can view own details" ON public.student_details
    FOR SELECT USING (
        auth.uid() = user_id OR 
        EXISTS (SELECT 1 FROM public.admins a WHERE a.user_id = auth.uid())
    );

CREATE POLICY "Users can insert own student details" ON public.student_details
    FOR INSERT WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can update own student details" ON public.student_details
    FOR UPDATE USING (
        auth.uid() = user_id OR 
        EXISTS (SELECT 1 FROM public.admins a WHERE a.user_id = auth.uid())
    );

-- User Passwords: Users see their own data only
CREATE POLICY "Users can view own password info" ON public.user_passwords
    FOR SELECT USING (auth.uid() = user_id);

CREATE POLICY "Users can manage own password info" ON public.user_passwords
    FOR ALL USING (auth.uid() = user_id);

-- ============================================
-- 8. Views (for fast queries)
-- ============================================

-- View: Complete student data
CREATE OR REPLACE VIEW public.student_full_profiles AS
SELECT 
    p.id AS user_id,
    p.username,
    p.first_name,
    p.last_name,
    p.full_name,
    p.avatar_url,
    p.academic_level,
    p.department,
    p.updated_at AS profile_updated_at,
    sd.id AS student_detail_id,
    sd.student_number,
    sd.guardian_number,
    g.full_name AS guardian_name,
    g.phone AS guardian_phone,
    g.email AS guardian_email,
    sd.created_at AS registration_date
FROM public.profiles p
LEFT JOIN public.student_details sd ON p.id = sd.user_id
LEFT JOIN public.guardians g ON sd.guardian_id = g.id;

-- View: Students list for admin
CREATE OR REPLACE VIEW public.admin_students_list AS
SELECT 
    sd.user_id,
    sd.student_number,
    p.first_name,
    p.last_name,
    p.email,
    sd.guardian_number,
    g.full_name AS guardian_name,
    p.academic_level,
    p.department,
    sd.created_at AS registration_date,
    sd.updated_at AS last_updated
FROM public.student_details sd
JOIN public.profiles p ON sd.user_id = p.id
LEFT JOIN public.guardians g ON sd.guardian_id = g.id;

-- ============================================
-- 9. Indexes (for performance)
-- ============================================

CREATE INDEX IF NOT EXISTS idx_guardians_number ON public.guardians(guardian_number);
CREATE INDEX IF NOT EXISTS idx_guardians_phone ON public.guardians(phone);

CREATE INDEX IF NOT EXISTS idx_student_details_user_id ON public.student_details(user_id);
CREATE INDEX IF NOT EXISTS idx_student_details_student_number ON public.student_details(student_number);
CREATE INDEX IF NOT EXISTS idx_student_details_guardian_id ON public.student_details(guardian_id);
CREATE INDEX IF NOT EXISTS idx_student_details_guardian_number ON public.student_details(guardian_number);

CREATE INDEX IF NOT EXISTS idx_profiles_first_name ON public.profiles(first_name);
CREATE INDEX IF NOT EXISTS idx_profiles_last_name ON public.profiles(last_name);

CREATE INDEX IF NOT EXISTS idx_user_passwords_user_id ON public.user_passwords(user_id);

-- ============================================
-- 10. Usage Examples
-- ============================================

/*
-- Example 1: Create student data after registration in auth.users
SELECT public.create_student_profile(
    'user-uuid-here',           -- user_id from auth.users
    'STU-2024-001',             -- Student number (required)
    'GUA-2024-001',             -- Guardian number (required)
    'Ahmed',                    -- First name (required)
    'Mohamed',                  -- Last name (required)
    'Third Secondary',          -- Academic level
    'Science'                   -- Department
);

-- Example 2: Read student data
SELECT * FROM public.student_full_profiles WHERE user_id = 'user-uuid-here';

-- Example 3: Check if student number exists
SELECT public.check_student_number_exists('STU-2024-001');

-- Example 4: List all students for admin
SELECT * FROM public.admin_students_list;
*/

-- ============================================
-- ✅ System Creation Complete
-- ============================================
