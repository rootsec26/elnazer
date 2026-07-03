-- ============================================
-- PROFESSIONAL SIGN-IN AUTHENTICATION SYSTEM FIX
-- Comprehensive solution for Masar-X authentication
-- ============================================

-- Set search path to ensure we're working with public schema
SET search_path TO public;

-- 1. Enable and verify required extensions
DO $$
BEGIN
    IF NOT EXISTS (SELECT 1 FROM pg_extension WHERE extname = 'uuid-ossp') THEN
        CREATE EXTENSION "uuid-ossp";
        RAISE NOTICE 'UUID extension enabled';
    ELSE
        RAISE NOTICE 'UUID extension already exists';
    END IF;
END $$;

-- 2. Comprehensive profiles table optimization
DO $$
BEGIN
    -- Ensure profiles table exists
    IF NOT EXISTS (SELECT 1 FROM information_schema.tables WHERE table_name = 'profiles' AND table_schema = 'public') THEN
        CREATE TABLE public.profiles (
            id UUID REFERENCES auth.users(id) ON DELETE CASCADE PRIMARY KEY,
            email TEXT UNIQUE NOT NULL,
            username TEXT UNIQUE,
            first_name TEXT,
            last_name TEXT,
            full_name TEXT,
            student_phone TEXT,
            parent_phone TEXT,
            avatar_url TEXT,
            role TEXT DEFAULT 'student',
            created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
            updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
        );
        RAISE NOTICE 'Profiles table created';
    ELSE
        RAISE NOTICE 'Profiles table already exists';
    END IF;
    
    -- Add missing columns with proper types and constraints
    ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS email TEXT UNIQUE NOT NULL;
    ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS username TEXT UNIQUE;
    ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS first_name TEXT;
    ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS last_name TEXT;
    ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS full_name TEXT;
    ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS student_phone TEXT;
    ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS parent_phone TEXT;
    ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS avatar_url TEXT;
    ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS role TEXT DEFAULT 'student';
    ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW();
    ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW();
    
    -- Create indexes for performance
    CREATE INDEX IF NOT EXISTS idx_profiles_email ON public.profiles(email);
    CREATE INDEX IF NOT EXISTS idx_profiles_username ON public.profiles(username);
    CREATE INDEX IF NOT EXISTS idx_profiles_role ON public.profiles(role);
    
    RAISE NOTICE 'Profiles table structure optimized';
END $$;

-- 3. Advanced RLS policies with proper security
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;

-- Drop all existing policies to avoid conflicts
DROP POLICY IF EXISTS "Users can view own profile" ON public.profiles;
DROP POLICY IF EXISTS "Users can update own profile" ON public.profiles;
DROP POLICY IF EXISTS "Users can insert own profile" ON public.profiles;
DROP POLICY IF EXISTS "Profiles are public" ON public.profiles;
DROP POLICY IF EXISTS "Admins can view all profiles" ON public.profiles;
DROP POLICY IF EXISTS "Service role can manage profiles" ON public.profiles;

-- Create comprehensive RLS policies
CREATE POLICY "Users can view own profile" ON public.profiles
    FOR SELECT USING (auth.uid() = id);

CREATE POLICY "Users can update own profile" ON public.profiles
    FOR UPDATE USING (auth.uid() = id);

CREATE POLICY "Users can insert own profile" ON public.profiles
    FOR INSERT WITH CHECK (auth.uid() = id);

CREATE POLICY "Admins can view all profiles" ON public.profiles
    FOR SELECT USING (
        EXISTS (
            SELECT 1 FROM public.admins 
            WHERE user_id = auth.uid()
        )
    );

CREATE POLICY "Service role can manage profiles" ON public.profiles
    FOR ALL USING (
        auth.jwt()->>'role' = 'service_role'
    );

DO $$
BEGIN
    RAISE NOTICE 'Advanced RLS policies implemented';
END $$;

-- 4. Optimized user creation trigger and function
DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
DROP FUNCTION IF EXISTS public.handle_new_user();

CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER AS $$
BEGIN
    -- Insert profile with comprehensive metadata handling
    INSERT INTO public.profiles (
        id, 
        email, 
        username, 
        first_name, 
        last_name, 
        full_name,
        student_phone,
        parent_phone,
        role
    )
    VALUES (
        NEW.id,
        NEW.email,
        COALESCE(
            NEW.raw_user_meta_data->>'username',
            NEW.raw_user_meta_data->>'name',
            split_part(NEW.email, '@', 1)
        ),
        NEW.raw_user_meta_data->>'first_name',
        NEW.raw_user_meta_data->>'last_name',
        COALESCE(
            NEW.raw_user_meta_data->>'first_name' || ' ' || NEW.raw_user_meta_data->>'last_name',
            NEW.raw_user_meta_data->>'name',
            split_part(NEW.email, '@', 1)
        ),
        NEW.raw_user_meta_data->>'student_phone',
        NEW.raw_user_meta_data->>'parent_phone',
        COALESCE(NEW.raw_user_meta_data->>'role', 'student')
    )
    ON CONFLICT (id) DO UPDATE SET
        email = EXCLUDED.email,
        username = EXCLUDED.username,
        first_name = EXCLUDED.first_name,
        last_name = EXCLUDED.last_name,
        full_name = EXCLUDED.full_name,
        student_phone = EXCLUDED.student_phone,
        parent_phone = EXCLUDED.parent_phone,
        role = EXCLUDED.role,
        updated_at = NOW();
    
    RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();

