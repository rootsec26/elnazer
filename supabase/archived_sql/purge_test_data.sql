-- ============================================================
-- Purge Test Data Script
-- Run this in Supabase SQL Editor
-- ============================================================
-- WARNING: This script will permanently delete test accounts and their data
-- Make sure you want to proceed before running this

-- ============================================================
-- 1. Delete quiz_attempts for test accounts
-- ============================================================
DELETE FROM public.quiz_attempts
WHERE user_id IN (
    SELECT id FROM auth.users 
    WHERE email LIKE '%test%' 
    OR email LIKE '%dummy%'
    OR raw_user_meta_data ? 'is_test_account'
    AND (raw_user_meta_data->>'is_test_account')::boolean = true
);

-- ============================================================
-- 2. Delete student_profiles for test accounts
-- ============================================================
DELETE FROM public.student_profiles
WHERE user_id IN (
    SELECT id FROM auth.users 
    WHERE email LIKE '%test%' 
    OR email LIKE '%dummy%'
    OR raw_user_meta_data ? 'is_test_account'
    AND (raw_user_meta_data->>'is_test_account')::boolean = true
);

-- ============================================================
-- 3. Delete test accounts from auth.users
-- ============================================================
-- Note: Deleting from auth.users requires service role key
-- This will be done via the Supabase dashboard or API

-- ============================================================
-- 4. Clean up any other test-related data
-- ============================================================
-- Delete test summaries
DELETE FROM public.summaries
WHERE user_id IN (
    SELECT id FROM auth.users 
    WHERE email LIKE '%test%' 
    OR email LIKE '%dummy%'
    OR raw_user_meta_data ? 'is_test_account'
    AND (raw_user_meta_data->>'is_test_account')::boolean = true
);

-- Delete test reviews
DELETE FROM public.reviews
WHERE user_id IN (
    SELECT id FROM auth.users 
    WHERE email LIKE '%test%' 
    OR email LIKE '%dummy%'
    OR raw_user_meta_data ? 'is_test_account'
    AND (raw_user_meta_data->>'is_test_account')::boolean = true
);

-- ============================================================
-- 5. Verification query
-- ============================================================
SELECT 
    'Test data purge completed' as status,
    (SELECT COUNT(*) FROM public.quiz_attempts) as remaining_quiz_attempts,
    (SELECT COUNT(*) FROM public.student_profiles) as remaining_student_profiles,
    (SELECT COUNT(*) FROM public.summaries) as remaining_summaries,
    (SELECT COUNT(*) FROM public.reviews) as remaining_reviews;
