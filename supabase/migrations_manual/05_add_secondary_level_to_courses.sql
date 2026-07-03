-- ============================================
-- MIGRATION: Add secondary_level to courses table
-- This allows filtering courses by student academic level
-- ============================================

-- Add secondary_level column to courses table
ALTER TABLE public.courses
ADD COLUMN IF NOT EXISTS secondary_level TEXT;

-- Add comment for documentation
COMMENT ON COLUMN public.courses.secondary_level IS 'Target academic level for this course (e.g., 1st Secondary, 2nd Secondary, 3rd Secondary)';

-- Create index for efficient filtering
CREATE INDEX IF NOT EXISTS idx_courses_secondary_level ON public.courses(secondary_level);

-- Create composite index for filtering published courses by level
CREATE INDEX IF NOT EXISTS idx_courses_published_secondary_level ON public.courses(is_published, secondary_level);

-- ============================================
-- EXISTING COURSES: Set default level if needed
-- Uncomment and run the following if you want to set a default level for existing courses:
-- UPDATE public.courses SET secondary_level = '3rd Secondary' WHERE secondary_level IS NULL;
-- ============================================