DO $$
BEGIN
    RAISE NOTICE 'Optimized user creation system implemented';
END $$;

-- 5. Comprehensive existing users fix
DO $$
BEGIN
    -- Fix users without profiles
    INSERT INTO public.profiles (id, email, username, full_name, role)
    SELECT 
        id,
        email,
        COALESCE(
            raw_user_meta_data->>'username',
            raw_user_meta_data->>'name',
            split_part(email, '@', 1)
        ) as username,
        COALESCE(
            raw_user_meta_data->>'first_name' || ' ' || raw_user_meta_data->>'last_name',
            raw_user_meta_data->>'name',
            split_part(email, '@', 1)
        ) as full_name,
        COALESCE(raw_user_meta_data->>'role', 'student') as role
    FROM auth.users
    WHERE id NOT IN (SELECT id FROM public.profiles)
    ON CONFLICT (id) DO UPDATE SET
        email = EXCLUDED.email,
        username = EXCLUDED.username,
        full_name = EXCLUDED.full_name,
        role = EXCLUDED.role,
        updated_at = NOW();
    
    RAISE NOTICE 'Existing users profiles synchronized';
END $$;

-- 6. Create essential supporting tables with proper structure
DO $$
BEGIN
    -- Login attempts table for security monitoring
    CREATE TABLE IF NOT EXISTS public.login_attempts (
        id UUID DEFAULT uuid_generate_v4() PRIMARY KEY,
        user_id UUID REFERENCES auth.users(id) ON DELETE SET NULL,
        email TEXT NOT NULL,
        device_fingerprint TEXT,
        device_info JSONB DEFAULT '{}',
        user_agent TEXT,
        ip_address INET,
        attempt_type TEXT NOT NULL CHECK (attempt_type IN ('success', 'failed', 'blocked')),
        failure_reason TEXT,
        created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
    );
    
    -- Password reset tokens table
    CREATE TABLE IF NOT EXISTS public.password_reset_tokens (
        id UUID DEFAULT uuid_generate_v4() PRIMARY KEY,
        user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE,
        email TEXT NOT NULL,
        token TEXT NOT NULL UNIQUE,
        expires_at TIMESTAMP WITH TIME ZONE NOT NULL,
        used_at TIMESTAMP WITH TIME ZONE,
        ip_address INET,
        created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
    );
    
    -- Analytics table for user tracking
    CREATE TABLE IF NOT EXISTS public.analytics (
        id UUID DEFAULT uuid_generate_v4() PRIMARY KEY,
        user_id UUID REFERENCES auth.users(id) ON DELETE SET NULL,
        action_type TEXT NOT NULL CHECK (action_type IN ('view', 'click', 'download', 'share', 'enroll', 'quiz_attempt')),
        content_type TEXT NOT NULL CHECK (content_type IN ('summary', 'quiz', 'course', 'video', 'file', 'news')),
        content_id TEXT,
        metadata JSONB DEFAULT '{}',
        ip_address INET,
        created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
    );
    
    RAISE NOTICE 'Supporting tables created/verified';
END $$;

-- 7. Enable RLS on all supporting tables
ALTER TABLE public.login_attempts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.password_reset_tokens ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.analytics ENABLE ROW LEVEL SECURITY;

-- 8. Create RLS policies for supporting tables
DO $$
BEGIN
    -- Login attempts policies
    DROP POLICY IF EXISTS "Users can view own login attempts" ON public.login_attempts;
    DROP POLICY IF EXISTS "Users can insert own login attempts" ON public.login_attempts;
    DROP POLICY IF EXISTS "Service role can manage login attempts" ON public.login_attempts;
    
    CREATE POLICY "Users can view own login attempts" ON public.login_attempts
        FOR SELECT USING (auth.uid() = user_id);
    
    CREATE POLICY "Users can insert own login attempts" ON public.login_attempts
        FOR INSERT WITH CHECK (auth.uid() = user_id);
    
    CREATE POLICY "Service role can manage login attempts" ON public.login_attempts
        FOR ALL USING (auth.jwt()->>'role' = 'service_role');
    
    -- Password reset tokens policies
    DROP POLICY IF EXISTS "Users can view own reset tokens" ON public.password_reset_tokens;
    DROP POLICY IF EXISTS "Users can insert own reset tokens" ON public.password_reset_tokens;
    DROP POLICY IF EXISTS "Users can update own reset tokens" ON public.password_reset_tokens;
    DROP POLICY IF EXISTS "Service role can manage reset tokens" ON public.password_reset_tokens;
    
    CREATE POLICY "Users can view own reset tokens" ON public.password_reset_tokens
        FOR SELECT USING (auth.uid() = user_id);
    
    CREATE POLICY "Users can insert own reset tokens" ON public.password_reset_tokens
        FOR INSERT WITH CHECK (auth.uid() = user_id);
    
    CREATE POLICY "Users can update own reset tokens" ON public.password_reset_tokens
        FOR UPDATE USING (auth.uid() = user_id);
    
    CREATE POLICY "Service role can manage reset tokens" ON public.password_reset_tokens
        FOR ALL USING (auth.jwt()->>'role' = 'service_role');
    
    -- Analytics policies
    DROP POLICY IF EXISTS "Users can view own analytics" ON public.analytics;
    DROP POLICY IF EXISTS "Users can insert own analytics" ON public.analytics;
    DROP POLICY IF EXISTS "Service role can manage analytics" ON public.analytics;
    
    CREATE POLICY "Users can view own analytics" ON public.analytics
        FOR SELECT USING (auth.uid() = user_id);
    
    CREATE POLICY "Users can insert own analytics" ON public.analytics
        FOR INSERT WITH CHECK (auth.uid() = user_id);
    
    CREATE POLICY "Service role can manage analytics" ON public.analytics
        FOR ALL USING (auth.jwt()->>'role' = 'service_role');
    
    RAISE NOTICE 'Comprehensive RLS policies implemented';
