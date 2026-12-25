-- Migration: Student Profiles and Password History Tables
-- Created: April 15, 2026
-- Purpose: Store extended student data and password history for compliance

-- ==========================================
-- 1. STUDENT PROFILES TABLE
-- ==========================================
-- This table stores extended student information
-- linked to the auth.users table via user_id

CREATE TABLE IF NOT EXISTS public.student_profiles (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    
    -- Name fields
    first_name TEXT NOT NULL,
    last_name TEXT NOT NULL,
    
    -- Phone numbers (Egyptian format)
    student_phone TEXT NOT NULL,
    parent_phone TEXT NOT NULL,
    
    -- Additional profile data
    academic_level TEXT,
    secondary_level TEXT,
    
    -- Metadata
    created_at TIMESTAMPTZ DEFAULT now(),
    updated_at TIMESTAMPTZ DEFAULT now(),
    
    -- Constraints
    CONSTRAINT valid_student_phone CHECK (student_phone ~ '^01[0-2,5][0-9]{8}$'),
    CONSTRAINT valid_parent_phone CHECK (parent_phone ~ '^01[0-2,5][0-9]{8}$'),
    CONSTRAINT valid_first_name CHECK (char_length(first_name) >= 2),
    CONSTRAINT valid_last_name CHECK (char_length(last_name) >= 2)
);

-- Create indexes for better performance
CREATE INDEX IF NOT EXISTS idx_student_profiles_user_id ON public.student_profiles(user_id);
CREATE INDEX IF NOT EXISTS idx_student_profiles_student_phone ON public.student_profiles(student_phone);
CREATE INDEX IF NOT EXISTS idx_student_profiles_parent_phone ON public.student_profiles(parent_phone);
CREATE INDEX IF NOT EXISTS idx_student_profiles_academic_level ON public.student_profiles(academic_level);

-- Enable RLS
ALTER TABLE public.student_profiles ENABLE ROW LEVEL SECURITY;

-- ==========================================
-- 2. PASSWORD HISTORY TABLE
-- ==========================================
-- This table stores password hashes for security compliance
-- NEVER store plain text passwords - only hashed passwords

CREATE TABLE IF NOT EXISTS public.password_history (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    
    -- Password hash (never store plain text!)
    password_hash TEXT NOT NULL,
    
    -- Metadata
    created_at TIMESTAMPTZ DEFAULT now(),
    changed_reason TEXT DEFAULT 'user_initiated',
    
    -- Constraint: prevent duplicates
    CONSTRAINT unique_user_password UNIQUE (user_id, password_hash)
);

-- Create indexes
CREATE INDEX IF NOT EXISTS idx_password_history_user_id ON public.password_history(user_id);
CREATE INDEX IF NOT EXISTS idx_password_history_created_at ON public.password_history(created_at DESC);

-- Enable RLS
ALTER TABLE public.password_history ENABLE ROW LEVEL SECURITY;

-- ==========================================
-- 3. RLS POLICIES
-- ==========================================

-- Student Profiles Policies
CREATE POLICY "Users can view own profile"
    ON public.student_profiles FOR SELECT
    USING (auth.uid() = user_id);

CREATE POLICY "Users can update own profile"
    ON public.student_profiles FOR UPDATE
    USING (auth.uid() = user_id);

CREATE POLICY "Admins can view all profiles"
    ON public.student_profiles FOR SELECT
    TO authenticated
    USING (EXISTS (
        SELECT 1 FROM public.admins 
        WHERE user_id = auth.uid()
    ));

CREATE POLICY "Admins can manage all profiles"
    ON public.student_profiles FOR ALL
    TO authenticated
    USING (EXISTS (
        SELECT 1 FROM public.admins 
        WHERE user_id = auth.uid()
    ));

-- Allow insert during signup (using service role or trigger)
CREATE POLICY "Allow insert for authenticated"
    ON public.student_profiles FOR INSERT
    TO authenticated
    WITH CHECK (auth.uid() = user_id);

-- Password History Policies
CREATE POLICY "Users can view own password history"
    ON public.password_history FOR SELECT
    USING (auth.uid() = user_id);

CREATE POLICY "System can insert password history"
    ON public.password_history FOR INSERT
    TO authenticated
    WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Admins can view all password history"
    ON public.password_history FOR SELECT
    TO authenticated
    USING (EXISTS (
        SELECT 1 FROM public.admins 
        WHERE user_id = auth.uid()
    ));

-- ==========================================
-- 4. TRIGGERS AND FUNCTIONS
-- ==========================================

-- Function to update updated_at timestamp
CREATE OR REPLACE FUNCTION public.update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = now();
    RETURN NEW;
END;
$$ language 'plpgsql';

