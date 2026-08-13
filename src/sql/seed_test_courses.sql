-- ============================================================
-- SEED: Single Paid Course for Paywall Testing
-- Run this in Supabase SQL Editor
-- ============================================================

-- Step 1: Delete any previous test courses
DELETE FROM public.courses
WHERE id IN (
  'a1b2c3d4-e5f6-7890-abcd-ef1234567890',
  'b2c3d4e5-f6a7-8901-bcde-f12345678901',
  'c3d4e5f6-a7b8-9012-cdef-123456789012'
);

-- Step 2: Insert the official paid course (50 EGP)
INSERT INTO public.courses (
  id,
  title,
  description,
  instructor_id,
  price,
  is_published,
  academic_level,
  course_image,
  created_at,
  updated_at
)
SELECT
  'd4e5f6a7-b8c9-0123-defa-123456789012'::uuid,
  '3rd Secondary Grammar & Unit 1 Mastery',
  'Comprehensive video lessons, Unit 1 grammar exercises, and exam practice. Covers conditionals, subject-verb agreement, vocabulary formation, and reading comprehension strategies.',
  (SELECT id FROM auth.users LIMIT 1),
  50,
  true,
  '3rd Secondary',
  NULL,
  NOW(),
  NOW()
WHERE NOT EXISTS (
  SELECT 1 FROM public.courses WHERE id = 'd4e5f6a7-b8c9-0123-defa-123456789012'::uuid
);

-- ============================================================
-- Verify: SELECT * FROM public.courses WHERE price > 0;
-- ============================================================
