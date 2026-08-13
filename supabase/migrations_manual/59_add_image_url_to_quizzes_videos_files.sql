-- ============================================
-- Add optional image_url columns so quizzes,
-- videos, and files can show a cover image
-- (pasted as an external URL, optional).
-- Run this in Supabase SQL Editor.
-- ============================================

ALTER TABLE public.quizzes
  ADD COLUMN IF NOT EXISTS image_url TEXT;

ALTER TABLE public.course_videos
  ADD COLUMN IF NOT EXISTS image_url TEXT;

ALTER TABLE public.course_files
  ADD COLUMN IF NOT EXISTS image_url TEXT;

ALTER TABLE public.content_items
  ADD COLUMN IF NOT EXISTS image_url TEXT;