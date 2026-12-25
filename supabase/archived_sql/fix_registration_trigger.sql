-- ============================================
-- FIX: Registration Database Error
-- ============================================
-- Problem: The migration 06_student_profiles_and_password_history.sql dropped the original
-- trigger that inserts into public.profiles and replaced it with one that only inserts
-- into public.student_profiles. This breaks registration because public.profiles is
-- required by other parts of the application.
--
-- Solution: Update the trigger function to insert into BOTH tables:
-- 1. public.profiles (for general profile data)
-- 2. public.student_profiles (for extended student data)
-- ============================================

-- Drop the existing trigger and function
DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
DROP FUNCTION IF EXISTS public.handle_new_user_signup();

-- Create a unified function that handles both tables
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER AS $$
BEGIN
    -- 1. Insert into public.profiles (general profile data)
    -- Use email as username if not provided, combine first_name and last_name for full_name
    INSERT INTO public.profiles (id, username, full_name, email, academic_level, avatar_url)
    VALUES (
        NEW.id,
        COALESCE(
            NEW.raw_user_meta_data->>'username',
            NEW.raw_user_meta_data->>'email',
            NEW.email
        ),
        COALESCE(
            NEW.raw_user_meta_data->>'full_name',
            CASE 
                WHEN NEW.raw_user_meta_data ? 'first_name' AND NEW.raw_user_meta_data ? 'last_name' 
                THEN (NEW.raw_user_meta_data->>'first_name') || ' ' || (NEW.raw_user_meta_data->>'last_name')
                ELSE NEW.raw_user_meta_data->>'name'
            END,
            NEW.email
        ),
        NEW.email,
        NEW.raw_user_meta_data->>'academic_level',
        NEW.raw_user_meta_data->>'avatar_url'
    )
    ON CONFLICT (id) DO UPDATE SET
        username = EXCLUDED.username,
        full_name = EXCLUDED.full_name,
        email = COALESCE(EXCLUDED.email, profiles.email),
        academic_level = COALESCE(EXCLUDED.academic_level, profiles.academic_level),
        avatar_url = EXCLUDED.avatar_url,
        updated_at = NOW();

    -- 2. Insert into public.student_profiles (extended student data)
    -- Only if the metadata contains student-specific fields
    IF NEW.raw_user_meta_data ? 'first_name' AND NEW.raw_user_meta_data ? 'student_phone' THEN
        INSERT INTO public.student_profiles (
            user_id,
            first_name,
            last_name,
            student_phone,
            parent_phone,
            academic_level,
            secondary_level
        ) VALUES (
            NEW.id,
            NEW.raw_user_meta_data->>'first_name',
            NEW.raw_user_meta_data->>'last_name',
            NEW.raw_user_meta_data->>'student_phone',
            NEW.raw_user_meta_data->>'parent_phone',
            NEW.raw_user_meta_data->>'academic_level',
            NEW.raw_user_meta_data->>'secondary_level'
        )
        ON CONFLICT (user_id) DO UPDATE SET
            first_name = EXCLUDED.first_name,
            last_name = EXCLUDED.last_name,
            student_phone = EXCLUDED.student_phone,
            parent_phone = EXCLUDED.parent_phone,
            academic_level = EXCLUDED.academic_level,
            secondary_level = EXCLUDED.secondary_level,
            updated_at = NOW();
    END IF;
    
    RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Recreate the trigger
CREATE TRIGGER on_auth_user_created
    AFTER INSERT ON auth.users
    FOR EACH ROW
    EXECUTE FUNCTION public.handle_new_user();

-- ============================================
-- Verification Query (run this to verify the fix)
-- ============================================
-- Check that the trigger exists and is active
SELECT 
    trigger_name,
    event_manipulation,
    event_object_table,
    action_statement
FROM information_schema.triggers
WHERE trigger_name = 'on_auth_user_created';

-- Check that the function exists
SELECT 
    routine_name,
    routine_type
FROM information_schema.routines
WHERE routine_name = 'handle_new_user' AND routine_schema = 'public';

-- ============================================
-- BACKFILL: Fix existing users missing academic_level in profiles
-- ============================================
-- Copy academic_level from user_metadata to profiles for all users
UPDATE public.profiles p
SET academic_level = u.raw_user_meta_data->>'academic_level'
FROM auth.users u
WHERE p.id = u.id
  AND (p.academic_level IS NULL OR p.academic_level = '')
  AND u.raw_user_meta_data->>'academic_level' IS NOT NULL
  AND u.raw_user_meta_data->>'academic_level' != '';

-- Also backfill email for profiles that are missing it
UPDATE public.profiles p
SET email = u.email
FROM auth.users u
WHERE p.id = u.id
  AND (p.email IS NULL OR p.email = '')
  AND u.email IS NOT NULL;
