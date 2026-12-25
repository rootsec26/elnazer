-- Migration: Add course_id to quizzes table
-- This allows quizzes to be directly linked to courses (similar to how unit_id works)

-- Add course_id column to quizzes
ALTER TABLE public.quizzes 
ADD COLUMN IF NOT EXISTS course_id UUID REFERENCES public.courses(id) ON DELETE CASCADE;

-- Create index for efficient querying
CREATE INDEX IF NOT EXISTS idx_quizzes_course_id ON public.quizzes(course_id);

-- Update RLS policies to allow course-linked quizzes
-- (Existing policies should work since they check user_id, but let's be safe)

-- Verify the column was added
DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM information_schema.columns 
    WHERE table_name = 'quizzes' AND column_name = 'course_id'
  ) THEN
    RAISE NOTICE 'course_id column added to quizzes table successfully';
  ELSE
    RAISE EXCEPTION 'Failed to add course_id column to quizzes table';
  END IF;
END $$;
