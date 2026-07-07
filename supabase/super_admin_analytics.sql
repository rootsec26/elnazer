-- ============================================================
-- SUPER ADMIN ANALYTICS TABLES
-- Video Progress Tracking + Quiz Scores + User Activity
-- Run this in Supabase SQL Editor
-- ============================================================

-- ============================================
-- 1. VIDEO PROGRESS/WATCH HISTORY TABLE
-- ============================================
CREATE TABLE IF NOT EXISTS public.video_progress (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    video_id UUID NOT NULL REFERENCES public.course_videos(id) ON DELETE CASCADE,
    course_id UUID NOT NULL REFERENCES public.courses(id) ON DELETE CASCADE,
    progress_seconds INTEGER DEFAULT 0,
    duration_seconds INTEGER,
    is_completed BOOLEAN DEFAULT false,
    completed_at TIMESTAMPTZ,
    last_watched_at TIMESTAMPTZ DEFAULT NOW(),
    watch_count INTEGER DEFAULT 1,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW(),
    UNIQUE(user_id, video_id)
);

-- Indexes for video progress
CREATE INDEX IF NOT EXISTS idx_video_progress_user_id ON public.video_progress(user_id);
CREATE INDEX IF NOT EXISTS idx_video_progress_video_id ON public.video_progress(video_id);
CREATE INDEX IF NOT EXISTS idx_video_progress_course_id ON public.video_progress(course_id);
CREATE INDEX IF NOT EXISTS idx_video_progress_completed ON public.video_progress(is_completed);
CREATE INDEX IF NOT EXISTS idx_video_progress_last_watched ON public.video_progress(last_watched_at);

-- Enable RLS
ALTER TABLE public.video_progress ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.video_progress FORCE ROW LEVEL SECURITY;

-- Users can see own progress, admins see all
DROP POLICY IF EXISTS "Users can view own video progress" ON public.video_progress;
CREATE POLICY "Users can view own video progress" ON public.video_progress
    FOR SELECT USING (auth.uid() = user_id OR 
        EXISTS (SELECT 1 FROM public.admins a WHERE a.user_id = auth.uid()));

DROP POLICY IF EXISTS "Users can update own video progress" ON public.video_progress;
CREATE POLICY "Users can update own video progress" ON public.video_progress
    FOR INSERT WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "Users can modify own video progress" ON public.video_progress;
CREATE POLICY "Users can modify own video progress" ON public.video_progress
    FOR UPDATE USING (auth.uid() = user_id);

-- ============================================
-- 2. QUIZ DETAILED ATTEMPTS (for tracking scores)
-- ============================================
-- Ensure quiz_attempts has all needed columns
ALTER TABLE public.quiz_attempts 
    ADD COLUMN IF NOT EXISTS correct_answers INTEGER DEFAULT 0,
    ADD COLUMN IF NOT EXISTS wrong_answers INTEGER DEFAULT 0,
    ADD COLUMN IF NOT EXISTS time_taken_seconds INTEGER,
    ADD COLUMN IF NOT EXISTS percentage_score DECIMAL(5,2),
    ADD COLUMN IF NOT EXISTS cheat_violations INTEGER DEFAULT 0;

-- Update existing records to calculate percentage
UPDATE public.quiz_attempts 
SET percentage_score = CASE 
    WHEN total_questions > 0 THEN ROUND((score::DECIMAL / total_questions) * 100, 2)
    ELSE 0 
END
WHERE percentage_score IS NULL AND total_questions > 0;

-- Index for score tracking
CREATE INDEX IF NOT EXISTS idx_quiz_attempts_score ON public.quiz_attempts(percentage_score);
CREATE INDEX IF NOT EXISTS idx_quiz_attempts_completed_at ON public.quiz_attempts(completed_at);

