-- ============================================
-- MIGRATION: Add academic_level and course_image to courses table
-- This allows filtering courses by student academic level and displaying course images
-- ============================================

-- Add academic_level column to courses table
ALTER TABLE public.courses
ADD COLUMN IF NOT EXISTS academic_level TEXT;

-- Add course_image column to courses table
ALTER TABLE public.courses
ADD COLUMN IF NOT EXISTS course_image TEXT;

-- Add comments for documentation
COMMENT ON COLUMN public.courses.academic_level IS 'Target academic level for this course (e.g., 1st Secondary, 2nd Secondary, 3rd Secondary)';
COMMENT ON COLUMN public.courses.course_image IS 'URL of the course cover image';

-- Create index for efficient filtering by academic_level
CREATE INDEX IF NOT EXISTS idx_courses_academic_level ON public.courses(academic_level);

-- Create composite index for filtering published courses by level
CREATE INDEX IF NOT EXISTS idx_courses_published_academic_level ON public.courses(is_published, academic_level);

-- ============================================
-- EXISTING COURSES: Set default level if needed
-- Uncomment and run the following if you want to set a default level for existing courses:
-- UPDATE public.courses SET academic_level = '3rd Secondary' WHERE academic_level IS NULL;
-- ============================================
