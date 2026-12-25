-- Migration 33: Create grades table, add grade_id / unit_id FKs to quizzes
-- Run ONCE in Supabase SQL Editor.

BEGIN;

-- ============================================
-- 1. Grades table
-- ============================================
CREATE TABLE IF NOT EXISTS public.grades (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    name TEXT NOT NULL UNIQUE,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Seed standard secondary grades
INSERT INTO public.grades (name) VALUES
    ('1st Secondary'),
    ('2nd Secondary'),
    ('3rd Secondary')
ON CONFLICT (name) DO NOTHING;

-- ============================================
-- 2. Add FK columns to quizzes
-- ============================================
ALTER TABLE public.quizzes
    ADD COLUMN IF NOT EXISTS grade_id UUID REFERENCES public.grades(id) ON DELETE SET NULL,
    ADD COLUMN IF NOT EXISTS unit_id UUID REFERENCES public.units(id) ON DELETE SET NULL;

CREATE INDEX IF NOT EXISTS idx_quizzes_grade_id ON public.quizzes(grade_id);
CREATE INDEX IF NOT EXISTS idx_quizzes_unit_id ON public.quizzes(unit_id);

-- ============================================
-- 3. Recreate quizzes_with_ratings view to include new columns
-- ============================================
CREATE OR REPLACE VIEW public.quizzes_with_ratings AS
SELECT
    q.*,
    COALESCE(AVG(r.rating), 0) AS avg_rating,
    COUNT(r.id) AS reviews_count
FROM public.quizzes q
LEFT JOIN public.reviews r ON q.id = r.quiz_id
GROUP BY q.id;

-- ============================================
-- 4. Enable RLS on grades
-- ============================================
ALTER TABLE public.grades ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "grades_select_all" ON public.grades;
CREATE POLICY "grades_select_all" ON public.grades FOR SELECT USING (true);

DROP POLICY IF EXISTS "grades_insert_auth" ON public.grades;
CREATE POLICY "grades_insert_auth" ON public.grades FOR INSERT WITH CHECK (auth.uid() IS NOT NULL);

COMMIT;