-- ============================================
-- 3. USER ACTIVITY LOG (for super admin monitoring)
-- ============================================
CREATE TABLE IF NOT EXISTS public.user_activity_log (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    activity_type TEXT NOT NULL CHECK (activity_type IN (
        'video_watch', 'quiz_complete', 'file_download', 'summary_read', 
        'course_enroll', 'login', 'logout'
    )),
    entity_id UUID,
    entity_type TEXT,
    metadata JSONB,
    ip_address TEXT,
    user_agent TEXT,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_user_activity_user_id ON public.user_activity_log(user_id);
CREATE INDEX IF NOT EXISTS idx_user_activity_type ON public.user_activity_log(activity_type);
CREATE INDEX IF NOT EXISTS idx_user_activity_created ON public.user_activity_log(created_at);

ALTER TABLE public.user_activity_log ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.user_activity_log FORCE ROW LEVEL SECURITY;

-- Only admins can view activity logs
DROP POLICY IF EXISTS "Only admins can view activity logs" ON public.user_activity_log;
CREATE POLICY "Only admins can view activity logs" ON public.user_activity_log
    FOR SELECT USING (EXISTS (SELECT 1 FROM public.admins a WHERE a.user_id = auth.uid()));

DROP POLICY IF EXISTS "Users can create own activity" ON public.user_activity_log;
CREATE POLICY "Users can create own activity" ON public.user_activity_log
    FOR INSERT WITH CHECK (auth.uid() = user_id);

-- ============================================
-- 4. FUNCTIONS FOR SUPER ADMIN ANALYTICS
-- ============================================

-- Function to get video completion stats for a course
CREATE OR REPLACE FUNCTION public.get_course_video_stats(p_course_id UUID)
RETURNS TABLE (
    video_id UUID,
    video_title TEXT,
    total_views BIGINT,
    completed_count BIGINT,
    completion_rate DECIMAL(5,2),
    avg_watch_time INTEGER
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
    RETURN QUERY
    SELECT 
        cv.id as video_id,
        cv.title as video_title,
        COUNT(vp.id) as total_views,
        COUNT(CASE WHEN vp.is_completed THEN 1 END) as completed_count,
        CASE 
            WHEN COUNT(vp.id) > 0 THEN 
                ROUND((COUNT(CASE WHEN vp.is_completed THEN 1 END)::DECIMAL / COUNT(vp.id)) * 100, 2)
            ELSE 0 
        END as completion_rate,
        COALESCE(AVG(vp.progress_seconds), 0)::INTEGER as avg_watch_time
    FROM public.course_videos cv
    LEFT JOIN public.video_progress vp ON vp.video_id = cv.id
    WHERE cv.course_id = p_course_id
    GROUP BY cv.id, cv.title
    ORDER BY total_views DESC;
END;
$$;

-- Function to get quiz results with user details
CREATE OR REPLACE FUNCTION public.get_quiz_detailed_results(p_quiz_id UUID)
RETURNS TABLE (
    attempt_id UUID,
    user_id UUID,
    user_email TEXT,
    user_name TEXT,
    score INTEGER,
    total_questions INTEGER,
    correct_answers INTEGER,
    wrong_answers INTEGER,
    percentage_score DECIMAL(5,2),
    time_taken_seconds INTEGER,
    completed_at TIMESTAMPTZ
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
    RETURN QUERY
    SELECT 
        qa.id as attempt_id,
        qa.user_id,
        p.email as user_email,
        p.display_name as user_name,
        qa.score,
        qa.total_questions,
        qa.correct_answers,
        qa.wrong_answers,
        qa.percentage_score,
        qa.time_taken_seconds,
        qa.completed_at
    FROM public.quiz_attempts qa
    LEFT JOIN public.profiles p ON p.id = qa.user_id
    WHERE qa.quiz_id = p_quiz_id
    ORDER BY qa.percentage_score DESC, qa.completed_at DESC;
END;
$$;

-- Function to get user activity summary (daily)
CREATE OR REPLACE FUNCTION public.get_daily_user_activity(p_date DATE DEFAULT CURRENT_DATE)
RETURNS TABLE (
    activity_type TEXT,
    total_count BIGINT,
    unique_users BIGINT
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
    RETURN QUERY
    SELECT 
        ua.activity_type,
        COUNT(*) as total_count,
        COUNT(DISTINCT ua.user_id) as unique_users
    FROM public.user_activity_log ua
    WHERE DATE(ua.created_at) = p_date
    GROUP BY ua.activity_type
    ORDER BY total_count DESC;
END;
$$;

-- Function to get all courses progress overview
CREATE OR REPLACE FUNCTION public.get_all_courses_progress()
RETURNS TABLE (
    course_id UUID,
    course_title TEXT,
    total_videos BIGINT,
    total_students BIGINT,
    avg_completion_rate DECIMAL(5,2),
    total_video_views BIGINT
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
    RETURN QUERY
    SELECT 
        c.id as course_id,
        c.title as course_title,
        COUNT(DISTINCT cv.id) as total_videos,
        COUNT(DISTINCT vp.user_id) as total_students,
        COALESCE(
            ROUND(
                (COUNT(CASE WHEN vp.is_completed THEN 1 END)::DECIMAL / NULLIF(COUNT(vp.id), 0)) * 100, 
                2
            ), 
            0
        ) as avg_completion_rate,
        COUNT(vp.id) as total_video_views
    FROM public.courses c
    LEFT JOIN public.course_videos cv ON cv.course_id = c.id
    LEFT JOIN public.video_progress vp ON vp.video_id = cv.id
    GROUP BY c.id, c.title
    ORDER BY total_students DESC;
END;
$$;

-- ============================================
-- 5. VIEWS FOR EASY ACCESS
-- ============================================

-- View: Video completion overview
CREATE OR REPLACE VIEW public.video_completion_stats AS
SELECT 
    cv.id as video_id,
    cv.title as video_title,
    c.id as course_id,
    c.title as course_title,
    COUNT(vp.id) as total_views,
    COUNT(CASE WHEN vp.is_completed THEN 1 END) as completed_views,
    CASE 
        WHEN COUNT(vp.id) > 0 THEN 
            ROUND((COUNT(CASE WHEN vp.is_completed THEN 1 END)::DECIMAL / COUNT(vp.id)) * 100, 2)
        ELSE 0 
    END as completion_percentage,
    COALESCE(AVG(vp.progress_seconds), 0)::INTEGER as avg_watch_seconds
FROM public.course_videos cv
JOIN public.courses c ON c.id = cv.course_id
LEFT JOIN public.video_progress vp ON vp.video_id = cv.id
GROUP BY cv.id, cv.title, c.id, c.title;

-- View: Quiz performance overview
CREATE OR REPLACE VIEW public.quiz_performance_stats AS
SELECT 
    q.id as quiz_id,
    q.title as quiz_title,
    q.subject,
    COUNT(qa.id) as total_attempts,
    COALESCE(AVG(qa.percentage_score), 0) as avg_score,
    COALESCE(MAX(qa.percentage_score), 0) as highest_score,
    COALESCE(MIN(qa.percentage_score), 0) as lowest_score,
    COALESCE(AVG(qa.time_taken_seconds), 0)::INTEGER as avg_time_seconds
FROM public.quizzes q
LEFT JOIN public.quiz_attempts qa ON qa.quiz_id = q.id AND qa.completed_at IS NOT NULL
GROUP BY q.id, q.title, q.subject;

-- ============================================
-- 6. GRANT PERMISSIONS
-- ============================================
GRANT SELECT, INSERT, UPDATE, DELETE ON public.video_progress TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.user_activity_log TO authenticated;
GRANT EXECUTE ON FUNCTION public.get_course_video_stats(UUID) TO authenticated;
GRANT EXECUTE ON FUNCTION public.get_quiz_detailed_results(UUID) TO authenticated;
GRANT EXECUTE ON FUNCTION public.get_daily_user_activity(DATE) TO authenticated;
GRANT EXECUTE ON FUNCTION public.get_all_courses_progress() TO authenticated;
GRANT SELECT ON public.video_completion_stats TO authenticated;
GRANT SELECT ON public.quiz_performance_stats TO authenticated;

-- ============================================
-- 7. VERIFY SETUP
-- ============================================
SELECT 
    'video_progress' as table_name, 
    EXISTS (SELECT 1 FROM information_schema.tables WHERE table_schema = 'public' AND table_name = 'video_progress') as exists
UNION ALL SELECT 'user_activity_log', EXISTS (SELECT 1 FROM information_schema.tables WHERE table_schema = 'public' AND table_name = 'user_activity_log')
UNION ALL SELECT 'quiz_attempts (updated)', EXISTS (SELECT 1 FROM information_schema.tables WHERE table_schema = 'public' AND table_name = 'quiz_attempts');

SELECT 'Super Admin Analytics tables and functions created successfully!' as status;
