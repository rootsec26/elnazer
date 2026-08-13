-- ============================================================
-- Migration 45: Auto-Create Profile Trigger for New Users
-- Created: 2026-08-08
-- Purpose: Ensure every new auth.users row gets a public.profiles
--          row automatically, transferring full_name, email, and
--          academic_level from raw_user_meta_data.
-- ============================================================
-- Safe to run multiple times (idempotent).

-- 1. Drop old trigger + function if they exist
DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
DROP FUNCTION IF EXISTS public.handle_new_user();

-- 2. Create the trigger function
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER AS $$
BEGIN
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
            NEW.raw_user_meta_data->>'name',
            CASE
                WHEN NEW.raw_user_meta_data ? 'first_name' AND NEW.raw_user_meta_data ? 'last_name'
                THEN (NEW.raw_user_meta_data->>'first_name') || ' ' || (NEW.raw_user_meta_data->>'last_name')
                ELSE NULL
            END,
            SPLIT_PART(NEW.email, '@', 1)
        ),
        NEW.email,
        NEW.raw_user_meta_data->>'academic_level',
        NEW.raw_user_meta_data->>'avatar_url'
    )
    ON CONFLICT (id) DO UPDATE SET
        full_name  = COALESCE(EXCLUDED.full_name,  profiles.full_name),
        email      = COALESCE(EXCLUDED.email,      profiles.email),
        academic_level = COALESCE(EXCLUDED.academic_level, profiles.academic_level),
        avatar_url = COALESCE(EXCLUDED.avatar_url, profiles.avatar_url),
        updated_at = NOW();

    -- Also insert into student_profiles if student metadata is present
    IF NEW.raw_user_meta_data ? 'first_name' AND NEW.raw_user_meta_data ? 'student_phone' THEN
        INSERT INTO public.student_profiles (
            user_id, first_name, last_name, student_phone,
            parent_phone, academic_level, secondary_level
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
            first_name     = EXCLUDED.first_name,
            last_name      = EXCLUDED.last_name,
            student_phone  = EXCLUDED.student_phone,
            parent_phone   = EXCLUDED.parent_phone,
            academic_level = EXCLUDED.academic_level,
            secondary_level = EXCLUDED.secondary_level,
            updated_at     = NOW();
    END IF;

    RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- 3. Create the trigger
CREATE TRIGGER on_auth_user_created
    AFTER INSERT ON auth.users
    FOR EACH ROW
    EXECUTE FUNCTION public.handle_new_user();

-- 4. Backfill: ensure existing users have profiles with full_name & academic_level
INSERT INTO public.profiles (id, full_name, email, academic_level)
SELECT
    u.id,
    COALESCE(
        u.raw_user_meta_data->>'full_name',
        u.raw_user_meta_data->>'name',
        CASE
            WHEN u.raw_user_meta_data ? 'first_name' AND u.raw_user_meta_data ? 'last_name'
            THEN (u.raw_user_meta_data->>'first_name') || ' ' || (u.raw_user_meta_data->>'last_name')
            ELSE NULL
        END,
        SPLIT_PART(u.email, '@', 1)
    ),
    u.email,
    u.raw_user_meta_data->>'academic_level'
FROM auth.users u
LEFT JOIN public.profiles p ON p.id = u.id
WHERE p.id IS NULL;

-- Update existing profiles with null full_name or academic_level from metadata
UPDATE public.profiles p
SET
    full_name = COALESCE(
        p.full_name,
        u.raw_user_meta_data->>'full_name',
        u.raw_user_meta_data->>'name',
        CASE
            WHEN u.raw_user_meta_data ? 'first_name' AND u.raw_user_meta_data ? 'last_name'
            THEN (u.raw_user_meta_data->>'first_name') || ' ' || (u.raw_user_meta_data->>'last_name')
            ELSE NULL
        END,
        SPLIT_PART(u.email, '@', 1)
    ),
    email = COALESCE(p.email, u.email),
    academic_level = COALESCE(p.academic_level, u.raw_user_meta_data->>'academic_level')
FROM auth.users u
WHERE p.id = u.id
  AND (p.full_name IS NULL OR p.academic_level IS NULL OR p.email IS NULL);

-- 5. Enable realtime on profiles if not already
DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM pg_publication_tables
        WHERE pubname = 'supabase_realtime' AND tablename = 'profiles' AND schemaname = 'public'
    ) THEN
        ALTER PUBLICATION supabase_realtime ADD TABLE public.profiles;
    END IF;
END
$$;

-- 6. Verification
SELECT trigger_name, event_manipulation, event_object_table
FROM information_schema.triggers
WHERE trigger_name = 'on_auth_user_created';
