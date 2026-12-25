-- ============================================
-- BACKFILL: Fix existing users with missing profile data
-- Run this AFTER fix_registration_trigger.sql
-- ============================================

-- 1. Backfill academic_level from user_metadata to profiles
UPDATE public.profiles p
SET academic_level = u.raw_user_meta_data->>'academic_level'
FROM auth.users u
WHERE p.id = u.id
  AND (p.academic_level IS NULL OR p.academic_level = '')
  AND u.raw_user_meta_data->>'academic_level' IS NOT NULL
  AND u.raw_user_meta_data->>'academic_level' != '';

-- 2. Backfill email from auth.users to profiles
UPDATE public.profiles p
SET email = u.email
FROM auth.users u
WHERE p.id = u.id
  AND (p.email IS NULL OR p.email = '')
  AND u.email IS NOT NULL;

-- 3. Backfill full_name from user_metadata to profiles (where missing)
UPDATE public.profiles p
SET full_name = COALESCE(
  u.raw_user_meta_data->>'full_name',
  u.raw_user_meta_data->>'name',
  p.full_name
)
FROM auth.users u
WHERE p.id = u.id
  AND (p.full_name IS NULL OR p.full_name = '')
  AND (
    u.raw_user_meta_data->>'full_name' IS NOT NULL
    OR u.raw_user_meta_data->>'name' IS NOT NULL
  );

-- 4. Verify results
SELECT
  p.id,
  p.email,
  p.full_name,
  p.academic_level,
  u.raw_user_meta_data->>'academic_level' as metadata_academic_level
FROM public.profiles p
JOIN auth.users u ON p.id = u.id
WHERE p.academic_level IS NULL OR p.academic_level = ''
ORDER BY p.created_at DESC;
