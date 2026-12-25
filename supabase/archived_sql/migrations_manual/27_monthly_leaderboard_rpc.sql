-- ============================================
-- MONTHLY LEADERBOARD RPC
-- Returns top 10 students ranked by average quiz
-- performance for the current month, filtered by
-- academic stage.
-- ============================================

DROP FUNCTION IF EXISTS public.get_monthly_leaderboard(TEXT);

CREATE FUNCTION public.get_monthly_leaderboard(p_academic_stage TEXT)
RETURNS TABLE(
    student_id UUID,
    display_name TEXT,
    avatar_url TEXT,
    average_score NUMERIC,
    quizzes_completed BIGINT,
    rank BIGINT
) AS $$
BEGIN
    RETURN QUERY
    WITH monthly_attempts AS (
        SELECT
            qa.user_id,
            AVG(qa.score * 100.0 / NULLIF(qa.total_questions, 0)) AS avg_score,
            COUNT(*) AS total_quizzes
        FROM public.quiz_attempts qa
        JOIN public.quizzes q ON q.id = qa.quiz_id
        WHERE q.secondary_level = p_academic_stage
          AND qa.finished_at >= DATE_TRUNC('month', NOW())
          AND qa.finished_at < DATE_TRUNC('month', NOW()) + INTERVAL '1 month'
          AND qa.total_questions > 0
        GROUP BY qa.user_id
        HAVING COUNT(*) > 0
    )
    SELECT
        ma.user_id,
        COALESCE(sp.first_name || ' ' || sp.last_name, au.email, 'Anonymous') AS display_name,
        NULL AS avatar_url,
        ROUND(ma.avg_score, 1) AS average_score,
        ma.total_quizzes AS quizzes_completed,
        ROW_NUMBER() OVER (ORDER BY ma.avg_score DESC) AS rank
    FROM monthly_attempts ma
    LEFT JOIN public.student_profiles sp ON sp.user_id = ma.user_id
    LEFT JOIN auth.users au ON au.id = ma.user_id
    ORDER BY ma.avg_score DESC
    LIMIT 10;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;
