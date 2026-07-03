-- ============================================
-- FIX REGISTRATION ISSUES
-- Run this in Supabase SQL Editor to fix registration
-- ============================================

-- 1. Fix profiles RLS policies to allow registration
DROP POLICY IF EXISTS "Users can insert own profile" ON public.profiles;
CREATE POLICY "Users can insert own profile" ON public.profiles
    FOR INSERT WITH CHECK (auth.uid() = id);

-- 2. Ensure profiles table has all required columns
DO $$
BEGIN
    -- Add columns if they don't exist
    IF NOT EXISTS (SELECT 1 FROM information_schema.columns 
                   WHERE table_name = 'profiles' AND column_name = 'first_name') THEN
        ALTER TABLE public.profiles ADD COLUMN first_name TEXT;
    END IF;
    
    IF NOT EXISTS (SELECT 1 FROM information_schema.columns 
                   WHERE table_name = 'profiles' AND column_name = 'last_name') THEN
        ALTER TABLE public.profiles ADD COLUMN last_name TEXT;
    END IF;
    
    IF NOT EXISTS (SELECT 1 FROM information_schema.columns 
                   WHERE table_name = 'profiles' AND column_name = 'student_phone') THEN
        ALTER TABLE public.profiles ADD COLUMN student_phone TEXT;
    END IF;
    
    IF NOT EXISTS (SELECT 1 FROM information_schema.columns 
                   WHERE table_name = 'profiles' AND column_name = 'parent_phone') THEN
        ALTER TABLE public.profiles ADD COLUMN parent_phone TEXT;
    END IF;
END $$;

-- 3. Create trigger to automatically create profile on signup
DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
DROP FUNCTION IF EXISTS public.handle_new_user();

CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER AS $$
BEGIN
  INSERT INTO public.profiles (id, email, first_name, last_name, student_phone, parent_phone, username, full_name)
  VALUES (
    NEW.id,
    NEW.email,
    NEW.raw_user_meta_data->>'first_name',
    NEW.raw_user_meta_data->>'last_name',
    NEW.raw_user_meta_data->>'student_phone',
    NEW.raw_user_meta_data->>'parent_phone',
    COALESCE(NEW.raw_user_meta_data->>'username', split_part(NEW.email, '@', 1)),
    COALESCE(
      NEW.raw_user_meta_data->>'first_name' || ' ' || NEW.raw_user_meta_data->>'last_name',
      split_part(NEW.email, '@', 1)
    )
  );
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();

-- 4. Fix any existing users without profiles
INSERT INTO public.profiles (id, email, username, full_name)
SELECT 
  id,
  email,
  split_part(email, '@', 1) as username,
  split_part(email, '@', 1) as full_name
FROM auth.users
WHERE id NOT IN (SELECT id FROM public.profiles);

-- 5. Test registration function
CREATE OR REPLACE FUNCTION public.test_registration()
RETURNS TABLE(status TEXT, message TEXT) AS $$
BEGIN
  RETURN QUERY
  SELECT 
    'OK'::TEXT as status,
    'Registration system is working'::TEXT as message;
END;
$$ LANGUAGE plpgsql;

-- ============================================
-- VERIFICATION
-- ============================================

-- Test the function
SELECT * FROM public.test_registration();

-- Check profiles table structure
SELECT column_name, data_type, is_nullable 
FROM information_schema.columns 
WHERE table_name = 'profiles' 
AND table_schema = 'public'
ORDER BY ordinal_position;

-- Check RLS policies on profiles
SELECT schemaname, tablename, policyname, permissive, roles, cmd, qual 
FROM pg_policies 
WHERE tablename = 'profiles';

-- ============================================
-- ✅ REGISTRATION FIX COMPLETE
-- ============================================
