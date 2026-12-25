-- ============================================================
-- Monthly Leaderboard RPC Function
-- Run this in Supabase SQL Editor
-- ============================================================

-- Drop existing function if it exists (to handle return type changes)
DROP FUNCTION IF EXISTS public.get_monthly_leaderboard(TEXT);

-- Create the get_monthly_leaderboard function
CREATE FUNCTION public.get_monthly_leaderboard(
    p_academic_stage TEXT DEFAULT '1st Secondary'
)
RETURNS TABLE (
    student_id UUID,
    display_name TEXT,
    avatar_url TEXT,
    average_score NUMERIC,
    quizzes_completed INTEGER,
    rank INTEGER
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
    v_current_month_start TIMESTAMPTZ;
    v_current_month_end TIMESTAMPTZ;
BEGIN
    -- Calculate current month boundaries
    v_current_month_start := date_trunc('month', CURRENT_TIMESTAMP);
    v_current_month_end := date_trunc('month', CURRENT_TIMESTAMP + INTERVAL '1 month');
    
    RETURN QUERY
    WITH monthly_attempts AS (
        SELECT 
            qa.user_id,
            COALESCE(sp.first_name || ' ' || sp.last_name, au.email) as display_name,
            au.raw_user_meta_data->>'avatar_url' as avatar_url,
            AVG(qa.percentage_score) as avg_score,
            COUNT(DISTINCT qa.quiz_id) as quiz_count
        FROM public.quiz_attempts qa
        INNER JOIN auth.users au ON au.id = qa.user_id
        LEFT JOIN public.student_profiles sp ON sp.user_id = qa.user_id
        WHERE qa.finished_at IS NOT NULL
            AND qa.finished_at >= v_current_month_start
            AND qa.finished_at < v_current_month_end
            AND sp.secondary_level = p_academic_stage
            -- Filter out test accounts
            AND au.email NOT LIKE '%test%'
            AND au.email NOT LIKE '%dummy%'
            AND NOT (au.raw_user_meta_data ? 'is_test_account' 
                AND (au.raw_user_meta_data->>'is_test_account')::boolean = true)
        GROUP BY qa.user_id, sp.first_name, sp.last_name, au.email, au.raw_user_meta_data->>'avatar_url'
    ),
    ranked_attempts AS (
        SELECT 
            user_id,
            display_name,
            avatar_url,
            avg_score,
            quiz_count,
            ROW_NUMBER() OVER (ORDER BY avg_score DESC, quiz_count DESC) as rank_num
        FROM monthly_attempts
    )
    SELECT 
        ra.user_id::UUID as student_id,
        ra.display_name,
        ra.avatar_url,
        ROUND(ra.avg_score::NUMERIC, 2) as average_score,
        ra.quiz_count as quizzes_completed,
        ra.rank_num as rank
    FROM ranked_attempts ra
    ORDER BY ra.rank_num
    LIMIT 10;
END;
$$;

-- Grant execute permission to authenticated users
GRANT EXECUTE ON FUNCTION public.get_monthly_leaderboard(TEXT) TO authenticated;

-- Create index for better performance on quiz_attempts queries
CREATE INDEX IF NOT EXISTS idx_quiz_attempts_finished_at 
ON public.quiz_attempts(finished_at) 
WHERE finished_at IS NOT NULL;

-- Create index for secondary_level in student_profiles
CREATE INDEX IF NOT EXISTS idx_student_profiles_secondary_level 
ON public.student_profiles(secondary_level);

SELECT 'Monthly leaderboard function created successfully!' AS status;
