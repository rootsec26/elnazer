-- ===============================================================
-- REGISTRATION & PROFILES MIGRATION
-- Run this in Supabase SQL Editor (safe to run multiple times)
-- ===============================================================

-- 1. Add missing columns to profiles table
ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS email TEXT,
  ADD COLUMN IF NOT EXISTS academic_level TEXT;

-- 2. Update the auto-profile trigger to capture email + academic_level
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER AS $$
BEGIN
  INSERT INTO public.profiles (id, full_name, email, academic_level, avatar_url)
  VALUES (
    NEW.id,
    COALESCE(
      NEW.raw_user_meta_data->>'full_name',
      NEW.raw_user_meta_data->>'name',
      SPLIT_PART(NEW.email, '@', 1)
    ),
    NEW.email,
    NEW.raw_user_meta_data->>'academic_level',
    NEW.raw_user_meta_data->>'avatar_url'
  )
  ON CONFLICT (id) DO UPDATE SET
    full_name = COALESCE(EXCLUDED.full_name, profiles.full_name),
    email = COALESCE(EXCLUDED.email, profiles.email),
    academic_level = COALESCE(EXCLUDED.academic_level, profiles.academic_level),
    avatar_url = COALESCE(EXCLUDED.avatar_url, profiles.avatar_url);
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Ensure the trigger exists (will not error if already present)
DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();

-- 3. Row-Level Security
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;

-- Allow users to read any profile (needed for display)
DROP POLICY IF EXISTS "profiles_select_policy" ON public.profiles;
CREATE POLICY "profiles_select_policy" ON public.profiles
  FOR SELECT USING (true);

-- Allow users to update their own profile
DROP POLICY IF EXISTS "profiles_update_policy" ON public.profiles;
CREATE POLICY "profiles_update_policy" ON public.profiles
  FOR UPDATE USING (auth.uid() = id);

-- Allow insert from the trigger (SECURITY DEFINER) and from authenticated users
DROP POLICY IF EXISTS "profiles_insert_policy" ON public.profiles;
CREATE POLICY "profiles_insert_policy" ON public.profiles
  FOR INSERT WITH CHECK (auth.uid() = id);

-- 4. Create student_details view for easy access
-- Safely drop if it exists as any object type (table or view) to avoid ERROR 42809
DROP VIEW IF EXISTS public.student_details CASCADE;
DROP TABLE IF EXISTS public.student_details CASCADE;
CREATE OR REPLACE VIEW public.student_details AS
SELECT
  p.id,
  p.full_name,
  p.email,
  p.academic_level,
  p.avatar_url,
  p.created_at
FROM public.profiles p;

-- 5. Backfill academic_level for existing users who have it in metadata
UPDATE public.profiles p
SET academic_level = u.raw_user_meta_data->>'academic_level'
FROM auth.users u
WHERE p.id = u.id
  AND p.academic_level IS NULL
  AND u.raw_user_meta_data->>'academic_level' IS NOT NULL;

-- 6. Backfill email for existing profiles that have null email
UPDATE public.profiles p
SET email = u.email
FROM auth.users u
WHERE p.id = u.id
  AND p.email IS NULL
  AND u.email IS NOT NULL;