-- Apply updated_at trigger to student_profiles
DROP TRIGGER IF EXISTS update_student_profiles_updated_at ON public.student_profiles;
CREATE TRIGGER update_student_profiles_updated_at
    BEFORE UPDATE ON public.student_profiles
    FOR EACH ROW
    EXECUTE FUNCTION public.update_updated_at_column();

-- Function to sync user metadata to student_profiles on signup
CREATE OR REPLACE FUNCTION public.handle_new_user_signup()
RETURNS TRIGGER AS $$
BEGIN
    -- Insert into student_profiles if metadata contains student data
    IF NEW.raw_user_meta_data ? 'first_name' THEN
        INSERT INTO public.student_profiles (
            user_id,
            first_name,
            last_name,
            student_phone,
            parent_phone
        ) VALUES (
            NEW.id,
            NEW.raw_user_meta_data->>'first_name',
            NEW.raw_user_meta_data->>'last_name',
            NEW.raw_user_meta_data->>'student_phone',
            NEW.raw_user_meta_data->>'parent_phone'
        )
        ON CONFLICT (user_id) DO UPDATE SET
            first_name = EXCLUDED.first_name,
            last_name = EXCLUDED.last_name,
            student_phone = EXCLUDED.student_phone,
            parent_phone = EXCLUDED.parent_phone,
            updated_at = now();
    END IF;
    
    RETURN NEW;
END;
$$ language 'plpgsql' SECURITY DEFINER;

-- Trigger on auth.users to sync data
DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
    AFTER INSERT ON auth.users
    FOR EACH ROW
    EXECUTE FUNCTION public.handle_new_user_signup();

-- ==========================================
-- 5. PASSWORD CHANGE TRACKING
-- ==========================================

-- Function to track password changes
CREATE OR REPLACE FUNCTION public.track_password_change()
RETURNS TRIGGER AS $$
BEGIN
    -- Only track if password actually changed
    IF NEW.encrypted_password IS DISTINCT FROM OLD.encrypted_password THEN
        INSERT INTO public.password_history (
            user_id,
            password_hash,
            changed_reason
        ) VALUES (
            NEW.id,
            NEW.encrypted_password,
            COALESCE(current_setting('app.password_change_reason', true), 'user_initiated')
        )
        ON CONFLICT (user_id, password_hash) DO NOTHING;
    END IF;
    
    RETURN NEW;
END;
$$ language 'plpgsql' SECURITY DEFINER;

-- Trigger to track password changes on auth.users
DROP TRIGGER IF EXISTS on_auth_password_changed ON auth.users;
CREATE TRIGGER on_auth_password_changed
    AFTER UPDATE ON auth.users
    FOR EACH ROW
    EXECUTE FUNCTION public.track_password_change();

-- ==========================================
-- 6. VIEWS FOR EASIER ACCESS
-- ==========================================

-- View to combine user data with student profile
CREATE OR REPLACE VIEW public.student_full_profiles AS
SELECT 
    au.id as user_id,
    au.email,
    au.created_at as signup_date,
    au.last_sign_in_at,
    sp.first_name,
    sp.last_name,
    sp.student_phone,
    sp.parent_phone,
    sp.academic_level,
    sp.secondary_level,
    sp.created_at as profile_created_at,
    sp.updated_at as profile_updated_at
FROM auth.users au
LEFT JOIN public.student_profiles sp ON au.id = sp.user_id;

-- View for password history with user info (admin only)
CREATE OR REPLACE VIEW public.password_history_view AS
SELECT 
    ph.id,
    ph.user_id,
    au.email,
    ph.created_at as changed_at,
    ph.changed_reason
FROM public.password_history ph
JOIN auth.users au ON ph.user_id = au.id
ORDER BY ph.created_at DESC;

-- ==========================================
-- 7. GRANT PERMISSIONS
-- ==========================================

GRANT SELECT, INSERT, UPDATE ON public.student_profiles TO authenticated;
GRANT SELECT ON public.student_full_profiles TO authenticated;
GRANT SELECT ON public.password_history TO authenticated;
GRANT SELECT ON public.password_history_view TO authenticated;

-- ==========================================
-- COMPLETION MESSAGE
-- ==========================================
DO $$
BEGIN
    RAISE NOTICE '========================================';
    RAISE NOTICE 'Migration completed successfully!';
    RAISE NOTICE 'Tables created:';
    RAISE NOTICE '  - student_profiles';
    RAISE NOTICE '  - password_history';
    RAISE NOTICE 'Views created:';
    RAISE NOTICE '  - student_full_profiles';
    RAISE NOTICE '  - password_history_view';
    RAISE NOTICE 'Triggers created:';
    RAISE NOTICE '  - on_auth_user_created (syncs metadata to student_profiles)';
    RAISE NOTICE '  - on_auth_password_changed (tracks password changes)';
    RAISE NOTICE '========================================';
END $$;
