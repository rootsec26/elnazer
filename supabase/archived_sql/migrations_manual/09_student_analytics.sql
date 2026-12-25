-- ============================================
-- STUDENT ANALYTICS & PROGRESS TRACKING SYSTEM
-- ============================================

-- ============================================
-- 1. GAMIFICATION FIELDS FOR PROFILES
-- ============================================

-- Add points and level columns to profiles table
ALTER TABLE public.profiles 
ADD COLUMN IF NOT EXISTS points INTEGER DEFAULT 0,
ADD COLUMN IF NOT EXISTS level INTEGER DEFAULT 1,
ADD COLUMN IF NOT EXISTS total_study_minutes INTEGER DEFAULT 0,
ADD COLUMN IF NOT EXISTS streak_days INTEGER DEFAULT 0,
ADD COLUMN IF NOT EXISTS last_activity_date DATE;

-- ============================================
-- 2. LECTURE PROGRESS TRACKING TABLE
-- ============================================

CREATE TABLE IF NOT EXISTS public.lecture_progress (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    student_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    course_id UUID NOT NULL REFERENCES public.courses(id) ON DELETE CASCADE,
    video_id UUID REFERENCES public.course_videos(id) ON DELETE CASCADE,
    summary_id UUID REFERENCES public.course_summaries(id) ON DELETE CASCADE,
    content_type TEXT NOT NULL CHECK (content_type IN ('video', 'summary')),
    is_completed BOOLEAN DEFAULT false,
    progress_percentage INTEGER DEFAULT 0 CHECK (progress_percentage >= 0 AND progress_percentage <= 100),
    watched_duration INTEGER DEFAULT 0, -- in seconds
    total_duration INTEGER, -- in seconds
    completed_at TIMESTAMPTZ,
    last_watched_at TIMESTAMPTZ DEFAULT NOW(),
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW(),
    UNIQUE(student_id, video_id, summary_id)
);

-- ============================================
-- 3. QUIZ SCORES HISTORY TABLE (for analytics)
-- ============================================

CREATE TABLE IF NOT EXISTS public.student_quiz_history (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    student_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    quiz_id UUID NOT NULL REFERENCES public.quizzes(id) ON DELETE CASCADE,
    attempt_id UUID REFERENCES public.quiz_attempts(id) ON DELETE SET NULL,
    score INTEGER NOT NULL,
    total_questions INTEGER NOT NULL,
    percentage DECIMAL(5,2) NOT NULL,
    taken_at TIMESTAMPTZ DEFAULT NOW(),
    created_at TIMESTAMPTZ DEFAULT NOW()
);

-- ============================================
-- 4. ACHIEVEMENTS/BADGES TABLE
-- ============================================

