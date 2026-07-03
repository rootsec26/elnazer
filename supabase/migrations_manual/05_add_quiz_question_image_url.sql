-- ============================================
-- Migration: Add image_url column to quiz_questions table
-- ============================================

-- Add image_url column to quiz_questions table
ALTER TABLE public.quiz_questions
ADD COLUMN IF NOT EXISTS image_url TEXT;

-- Add comment for documentation
COMMENT ON COLUMN public.quiz_questions.image_url IS 'Optional image URL for quiz questions';

-- ============================================
-- ALSO UPDATE: schema.sql (source of truth)
-- ============================================
-- Make sure to also update the schema.sql file to include image_url
-- in the quiz_questions table definition:
--
-- CREATE TABLE IF NOT EXISTS public.quiz_questions (
--     id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
--     quiz_id UUID REFERENCES public.quizzes(id) ON DELETE CASCADE,
--     question TEXT NOT NULL,
--     options JSONB NOT NULL,
--     correct_answer INTEGER NOT NULL,
--     explanation TEXT,
--     image_url TEXT,  -- <-- ADD THIS LINE
--     order_index INTEGER
-- );
