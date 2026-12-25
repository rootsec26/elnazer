-- ============================================
-- GAMIFICATION SYSTEM - Leaderboard & Digital Badges
-- Complete gamification system with automatic badge awards
-- ============================================

-- ============================================
-- TABLES
-- ============================================

-- Digital Badges Definition Table
CREATE TABLE IF NOT EXISTS public.badges (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    name TEXT NOT NULL UNIQUE,
    description TEXT NOT NULL,
    icon TEXT NOT NULL DEFAULT '🏆',
    color TEXT NOT NULL DEFAULT 'gold' CHECK (color IN ('gold', 'silver', 'bronze', 'platinum', 'emerald', 'ruby', 'blue')),
    rarity TEXT NOT NULL DEFAULT 'common' CHECK (rarity IN ('common', 'uncommon', 'rare', 'epic', 'legendary')),
    category TEXT NOT NULL DEFAULT 'achievement' CHECK (category IN ('achievement', 'streak', 'quiz', 'participation', 'special')),
    criteria_type TEXT NOT NULL, -- 'quiz_score', 'streak_days', 'courses_completed', 'study_hours', 'points_threshold'
    criteria_value INTEGER NOT NULL, -- threshold value
    points_reward INTEGER NOT NULL DEFAULT 0,
    is_active BOOLEAN DEFAULT true,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Student Earned Badges
CREATE TABLE IF NOT EXISTS public.student_badges (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    student_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    badge_id UUID NOT NULL REFERENCES public.badges(id) ON DELETE CASCADE,
    earned_at TIMESTAMPTZ DEFAULT NOW(),
    notified BOOLEAN DEFAULT false, -- for showing new badge notifications
    UNIQUE(student_id, badge_id)
);

-- Leaderboard Entries (Weekly/Monthly snapshots)
CREATE TABLE IF NOT EXISTS public.leaderboard_entries (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    student_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    period_type TEXT NOT NULL CHECK (period_type IN ('weekly', 'monthly', 'all_time')),
    period_start DATE NOT NULL,
    period_end DATE NOT NULL,
    rank INTEGER NOT NULL,
    total_score INTEGER NOT NULL DEFAULT 0, -- combined score from exams + engagement
    exam_score INTEGER NOT NULL DEFAULT 0,
    engagement_points INTEGER NOT NULL DEFAULT 0,
    quizzes_taken INTEGER NOT NULL DEFAULT 0,
    study_hours INTEGER NOT NULL DEFAULT 0,
    streak_days INTEGER NOT NULL DEFAULT 0,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW(),
    UNIQUE(student_id, period_type, period_start)
);

-- Leaderboard Cache (Current live rankings)
CREATE TABLE IF NOT EXISTS public.leaderboard_cache (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    student_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    display_name TEXT,
    avatar_url TEXT,
    level INTEGER DEFAULT 1,
    total_points INTEGER DEFAULT 0,
    weekly_score INTEGER DEFAULT 0,
    monthly_score INTEGER DEFAULT 0,
    all_time_score INTEGER DEFAULT 0,
    weekly_rank INTEGER,
    monthly_rank INTEGER,
    all_time_rank INTEGER,
    badges_count INTEGER DEFAULT 0,
    current_streak INTEGER DEFAULT 0,
    updated_at TIMESTAMPTZ DEFAULT NOW(),
    UNIQUE(student_id)
);

-- Gamification Activity Log (for tracking all gamification events)
CREATE TABLE IF NOT EXISTS public.gamification_activity (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    student_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    activity_type TEXT NOT NULL, -- 'badge_earned', 'rank_changed', 'points_earned', 'streak_milestone'
    description TEXT NOT NULL,
    points_change INTEGER DEFAULT 0,
    metadata JSONB,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

-- ============================================
-- INDEXES
-- ============================================

CREATE INDEX IF NOT EXISTS idx_student_badges_student ON public.student_badges(student_id);
CREATE INDEX IF NOT EXISTS idx_student_badges_badge ON public.student_badges(badge_id);
CREATE INDEX IF NOT EXISTS idx_leaderboard_entries_period ON public.leaderboard_entries(period_type, period_start);
CREATE INDEX IF NOT EXISTS idx_leaderboard_entries_rank ON public.leaderboard_entries(period_type, rank);
CREATE INDEX IF NOT EXISTS idx_leaderboard_cache_weekly ON public.leaderboard_cache(weekly_rank) WHERE weekly_rank IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_leaderboard_cache_monthly ON public.leaderboard_cache(monthly_rank) WHERE monthly_rank IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_leaderboard_cache_all_time ON public.leaderboard_cache(all_time_rank) WHERE all_time_rank IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_gamification_activity_student ON public.gamification_activity(student_id, created_at DESC);

-- ============================================
-- VIEWS
-- ============================================

-- Current Weekly Leaderboard View
CREATE OR REPLACE VIEW public.weekly_leaderboard AS
SELECT 
    lc.student_id,
    lc.display_name,
    lc.avatar_url,
    lc.level,
    lc.weekly_score as score,
    lc.weekly_rank as rank,
    lc.badges_count,
    lc.current_streak,
    lc.updated_at
FROM public.leaderboard_cache lc
WHERE lc.weekly_rank <= 100
ORDER BY lc.weekly_rank ASC;

-- Current Monthly Leaderboard View
CREATE OR REPLACE VIEW public.monthly_leaderboard AS
SELECT 
    lc.student_id,
    lc.display_name,
    lc.avatar_url,
    lc.level,
    lc.monthly_score as score,
    lc.monthly_rank as rank,
    lc.badges_count,
    lc.current_streak,
    lc.updated_at
FROM public.leaderboard_cache lc
WHERE lc.monthly_rank <= 100
ORDER BY lc.monthly_rank ASC;

-- All-Time Leaderboard View
CREATE OR REPLACE VIEW public.all_time_leaderboard AS
SELECT 
    lc.student_id,
    lc.display_name,
    lc.avatar_url,
    lc.level,
    lc.all_time_score as score,
    lc.all_time_rank as rank,
    lc.badges_count,
    lc.total_points,
    lc.updated_at
FROM public.leaderboard_cache lc
WHERE lc.all_time_rank <= 100
ORDER BY lc.all_time_rank ASC;

-- Student Badges with Details View
CREATE OR REPLACE VIEW public.student_badges_detail AS
SELECT 
    sb.id as student_badge_id,
    sb.student_id,
    sb.earned_at,
    sb.notified,
    b.id as badge_id,
    b.name,
    b.description,
    b.icon,
    b.color,
    b.rarity,
    b.category,
    b.points_reward
FROM public.student_badges sb
JOIN public.badges b ON sb.badge_id = b.id
ORDER BY sb.earned_at DESC;

-- ============================================
-- FUNCTIONS
-- ============================================

-- Function to check and award badges automatically
CREATE OR REPLACE FUNCTION public.check_and_award_badges(p_student_id UUID)
RETURNS TABLE(badge_id UUID, badge_name TEXT, is_new BOOLEAN) AS $$
DECLARE
    badge_record RECORD;
    criteria_met BOOLEAN;
    already_has_badge BOOLEAN;
BEGIN
    FOR badge_record IN SELECT * FROM public.badges WHERE is_active = true LOOP
        -- Check if student already has this badge
        SELECT EXISTS(
            SELECT 1 FROM public.student_badges 
            WHERE student_id = p_student_id AND badge_id = badge_record.id
        ) INTO already_has_badge;
        
        IF NOT already_has_badge THEN
            criteria_met := false;
            
            -- Check criteria based on badge type
            CASE badge_record.criteria_type
                WHEN 'quiz_score' THEN
                    SELECT EXISTS(
                        SELECT 1 FROM public.quiz_attempts 
                        WHERE user_id = p_student_id 
                        AND score >= badge_record.criteria_value
                    ) INTO criteria_met;
                    
                WHEN 'streak_days' THEN
                    SELECT COALESCE(current_streak, 0) >= badge_record.criteria_value
                    FROM public.leaderboard_cache 
                    WHERE student_id = p_student_id
                    INTO criteria_met;
                    
                WHEN 'courses_completed' THEN
                    SELECT COUNT(*) >= badge_record.criteria_value
                    FROM public.course_enrollments 
                    WHERE student_id = p_student_id AND status = 'completed'
                    INTO criteria_met;
                    
                WHEN 'study_hours' THEN
                    SELECT COALESCE(
                        (SELECT SUM(EXTRACT(EPOCH FROM (ended_at - started_at))) / 3600
                         FROM public.study_sessions 
                         WHERE student_id = p_student_id), 0
                    ) >= badge_record.criteria_value
                    INTO criteria_met;
                    
                WHEN 'points_threshold' THEN
                    SELECT COALESCE(total_points, 0) >= badge_record.criteria_value
                    FROM public.leaderboard_cache 
                    WHERE student_id = p_student_id
                    INTO criteria_met;
                    
                WHEN 'quizzes_completed' THEN
                    SELECT COUNT(*) >= badge_record.criteria_value
                    FROM public.quiz_attempts 
                    WHERE user_id = p_student_id
                    INTO criteria_met;
            END CASE;
            
            IF criteria_met THEN
                -- Award the badge
                INSERT INTO public.student_badges (student_id, badge_id, earned_at, notified)
                VALUES (p_student_id, badge_record.id, NOW(), false);
                
                -- Log the activity
                INSERT INTO public.gamification_activity (student_id, activity_type, description, points_change)
                VALUES (p_student_id, 'badge_earned', 'Earned badge: ' || badge_record.name, badge_record.points_reward);
                
                badge_id := badge_record.id;
                badge_name := badge_record.name;
                is_new := true;
                RETURN NEXT;
            END IF;
        END IF;
    END LOOP;
    
    RETURN;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Function to update leaderboard rankings
CREATE OR REPLACE FUNCTION public.update_leaderboard_cache()
RETURNS void AS $$
BEGIN
    -- Calculate weekly scores (last 7 days)
    WITH weekly_stats AS (
        SELECT 
            sa.student_id,
            COALESCE(SUM(sa.score), 0) as exam_score,
            COUNT(*) as quizzes_taken
        FROM public.student_analytics_summary sa
        LEFT JOIN public.quiz_attempts qa ON qa.user_id = sa.student_id 
            AND qa.finished_at >= NOW() - INTERVAL '7 days'
        GROUP BY sa.student_id
    ),
    engagement AS (
        SELECT 
            student_id,
            COALESCE(SUM(points), 0) as engagement_points
        FROM public.gamification_activity
        WHERE created_at >= NOW() - INTERVAL '7 days'
        AND activity_type IN ('points_earned', 'streak_milestone')
        GROUP BY student_id
    )
    INSERT INTO public.leaderboard_cache (
        student_id, display_name, avatar_url, level, weekly_score, updated_at
    )
    SELECT 
        sa.student_id,
        p.display_name,
        p.avatar_url,
        sa.level,
        COALESCE(w.exam_score, 0) + COALESCE(e.engagement_points, 0) + (sa.streak_days * 10),
        NOW()
    FROM public.student_analytics_summary sa
    JOIN public.profiles p ON p.id = sa.student_id
    LEFT JOIN weekly_stats w ON w.student_id = sa.student_id
    LEFT JOIN engagement e ON e.student_id = sa.student_id
    ON CONFLICT (student_id) 
    DO UPDATE SET 
        weekly_score = EXCLUDED.weekly_score,
        display_name = EXCLUDED.display_name,
        avatar_url = EXCLUDED.avatar_url,
        level = EXCLUDED.level,
        updated_at = NOW();
    
    -- Calculate monthly scores (last 30 days)
    UPDATE public.leaderboard_cache lc
    SET monthly_score = (
        SELECT COALESCE(
            (SELECT SUM(score) FROM public.quiz_attempts 
             WHERE user_id = lc.student_id AND finished_at >= NOW() - INTERVAL '30 days'), 0
        ) + 
        COALESCE(
            (SELECT SUM(points_change) FROM public.gamification_activity 
             WHERE student_id = lc.student_id AND created_at >= NOW() - INTERVAL '30 days'), 0
        ) +
        (SELECT COALESCE(streak_days, 0) * 10 FROM public.student_analytics_summary 
         WHERE student_id = lc.student_id)
    );
    
    -- Calculate all-time scores
    UPDATE public.leaderboard_cache lc
    SET 
        all_time_score = sa.points + (COALESCE(sa.total_study_minutes, 0) / 10),
        total_points = sa.points,
        current_streak = sa.streak_days,
        badges_count = (SELECT COUNT(*) FROM public.student_badges WHERE student_id = lc.student_id)
    FROM public.student_analytics_summary sa
    WHERE sa.student_id = lc.student_id;
    
    -- Calculate weekly ranks
    WITH weekly_ranks AS (
        SELECT student_id, ROW_NUMBER() OVER (ORDER BY weekly_score DESC) as rank
        FROM public.leaderboard_cache WHERE weekly_score > 0
    )
    UPDATE public.leaderboard_cache lc
    SET weekly_rank = wr.rank
    FROM weekly_ranks wr
    WHERE lc.student_id = wr.student_id;
    
    -- Calculate monthly ranks
    WITH monthly_ranks AS (
        SELECT student_id, ROW_NUMBER() OVER (ORDER BY monthly_score DESC) as rank
        FROM public.leaderboard_cache WHERE monthly_score > 0
    )
    UPDATE public.leaderboard_cache lc
    SET monthly_rank = wr.rank
    FROM monthly_ranks wr
    WHERE lc.student_id = wr.student_id;
    
    -- Calculate all-time ranks
    WITH all_time_ranks AS (
        SELECT student_id, ROW_NUMBER() OVER (ORDER BY all_time_score DESC) as rank
        FROM public.leaderboard_cache WHERE all_time_score > 0
    )
    UPDATE public.leaderboard_cache lc
    SET all_time_rank = wr.rank
    FROM all_time_ranks wr
    WHERE lc.student_id = wr.student_id;
    
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Function to get student rank info
CREATE OR REPLACE FUNCTION public.get_student_rank_info(p_student_id UUID)
RETURNS TABLE(
    weekly_rank INTEGER,
    monthly_rank INTEGER,
    all_time_rank INTEGER,
    weekly_score INTEGER,
    monthly_score INTEGER,
    all_time_score INTEGER,
    top_percentage NUMERIC
) AS $$
BEGIN
    RETURN QUERY
    SELECT 
        lc.weekly_rank,
        lc.monthly_rank,
        lc.all_time_rank,
        lc.weekly_score,
        lc.monthly_score,
        lc.all_time_score,
        CASE 
            WHEN lc.weekly_rank IS NOT NULL THEN 
                ROUND((lc.weekly_rank::NUMERIC / NULLIF((SELECT COUNT(*) FROM public.leaderboard_cache WHERE weekly_rank IS NOT NULL), 0)) * 100, 1)
            ELSE NULL 
        END as top_percentage
    FROM public.leaderboard_cache lc
    WHERE lc.student_id = p_student_id;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- ============================================
-- SEED DATA - Default Badges
-- ============================================

INSERT INTO public.badges (name, description, icon, color, rarity, category, criteria_type, criteria_value, points_reward) VALUES
-- Achievement Badges
('First Steps', 'Complete your first quiz', '🎯', 'bronze', 'common', 'achievement', 'quizzes_completed', 1, 50),
('Quiz Starter', 'Complete 5 quizzes', '📝', 'bronze', 'common', 'achievement', 'quizzes_completed', 5, 100),
('Quiz Master', 'Complete 25 quizzes', '📚', 'silver', 'uncommon', 'achievement', 'quizzes_completed', 25, 250),
('Quiz Legend', 'Complete 100 quizzes', '👑', 'gold', 'rare', 'achievement', 'quizzes_completed', 100, 500),

-- Score Badges
('Perfect Score', 'Get 100% on any quiz', '💯', 'gold', 'rare', 'quiz', 'quiz_score', 100, 200),
('High Achiever', 'Score 90% or higher on 10 quizzes', '🌟', 'silver', 'uncommon', 'quiz', 'quiz_score', 90, 150),
('Consistent Performer', 'Score 80% or higher on 5 quizzes', '⭐', 'bronze', 'common', 'quiz', 'quiz_score', 80, 100),

-- Streak Badges
('Dedicated Learner', 'Maintain a 3-day streak', '🔥', 'bronze', 'common', 'streak', 'streak_days', 3, 75),
('Streak Keeper', 'Maintain a 7-day streak', '🔥🔥', 'silver', 'uncommon', 'streak', 'streak_days', 7, 150),
('Streak Master', 'Maintain a 30-day streak', '🔥🔥🔥', 'gold', 'rare', 'streak', 'streak_days', 30, 500),
('Unstoppable', 'Maintain a 100-day streak', '🚀', 'platinum', 'legendary', 'streak', 'streak_days', 100, 2000),

-- Special Badges
('Grammar Beast', 'Score 95%+ on 5 grammar quizzes', '🦁', 'ruby', 'epic', 'special', 'quiz_score', 95, 300),
('Top of Class', 'Rank #1 on weekly leaderboard', '🥇', 'gold', 'legendary', 'special', 'points_threshold', 0, 1000),
('Rising Star', 'Rank in top 10 for 4 consecutive weeks', '⭐', 'emerald', 'epic', 'special', 'points_threshold', 0, 500),
('Knowledge Seeker', 'Complete 50 hours of study time', '🧠', 'blue', 'uncommon', 'achievement', 'study_hours', 50, 300),
('Scholar', 'Complete 200 hours of study time', '🎓', 'platinum', 'rare', 'achievement', 'study_hours', 200, 1000),

-- Points Badges
('Point Collector', 'Earn 1,000 total points', '💎', 'bronze', 'common', 'achievement', 'points_threshold', 1000, 0),
('Point Hoarder', 'Earn 5,000 total points', '💎💎', 'silver', 'uncommon', 'achievement', 'points_threshold', 5000, 0),
('Point Millionaire', 'Earn 10,000 total points', '💎💎💎', 'gold', 'rare', 'achievement', 'points_threshold', 10000, 0)
ON CONFLICT (name) DO NOTHING;

-- ============================================
-- TRIGGERS
-- ============================================

-- Trigger to check badges after quiz completion
CREATE OR REPLACE FUNCTION public.trigger_check_badges_after_quiz()
RETURNS TRIGGER AS $$
BEGIN
    -- Check and award badges asynchronously
    PERFORM pg_notify('check_badges', json_build_object('student_id', NEW.user_id)::text);
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS check_badges_after_quiz ON public.quiz_attempts;
CREATE TRIGGER check_badges_after_quiz
    AFTER INSERT ON public.quiz_attempts
    FOR EACH ROW
    EXECUTE FUNCTION public.trigger_check_badges_after_quiz();

-- Trigger to update leaderboard cache periodically
CREATE OR REPLACE FUNCTION public.trigger_update_leaderboard()
RETURNS TRIGGER AS $$
BEGIN
    PERFORM pg_notify('update_leaderboard', '{}');
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- ============================================
-- RLS POLICIES
-- ============================================

-- Badges are readable by all
ALTER TABLE public.badges ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Badges are viewable by everyone" ON public.badges
    FOR SELECT USING (true);

-- Student badges - students can see their own, others can see public ones
ALTER TABLE public.student_badges ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Students can view their own badges" ON public.student_badges
    FOR SELECT USING (auth.uid() = student_id);
CREATE POLICY "Students can view others earned badges" ON public.student_badges
    FOR SELECT USING (true);

-- Leaderboard entries - viewable by all
ALTER TABLE public.leaderboard_entries ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Leaderboard entries are viewable by everyone" ON public.leaderboard_entries
    FOR SELECT USING (true);

-- Leaderboard cache - viewable by all
ALTER TABLE public.leaderboard_cache ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Leaderboard cache is viewable by everyone" ON public.leaderboard_cache
    FOR SELECT USING (true);

-- Gamification activity - students see their own
ALTER TABLE public.gamification_activity ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Students can view their own activity" ON public.gamification_activity
    FOR SELECT USING (auth.uid() = student_id);

-- ============================================
-- CRON JOB SETUP (Optional - requires pg_cron extension)
-- ============================================

-- Schedule leaderboard update every hour
-- SELECT cron.schedule('update-leaderboard', '0 * * * *', 'SELECT public.update_leaderboard_cache()');

-- Schedule weekly leaderboard snapshot (Sundays at midnight)
-- SELECT cron.schedule('weekly-leaderboard-snapshot', '0 0 * * 0', 
--   'INSERT INTO public.leaderboard_entries (student_id, period_type, period_start, period_end, rank, total_score, exam_score, engagement_points, quizzes_taken, study_hours, streak_days) SELECT student_id, ''weekly'', DATE_TRUNC(''week'', NOW()), DATE_TRUNC(''week'', NOW()) + INTERVAL ''7 days'', weekly_rank, weekly_score, 0, 0, 0, 0, current_streak FROM public.leaderboard_cache WHERE weekly_rank IS NOT NULL');

-- Schedule monthly leaderboard snapshot (1st of month at midnight)
-- SELECT cron.schedule('monthly-leaderboard-snapshot', '0 0 1 * *', 
--   'INSERT INTO public.leaderboard_entries (student_id, period_type, period_start, period_end, rank, total_score, exam_score, engagement_points, quizzes_taken, study_hours, streak_days) SELECT student_id, ''monthly'', DATE_TRUNC(''month'', NOW()), DATE_TRUNC(''month'', NOW()) + INTERVAL ''1 month'', monthly_rank, monthly_score, 0, 0, 0, 0, current_streak FROM public.leaderboard_cache WHERE monthly_rank IS NOT NULL');