CREATE TABLE IF NOT EXISTS public.achievements (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    name TEXT NOT NULL,
    description TEXT NOT NULL,
    icon TEXT,
    points_reward INTEGER DEFAULT 0,
    condition_type TEXT NOT NULL CHECK (condition_type IN ('lectures_completed', 'quiz_score', 'study_hours', 'streak_days', 'perfect_score')),
    condition_value INTEGER NOT NULL,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Student achievements junction table
CREATE TABLE IF NOT EXISTS public.student_achievements (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    student_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    achievement_id UUID NOT NULL REFERENCES public.achievements(id) ON DELETE CASCADE,
    earned_at TIMESTAMPTZ DEFAULT NOW(),
    UNIQUE(student_id, achievement_id)
);

-- ============================================
-- 5. COURSE ENROLLMENT PROGRESS VIEW
-- ============================================

CREATE OR REPLACE VIEW public.course_enrollment_progress AS
SELECT 
    e.id as enrollment_id,
    e.student_id,
    e.course_id,
    e.status as enrollment_status,
    c.title as course_title,
    c.instructor_id,
    p.full_name as instructor_name,
    -- Total content counts
    COUNT(DISTINCT cv.id) as total_videos,
    COUNT(DISTINCT cs.id) as total_summaries,
    (COUNT(DISTINCT cv.id) + COUNT(DISTINCT cs.id)) as total_content,
    -- Completed content counts
    COUNT(DISTINCT lp_video.id) FILTER (WHERE lp_video.is_completed = true) as completed_videos,
    COUNT(DISTINCT lp_summary.id) FILTER (WHERE lp_summary.is_completed = true) as completed_summaries,
    (COUNT(DISTINCT lp_video.id) FILTER (WHERE lp_video.is_completed = true) + 
     COUNT(DISTINCT lp_summary.id) FILTER (WHERE lp_summary.is_completed = true)) as completed_content,
    -- Progress percentage
    CASE 
        WHEN (COUNT(DISTINCT cv.id) + COUNT(DISTINCT cs.id)) > 0 
        THEN ROUND(
            (COUNT(DISTINCT lp_video.id) FILTER (WHERE lp_video.is_completed = true) + 
             COUNT(DISTINCT lp_summary.id) FILTER (WHERE lp_summary.is_completed = true))::numeric * 100 / 
            (COUNT(DISTINCT cv.id) + COUNT(DISTINCT cs.id)),
            2
        )
        ELSE 0
    END as progress_percentage,
    -- Study time
    COALESCE(SUM(lp_video.watched_duration), 0) + COALESCE(SUM(lp_summary.watched_duration), 0) as total_study_seconds,
    e.created_at as enrolled_at
FROM public.enrollments e
JOIN public.courses c ON e.course_id = c.id
LEFT JOIN public.profiles p ON c.instructor_id = p.id
LEFT JOIN public.course_videos cv ON c.id = cv.course_id
LEFT JOIN public.course_summaries cs ON c.id = cs.course_id
LEFT JOIN public.lecture_progress lp_video ON 
    e.student_id = lp_video.student_id AND cv.id = lp_video.video_id
LEFT JOIN public.lecture_progress lp_summary ON 
    e.student_id = lp_video.student_id AND cs.id = lp_summary.summary_id
WHERE e.status = 'active'
GROUP BY e.id, e.student_id, e.course_id, e.status, c.title, c.instructor_id, p.full_name, e.created_at;

-- ============================================
-- 6. STUDENT ANALYTICS SUMMARY VIEW
-- ============================================

CREATE OR REPLACE VIEW public.student_analytics_summary AS
SELECT 
    p.id as student_id,
    p.full_name,
    p.avatar_url,
    p.points,
    p.level,
    p.total_study_minutes,
    p.streak_days,
    -- Active enrollments count
    (SELECT COUNT(*) FROM public.enrollments WHERE student_id = p.id AND status = 'active') as active_courses,
    -- Completed lectures
    (SELECT COUNT(*) FROM public.lecture_progress WHERE student_id = p.id AND is_completed = true) as completed_lectures,
    -- Quiz statistics
    (SELECT COUNT(*) FROM public.student_quiz_history WHERE student_id = p.id) as total_quizzes_taken,
    (SELECT COALESCE(AVG(percentage), 0) FROM public.student_quiz_history WHERE student_id = p.id) as average_quiz_score,
    (SELECT MAX(percentage) FROM public.student_quiz_history WHERE student_id = p.id) as best_quiz_score,
    -- Recent quiz scores (last 5) for chart
    (SELECT json_agg(
        json_build_object(
            'quiz_id', sqh.quiz_id,
            'score', sqh.percentage,
            'taken_at', sqh.taken_at
        ) ORDER BY sqh.taken_at DESC
    ) FROM (
        SELECT * FROM public.student_quiz_history 
        WHERE student_id = p.id 
        ORDER BY taken_at DESC 
        LIMIT 5
    ) sqh) as recent_quiz_scores,
    -- Achievements count
    (SELECT COUNT(*) FROM public.student_achievements WHERE student_id = p.id) as achievements_count
FROM public.profiles p;

-- ============================================
-- 7. INDEXES FOR PERFORMANCE
-- ============================================

CREATE INDEX IF NOT EXISTS idx_lecture_progress_student ON public.lecture_progress(student_id);
CREATE INDEX IF NOT EXISTS idx_lecture_progress_course ON public.lecture_progress(course_id);
CREATE INDEX IF NOT EXISTS idx_lecture_progress_completed ON public.lecture_progress(student_id, is_completed);
CREATE INDEX IF NOT EXISTS idx_student_quiz_history_student ON public.student_quiz_history(student_id);
CREATE INDEX IF NOT EXISTS idx_student_quiz_history_quiz ON public.student_quiz_history(quiz_id);
CREATE INDEX IF NOT EXISTS idx_student_achievements_student ON public.student_achievements(student_id);

-- ============================================
-- 8. FUNCTIONS FOR PROGRESS TRACKING
-- ============================================

-- Function to update or create lecture progress
CREATE OR REPLACE FUNCTION public.update_lecture_progress(
    p_student_id UUID,
    p_course_id UUID,
    p_content_id UUID,
    p_content_type TEXT,
    p_progress_percentage INTEGER,
    p_watched_seconds INTEGER,
    p_total_duration INTEGER DEFAULT NULL
)
RETURNS void AS $$
DECLARE
    v_existing_id UUID;
    v_is_completed BOOLEAN;
    v_points_earned INTEGER := 0;
BEGIN
    -- Check if progress record exists
    SELECT id, is_completed INTO v_existing_id, v_is_completed
    FROM public.lecture_progress
    WHERE student_id = p_student_id 
    AND (
        (p_content_type = 'video' AND video_id = p_content_id) OR
        (p_content_type = 'summary' AND summary_id = p_content_id)
    );
    
    -- Determine if content is now completed
    v_is_completed := p_progress_percentage >= 90 OR v_is_completed;
    
    IF v_existing_id IS NOT NULL THEN
        -- Update existing record
        UPDATE public.lecture_progress
        SET 
            progress_percentage = GREATEST(p_progress_percentage, progress_percentage),
            watched_duration = GREATEST(p_watched_seconds, watched_duration),
            total_duration = COALESCE(p_total_duration, total_duration),
            is_completed = v_is_completed,
            completed_at = CASE WHEN v_is_completed AND completed_at IS NULL THEN NOW() ELSE completed_at END,
            last_watched_at = NOW(),
            updated_at = NOW()
        WHERE id = v_existing_id;
    ELSE
        -- Create new record
        INSERT INTO public.lecture_progress (
            student_id, course_id, video_id, summary_id, content_type,
            progress_percentage, watched_duration, total_duration, 
            is_completed, completed_at
        ) VALUES (
            p_student_id, p_course_id,
            CASE WHEN p_content_type = 'video' THEN p_content_id ELSE NULL END,
            CASE WHEN p_content_type = 'summary' THEN p_content_id ELSE NULL END,
            p_content_type, p_progress_percentage, p_watched_seconds, p_total_duration,
            v_is_completed, CASE WHEN v_is_completed THEN NOW() ELSE NULL END
        );
        
        -- Award points for first-time progress
        v_points_earned := 5;
    END IF;
    
    -- Award additional points for completion
    IF v_is_completed AND v_points_earned = 0 THEN
        v_points_earned := 10;
    END IF;
    
    -- Update student points and study time
    IF v_points_earned > 0 THEN
        UPDATE public.profiles
        SET 
            points = points + v_points_earned,
            total_study_minutes = total_study_minutes + (p_watched_seconds / 60),
            last_activity_date = CURRENT_DATE,
            streak_days = CASE 
                WHEN last_activity_date = CURRENT_DATE - 1 THEN streak_days + 1
                WHEN last_activity_date = CURRENT_DATE THEN streak_days
                ELSE 1
            END,
            level = GREATEST(1, FLOOR(SQRT(points + v_points_earned) / 10) + 1)
        WHERE id = p_student_id;
    END IF;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Function to record quiz attempt in history
CREATE OR REPLACE FUNCTION public.record_quiz_history()
RETURNS TRIGGER AS $$
DECLARE
    v_percentage DECIMAL(5,2);
    v_points_earned INTEGER;
BEGIN
    -- Calculate percentage
    v_percentage := (NEW.score::numeric / NEW.total_questions) * 100;
    
    -- Insert into quiz history
    INSERT INTO public.student_quiz_history (
        student_id, quiz_id, attempt_id, score, total_questions, percentage
    ) VALUES (
        NEW.user_id, NEW.quiz_id, NEW.id, NEW.score, NEW.total_questions, v_percentage
    );
    
    -- Award points based on score
    v_points_earned := CASE
        WHEN v_percentage >= 90 THEN 50  -- Excellent
        WHEN v_percentage >= 80 THEN 30  -- Very Good
        WHEN v_percentage >= 70 THEN 20  -- Good
        WHEN v_percentage >= 60 THEN 10  -- Pass
        ELSE 5  -- Participation
    END;
    
    -- Update student points
    UPDATE public.profiles
    SET 
        points = points + v_points_earned,
        level = GREATEST(1, FLOOR(SQRT(points + v_points_earned) / 10) + 1)
    WHERE id = NEW.user_id;
    
    RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Trigger to automatically record quiz history
DROP TRIGGER IF EXISTS trg_record_quiz_history ON public.quiz_attempts;
CREATE TRIGGER trg_record_quiz_history
    AFTER INSERT ON public.quiz_attempts
    FOR EACH ROW
    EXECUTE FUNCTION public.record_quiz_history();

-- ============================================
-- 9. FUNCTION TO GET STUDENT REMAINING LECTURES
-- ============================================

CREATE OR REPLACE FUNCTION public.get_student_course_remaining(
    p_student_id UUID,
    p_course_id UUID
)
RETURNS TABLE (
    course_title TEXT,
    total_lectures BIGINT,
    completed_lectures BIGINT,
    remaining_lectures BIGINT,
    progress_percentage DECIMAL
) AS $$
BEGIN
    RETURN QUERY
    SELECT 
        c.title,
        COUNT(DISTINCT content.id) as total_lectures,
        COUNT(DISTINCT lp.id) FILTER (WHERE lp.is_completed = true) as completed_lectures,
        COUNT(DISTINCT content.id) - COUNT(DISTINCT lp.id) FILTER (WHERE lp.is_completed = true) as remaining_lectures,
        CASE 
            WHEN COUNT(DISTINCT content.id) > 0 
            THEN ROUND(
                COUNT(DISTINCT lp.id) FILTER (WHERE lp.is_completed = true)::numeric * 100 / COUNT(DISTINCT content.id),
                2
            )
            ELSE 0
        END as progress_percentage
    FROM public.courses c
    LEFT JOIN (
        SELECT id, course_id FROM public.course_videos
        UNION ALL
        SELECT id, course_id FROM public.course_summaries
    ) content ON c.id = content.course_id
    LEFT JOIN public.lecture_progress lp ON 
        content.id = COALESCE(lp.video_id, lp.summary_id) 
        AND lp.student_id = p_student_id
    WHERE c.id = p_course_id
    GROUP BY c.id, c.title;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- ============================================
-- 10. SEED DEFAULT ACHIEVEMENTS
-- ============================================

INSERT INTO public.achievements (name, description, icon, points_reward, condition_type, condition_value) VALUES
    ('المبتدئ', 'أكمل أول محاضرة', '🌟', 10, 'lectures_completed', 1),
    ('الطالب المجتهد', 'أكمل 5 محاضرات', '📚', 25, 'lectures_completed', 5),
    ('المتفوق', 'أكمل 20 محاضرة', '🎓', 50, 'lectures_completed', 20),
    ('العبقري', 'أكمل 50 محاضرة', '👑', 100, 'lectures_completed', 50),
    ('المتفوق في الاختبارات', 'احصل على 90% أو أعلى في اختبار', '🏆', 30, 'perfect_score', 90),
    ('ساعات الدراسة', 'درس لمدة ساعة', '⏰', 15, 'study_hours', 60),
    ('المثابر', 'حافظ على التعلم لمدة 7 أيام متتالية', '🔥', 50, 'streak_days', 7),
    ('الخبير', 'حافظ على التعلم لمدة 30 يوم متتالية', '🚀', 150, 'streak_days', 30)
ON CONFLICT DO NOTHING;

-- ============================================
-- 11. RLS POLICIES
-- ============================================

-- Enable RLS on new tables
ALTER TABLE public.lecture_progress ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.student_quiz_history ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.achievements ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.student_achievements ENABLE ROW LEVEL SECURITY;

-- Lecture progress policies
CREATE POLICY "Students can view own progress"
    ON public.lecture_progress
    FOR SELECT
    USING (student_id = auth.uid());

CREATE POLICY "Students can update own progress"
    ON public.lecture_progress
    FOR INSERT
    WITH CHECK (student_id = auth.uid());

CREATE POLICY "Students can modify own progress"
    ON public.lecture_progress
    FOR UPDATE
    USING (student_id = auth.uid());

-- Quiz history policies
CREATE POLICY "Students can view own quiz history"
    ON public.student_quiz_history
    FOR SELECT
    USING (student_id = auth.uid());

-- Achievements policies (public read)
CREATE POLICY "Anyone can view achievements"
    ON public.achievements
    FOR SELECT
    TO authenticated, anon
    USING (true);

CREATE POLICY "Students can view own achievements"
    ON public.student_achievements
    FOR SELECT
    USING (student_id = auth.uid());
