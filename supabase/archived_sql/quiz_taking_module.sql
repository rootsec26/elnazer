-- ============================================================
-- QUIZ TAKING MODULE - Database Schema
-- Run this in Supabase SQL Editor
-- ============================================================

-- ============================================================
-- 1. quizzes table (already exists, add missing columns if needed)
-- ============================================================

-- Check if tables exist and create if not
CREATE TABLE IF NOT EXISTS public.quizzes (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    title TEXT NOT NULL,
    description TEXT,
    duration_seconds INTEGER DEFAULT 600,
    max_attempts INTEGER,
    status TEXT DEFAULT 'draft' CHECK (status IN ('draft', 'active', 'archived')),
    created_at TIMESTAMPTZ DEFAULT now(),
    updated_at TIMESTAMPTZ DEFAULT now()
);

-- Add duration_column if it doesn't exist (for backward compatibility)
DO $$ 
BEGIN
    IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'quizzes' AND column_name = 'duration_seconds') THEN
        ALTER TABLE public.quizzes ADD COLUMN duration_seconds INTEGER DEFAULT 600;
    END IF;
END $$;

-- ============================================================
-- 2. quiz_questions table
-- ============================================================

CREATE TABLE IF NOT EXISTS public.quiz_questions (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    quiz_id UUID NOT NULL REFERENCES public.quizzes(id) ON DELETE CASCADE,
    question_text TEXT NOT NULL,
    options JSONB NOT NULL DEFAULT '[]',
    correct_option INTEGER NOT NULL DEFAULT 0,
    explanation TEXT,
    image_url TEXT,
    order_index INTEGER DEFAULT 0,
    points INTEGER DEFAULT 1,
    created_at TIMESTAMPTZ DEFAULT now()
);

-- Add points column if it doesn't exist
DO $$ 
BEGIN
    IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'quiz_questions' AND column_name = 'points') THEN
        ALTER TABLE public.quiz_questions ADD COLUMN points INTEGER DEFAULT 1;
    END IF;
END $$;

-- ============================================================
-- 3. quiz_attempts table
-- ============================================================

CREATE TABLE IF NOT EXISTS public.quiz_attempts (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    quiz_id UUID NOT NULL REFERENCES public.quizzes(id) ON DELETE CASCADE,
    user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    score INTEGER DEFAULT 0,
    total_questions INTEGER DEFAULT 0,
    answers JSONB DEFAULT '[]',
    started_at TIMESTAMPTZ DEFAULT now(),
    finished_at TIMESTAMPTZ,
    time_taken_seconds INTEGER,
    created_at TIMESTAMPTZ DEFAULT now()
);

-- Add indexes for better performance
CREATE INDEX IF NOT EXISTS idx_quiz_attempts_user_id ON public.quiz_attempts(user_id);
CREATE INDEX IF NOT EXISTS idx_quiz_attempts_quiz_id ON public.quiz_attempts(quiz_id);
CREATE INDEX IF NOT EXISTS idx_quiz_questions_quiz_id ON public.quiz_questions(quiz_id);

-- ============================================================
-- 4. RLS Policies
-- ============================================================

-- Enable RLS
ALTER TABLE public.quizzes ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.quiz_questions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.quiz_attempts ENABLE ROW LEVEL SECURITY;

-- Drop existing policies if they exist
DROP POLICY IF EXISTS "Anyone can view active quizzes" ON public.quizzes;
DROP POLICY IF EXISTS "Admins can manage quizzes" ON public.quizzes;
DROP POLICY IF EXISTS "Anyone can view quiz questions" ON public.quiz_questions;
DROP POLICY IF EXISTS "Admins can manage quiz questions" ON public.quiz_questions;
DROP POLICY IF EXISTS "Users can view own quiz attempts" ON public.quiz_attempts;
DROP POLICY IF EXISTS "Users can create own quiz attempts" ON public.quiz_attempts;
DROP POLICY IF EXISTS "Admins can view all quiz attempts" ON public.quiz_attempts;

