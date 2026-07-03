-- ============================================
-- PART 4: Add secondary_level and unit_name columns
-- Run this in Supabase SQL Editor
-- ============================================

-- Add secondary_level and unit_name to course_summaries table
ALTER TABLE public.course_summaries
ADD COLUMN IF NOT EXISTS secondary_level TEXT,
ADD COLUMN IF NOT EXISTS unit_name TEXT;

-- Add secondary_level and unit_name to course_videos table
ALTER TABLE public.course_videos
ADD COLUMN IF NOT EXISTS secondary_level TEXT,
ADD COLUMN IF NOT EXISTS unit_name TEXT;

-- Add secondary_level and unit_name to quizzes table
ALTER TABLE public.quizzes
ADD COLUMN IF NOT EXISTS secondary_level TEXT,
ADD COLUMN IF NOT EXISTS unit_name TEXT;

-- Create indexes for better query performance
CREATE INDEX IF NOT EXISTS idx_course_summaries_secondary_level ON public.course_summaries(secondary_level);
CREATE INDEX IF NOT EXISTS idx_course_summaries_unit_name ON public.course_summaries(unit_name);

CREATE INDEX IF NOT EXISTS idx_course_videos_secondary_level ON public.course_videos(secondary_level);
CREATE INDEX IF NOT EXISTS idx_course_videos_unit_name ON public.course_videos(unit_name);

CREATE INDEX IF NOT EXISTS idx_quizzes_secondary_level ON public.quizzes(secondary_level);
CREATE INDEX IF NOT EXISTS idx_quizzes_unit_name ON public.quizzes(unit_name);

-- Update the views to include new columns

-- Drop and recreate course_summaries view if it exists
DROP VIEW IF EXISTS public.course_summaries_view;

-- Create a view for course summaries with course info
CREATE OR REPLACE VIEW public.course_summaries_with_course AS
SELECT 
    cs.*,
    c.title as course_title,
    c.instructor_id
FROM public.course_summaries cs
LEFT JOIN public.courses c ON cs.course_id = c.id;

-- Update quizzes_with_ratings view to include new columns
CREATE OR REPLACE VIEW public.quizzes_with_ratings AS
SELECT 
    q.*,
    COALESCE(AVG(r.rating), 0) AS avg_rating,
    COUNT(r.id) AS reviews_count
FROM public.quizzes q
LEFT JOIN public.reviews r ON q.id = r.quiz_id
GROUP BY q.id;
