-- ============================================
-- STUDENT MISTAKES TABLE
-- Tracks unresolved quiz mistakes for review
-- ============================================

CREATE TABLE IF NOT EXISTS public.student_mistakes (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    question_id UUID NOT NULL REFERENCES public.quiz_questions(id) ON DELETE CASCADE,
    quiz_id UUID REFERENCES public.quizzes(id) ON DELETE SET NULL,
    their_answer INTEGER NOT NULL,
    resolved BOOLEAN NOT NULL DEFAULT false,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    UNIQUE(user_id, question_id)
);

-- Index for fast unresolved queries
CREATE INDEX IF NOT EXISTS idx_student_mistakes_unresolved
    ON public.student_mistakes(user_id, resolved)
    WHERE resolved = false;

-- Enable RLS
ALTER TABLE public.student_mistakes ENABLE ROW LEVEL SECURITY;

-- Students can view their own mistakes
CREATE POLICY "Students view own mistakes"
    ON public.student_mistakes
    FOR SELECT
    USING (auth.uid() = user_id);

-- Students can update their own mistakes (to mark resolved)
CREATE POLICY "Students update own mistakes"
    ON public.student_mistakes
    FOR UPDATE
    USING (auth.uid() = user_id)
    WITH CHECK (auth.uid() = user_id);

-- Only admins can insert mistakes
CREATE POLICY "Admins insert mistakes"
    ON public.student_mistakes
    FOR INSERT
    WITH CHECK (
        EXISTS (SELECT 1 FROM public.admins WHERE user_id = auth.uid())
    );
