-- Migration 31: Add points to quiz_questions, add anti-cheat & shuffle columns to quizzes
-- Run this in Supabase SQL Editor

-- ============================================
-- 1. Add points column to quiz_questions
-- ============================================
ALTER TABLE public.quiz_questions ADD COLUMN IF NOT EXISTS points INTEGER DEFAULT 1;

-- ============================================
-- 2. Add advanced quiz control columns to quizzes
-- ============================================
ALTER TABLE public.quizzes ADD COLUMN IF NOT EXISTS anti_cheat_disable_copy BOOLEAN DEFAULT false;
ALTER TABLE public.quizzes ADD COLUMN IF NOT EXISTS anti_cheat_tab_switch_limit INTEGER DEFAULT NULL;
ALTER TABLE public.quizzes ADD COLUMN IF NOT EXISTS shuffle_questions BOOLEAN DEFAULT false;

-- ============================================
-- 3. Add same columns to quiz_display_settings for consistency
-- ============================================
ALTER TABLE public.quiz_display_settings ADD COLUMN IF NOT EXISTS anti_cheat_disable_copy BOOLEAN DEFAULT false;
ALTER TABLE public.quiz_display_settings ADD COLUMN IF NOT EXISTS anti_cheat_tab_switch_limit INTEGER DEFAULT NULL;
ALTER TABLE public.quiz_display_settings ADD COLUMN IF NOT EXISTS shuffle_questions BOOLEAN DEFAULT false;

COMMENT ON COLUMN public.quiz_questions.points IS 'Score weight for this question (default 1)';
COMMENT ON COLUMN public.quizzes.anti_cheat_disable_copy IS 'Disable copy-pasting text during quiz';
COMMENT ON COLUMN public.quizzes.anti_cheat_tab_switch_limit IS 'Max tab switches before auto-submit (NULL = unlimited)';
COMMENT ON COLUMN public.quizzes.shuffle_questions IS 'Randomize question order per student';