-- Quizzes: Anyone authenticated can view active quizzes
CREATE POLICY "Anyone can view active quizzes" ON public.quizzes
    FOR SELECT
    TO authenticated
    USING (status = 'active' OR EXISTS (
        SELECT 1 FROM public.admins WHERE user_id = auth.uid()
    ));

-- Quizzes: Admins can manage
CREATE POLICY "Admins can manage quizzes" ON public.quizzes
    FOR ALL
    TO authenticated
    USING (EXISTS (
        SELECT 1 FROM public.admins WHERE user_id = auth.uid()
    ));

-- Quiz Questions: Anyone authenticated can view questions for active quizzes
CREATE POLICY "Anyone can view quiz questions" ON public.quiz_questions
    FOR SELECT
    TO authenticated
    USING (EXISTS (
        SELECT 1 FROM public.quizzes q 
        WHERE q.id = quiz_questions.quiz_id 
        AND (q.status = 'active' OR EXISTS (
            SELECT 1 FROM public.admins WHERE user_id = auth.uid()
        ))
    ));

-- Quiz Questions: Admins can manage
CREATE POLICY "Admins can manage quiz questions" ON public.quiz_questions
    FOR ALL
    TO authenticated
    USING (EXISTS (
        SELECT 1 FROM public.admins WHERE user_id = auth.uid()
    ));

-- Quiz Attempts: Users can view their own attempts
CREATE POLICY "Users can view own quiz attempts" ON public.quiz_attempts
    FOR SELECT
    TO authenticated
    USING (auth.uid() = user_id);

-- Quiz Attempts: Users can create their own attempts
CREATE POLICY "Users can create own quiz attempts" ON public.quiz_attempts
    FOR INSERT
    TO authenticated
    WITH CHECK (auth.uid() = user_id);

-- Quiz Attempts: Users can update their own attempts (for saving progress)
CREATE POLICY "Users can update own quiz attempts" ON public.quiz_attempts
    FOR UPDATE
    TO authenticated
    USING (auth.uid() = user_id);

-- Quiz Attempts: Admins can view all attempts
CREATE POLICY "Admins can view all quiz attempts" ON public.quiz_attempts
    FOR SELECT
    TO authenticated
    USING (EXISTS (
        SELECT 1 FROM public.admins WHERE user_id = auth.uid()
    ));

-- ============================================================
-- 5. Helper function to save quiz attempt progress
-- ============================================================

CREATE OR REPLACE FUNCTION public.save_quiz_progress(
    p_quiz_id UUID,
    p_user_id UUID,
    p_answers JSONB,
    p_current_question INTEGER,
    p_marked_questions INTEGER[]
)
RETURNS UUID AS $$
DECLARE
    v_attempt_id UUID;
BEGIN
    -- Try to find an existing in-progress attempt
    SELECT id INTO v_attempt_id
    FROM public.quiz_attempts
    WHERE quiz_id = p_quiz_id 
    AND user_id = p_user_id
    AND finished_at IS NULL
    ORDER BY created_at DESC
    LIMIT 1;
    
    -- Create new attempt if none exists
    IF v_attempt_id IS NULL THEN
        INSERT INTO public.quiz_attempts (quiz_id, user_id, answers, started_at)
        VALUES (p_quiz_id, p_user_id, p_answers, now())
        RETURNING id INTO v_attempt_id;
    ELSE
        -- Update existing attempt
        UPDATE public.quiz_attempts
        SET answers = p_answers,
            updated_at = now()
        WHERE id = v_attempt_id;
    END IF;
    
    RETURN v_attempt_id;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- ============================================================
-- 6. Verification
-- ============================================================

SELECT 
    schemaname,
    tablename,
    policyname,
    permissive,
    roles,
    cmd
FROM pg_policies
WHERE tablename IN ('quizzes', 'quiz_questions', 'quiz_attempts')
ORDER BY tablename, policyname;

SELECT 'Quiz Taking module schema created successfully!' AS status;
