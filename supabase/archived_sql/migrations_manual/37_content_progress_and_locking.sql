-- 1. Content progress table for tracking completion
CREATE TABLE IF NOT EXISTS public.content_progress (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    content_type TEXT NOT NULL CHECK (content_type IN ('video', 'quiz', 'file', 'summary')),
    content_id UUID NOT NULL,
    course_id UUID NOT NULL REFERENCES courses(id) ON DELETE CASCADE,
    completion_percentage NUMERIC(5,2) DEFAULT 0 CHECK (completion_percentage >= 0 AND completion_percentage <= 100),
    quiz_score NUMERIC(5,2) CHECK (quiz_score >= 0 AND quiz_score <= 100),
    is_completed BOOLEAN DEFAULT false,
    completed_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW(),
    UNIQUE(user_id, content_type, content_id)
);

-- Indexes for fast lookups
CREATE INDEX IF NOT EXISTS idx_content_progress_user_course
ON public.content_progress (user_id, course_id);

CREATE INDEX IF NOT EXISTS idx_content_progress_user_content
ON public.content_progress (user_id, content_type, content_id);

CREATE INDEX IF NOT EXISTS idx_content_progress_course_completed
ON public.content_progress (course_id, is_completed);

-- 2. RLS policies
ALTER TABLE public.content_progress ENABLE ROW LEVEL SECURITY;

-- Students can read their own progress
CREATE POLICY "Students can read own progress"
ON public.content_progress FOR SELECT
USING (auth.uid() = user_id);

-- Students can insert their own progress
CREATE POLICY "Students can insert own progress"
ON public.content_progress FOR INSERT
WITH CHECK (auth.uid() = user_id);

-- Students can update their own progress
CREATE POLICY "Students can update own progress"
ON public.content_progress FOR UPDATE
USING (auth.uid() = user_id);

-- Admins can read all progress
CREATE POLICY "Admins can read all progress"
ON public.content_progress FOR SELECT
USING (
    EXISTS (
        SELECT 1 FROM public.admins
        WHERE user_id = auth.uid()
    )
);

-- 3. Function to update progress and auto-set completion
CREATE OR REPLACE FUNCTION public.update_content_progress(
    p_user_id UUID,
    p_content_type TEXT,
    p_content_id UUID,
    p_course_id UUID,
    p_completion_percentage NUMERIC DEFAULT NULL,
    p_quiz_score NUMERIC DEFAULT NULL
)
RETURNS JSON
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
    v_is_completed BOOLEAN := false;
    v_completed_at TIMESTAMPTZ := NULL;
BEGIN
    -- Determine completion based on content type
    IF p_content_type = 'video' AND p_completion_percentage >= 85 THEN
        v_is_completed := true;
        v_completed_at := NOW();
    ELSIF p_content_type = 'quiz' AND p_quiz_score >= 60 THEN
        v_is_completed := true;
        v_completed_at := NOW();
    END IF;

    -- Upsert progress record
    INSERT INTO public.content_progress (
        user_id, content_type, content_id, course_id,
        completion_percentage, quiz_score, is_completed, completed_at
    ) VALUES (
        p_user_id, p_content_type, p_content_id, p_course_id,
        p_completion_percentage, p_quiz_score, v_is_completed, v_completed_at
    )
    ON CONFLICT (user_id, content_type, content_id) DO UPDATE SET
        completion_percentage = COALESCE(EXCLUDED.completion_percentage, content_progress.completion_percentage),
        quiz_score = COALESCE(EXCLUDED.quiz_score, content_progress.quiz_score),
        is_completed = EXCLUDED.is_completed OR content_progress.is_completed,
        completed_at = COALESCE(EXCLUDED.completed_at, content_progress.completed_at),
        updated_at = NOW();

    RETURN json_build_object(
        'success', true,
        'is_completed', v_is_completed,
        'completed_at', v_completed_at
    );
END;
$$;

-- 4. Function to check access to content (sequential locking)
CREATE OR REPLACE FUNCTION public.check_content_access(
    p_user_id UUID,
    p_content_type TEXT,
    p_content_id UUID,
    p_course_id UUID
)
RETURNS JSON
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
    v_prev_content RECORD;
    v_prev_progress RECORD;
    v_has_access BOOLEAN := true;
    v_lock_reason TEXT := NULL;
BEGIN
    -- Build unified content sequence for the course
    -- Videos come first (by order_index), then quizzes (by created_at)
    WITH course_content AS (
        -- Videos
        SELECT
            'video' AS content_type,
            cv.id AS content_id,
            cv.order_index AS seq_position
        FROM public.course_videos cv
        WHERE cv.course_id = p_course_id

        UNION ALL

        -- Quizzes (position after all videos)
        SELECT
            'quiz' AS content_type,
            q.id AS content_id,
            (SELECT COALESCE(MAX(cv2.order_index), -1) + 1 FROM public.course_videos cv2 WHERE cv2.course_id = p_course_id)
            + ROW_NUMBER() OVER (ORDER BY q.created_at) AS seq_position
        FROM public.quizzes q
        WHERE q.course_id = p_course_id
    ),
    ordered_content AS (
        SELECT *, ROW_NUMBER() OVER (ORDER BY seq_position, content_type) AS rn
        FROM course_content
    )
    -- Find the previous content item
    SELECT oc.content_type, oc.content_id
    INTO v_prev_content
    FROM ordered_content oc
    WHERE oc.rn < (
        SELECT oc2.rn FROM ordered_content oc2
        WHERE oc2.content_type = p_content_type AND oc2.content_id = p_content_id
    )
    ORDER BY oc.rn DESC
    LIMIT 1;

    -- If there's no previous content, allow access (first item)
    IF v_prev_content IS NULL THEN
        RETURN json_build_object('has_access', true, 'lock_reason', NULL);
    END IF;

    -- Check progress of previous content
    SELECT * INTO v_prev_progress
    FROM public.content_progress
    WHERE user_id = p_user_id
      AND content_type = v_prev_content.content_type
      AND content_id = v_prev_content.content_id;

    -- If no progress record or not completed, deny access
    IF v_prev_progress IS NULL OR NOT v_prev_progress.is_completed THEN
        v_has_access := false;
        IF v_prev_content.content_type = 'video' THEN
            v_lock_reason := 'Complete the previous video (watch at least 85%) to unlock this content.';
        ELSIF v_prev_content.content_type = 'quiz' THEN
            v_lock_reason := 'Pass the previous quiz (score at least 60%) to unlock this content.';
        END IF;
    END IF;

    RETURN json_build_object(
        'has_access', v_has_access,
        'lock_reason', v_lock_reason,
        'prev_content_type', v_prev_content.content_type,
        'prev_content_id', v_prev_content.content_id
    );
END;
$$;