END $$;

-- 9. Create optimized database functions
DO $$
BEGIN
    -- Record login attempt function
    CREATE OR REPLACE FUNCTION public.record_login_attempt(
        p_user_id UUID,
        p_email TEXT,
        p_device_fingerprint TEXT,
        p_device_info JSONB,
        p_user_agent TEXT,
        p_attempt_type TEXT,
        p_failure_reason TEXT
    )
    RETURNS VOID AS $$
    BEGIN
        INSERT INTO public.login_attempts (
            user_id, 
            email, 
            device_fingerprint, 
            device_info, 
            user_agent, 
            attempt_type, 
            failure_reason
        ) VALUES (
            p_user_id,
            p_email,
            p_device_fingerprint,
            p_device_info,
            p_user_agent,
            p_attempt_type,
            p_failure_reason
        );
    EXCEPTION WHEN OTHERS THEN
        RAISE WARNING 'Failed to record login attempt: %', SQLERRM;
    END;
    $$ LANGUAGE plpgsql SECURITY DEFINER;
    
    RAISE NOTICE 'Database functions created';
END $$;

-- 10. Create optimized indexes for performance
DO $$
BEGIN
    CREATE INDEX IF NOT EXISTS idx_login_attempts_user_id ON public.login_attempts(user_id);
    CREATE INDEX IF NOT EXISTS idx_login_attempts_email ON public.login_attempts(email);
    CREATE INDEX IF NOT EXISTS idx_login_attempts_created_at ON public.login_attempts(created_at);
    CREATE INDEX IF NOT EXISTS idx_password_reset_tokens_token ON public.password_reset_tokens(token);
    CREATE INDEX IF NOT EXISTS idx_password_reset_tokens_user_id ON public.password_reset_tokens(user_id);
    CREATE INDEX IF NOT EXISTS idx_password_reset_tokens_expires_at ON public.password_reset_tokens(expires_at);
    CREATE INDEX IF NOT EXISTS idx_analytics_user_id ON public.analytics(user_id);
    CREATE INDEX IF NOT EXISTS idx_analytics_created_at ON public.analytics(created_at);
    
    RAISE NOTICE 'Performance indexes created';
END $$;

-- 11. Comprehensive system verification
DO $$
DECLARE
    profile_count INTEGER;
    user_count INTEGER;
    missing_profiles INTEGER;
BEGIN
    -- Count profiles
    SELECT COUNT(*) INTO profile_count FROM public.profiles;
    SELECT COUNT(*) INTO user_count FROM auth.users;
    
    -- Find users without profiles
    SELECT COUNT(*) INTO missing_profiles 
    FROM auth.users 
    WHERE id NOT IN (SELECT id FROM public.profiles);
    
    RAISE NOTICE '';
    RAISE NOTICE 'PROFESSIONAL SIGN-IN SYSTEM VERIFICATION';
    RAISE NOTICE '====================================';
    RAISE NOTICE 'Total users in auth.users: %', user_count;
    RAISE NOTICE 'Total profiles in public.profiles: %', profile_count;
    RAISE NOTICE 'Users without profiles: %', missing_profiles;
    RAISE NOTICE 'RLS enabled on profiles: %', (SELECT rowsecurity FROM pg_tables WHERE tablename = 'profiles');
    RAISE NOTICE 'Total RLS policies on profiles: %', (SELECT COUNT(*) FROM pg_policies WHERE tablename = 'profiles');
    
    IF missing_profiles = 0 THEN
        RAISE NOTICE 'ALL USERS HAVE PROFILES - SYSTEM READY!';
    ELSE
        RAISE NOTICE 'Some users still need profiles - check logs';
    END IF;
    
    RAISE NOTICE '====================================';
    RAISE NOTICE 'PROFESSIONAL SIGN-IN FIX COMPLETED';
    RAISE NOTICE '';
END $$;

-- ============================================
-- PROFESSIONAL SIGN-IN AUTHENTICATION SYSTEM COMPLETE
-- ============================================
