-- ============================================================
-- Batch 2c: "best attempt is the official grade" semantics.
--
-- 1) get_monthly_leaderboard: pick the BEST finished attempt per
--    (user_id, quiz_id) before aggregating — retakes no longer
--    dilute or inflate the monthly average, and quizzes_completed
--    counts distinct quizzes, not attempts.
--
-- 2) update_content_progress__internal: quiz_score becomes
--    best-score-wins (GREATEST) so a worse retake can't lower the
--    recorded score. completion_percentage keeps last-write
--    semantics for non-quiz content.
--
-- PRE-CHECK RESULT (run before applying):
--   students with >1 finished attempt per quiz = 0
--   => leaderboard output is IDENTICAL before/after today;
--      the change only matters once retakes accumulate.
-- ============================================================

BEGIN;

-- ---------- 1) monthly leaderboard: best attempt per quiz ----------
CREATE OR REPLACE FUNCTION public.get_monthly_leaderboard(p_academic_stage text)
 RETURNS TABLE(student_id uuid, display_name text, avatar_url text, average_score numeric, quizzes_completed bigint, rank bigint)
 LANGUAGE plpgsql
 SECURITY DEFINER
AS $function$
BEGIN
    RETURN QUERY
    WITH best_attempts AS (
        -- One row per (student, quiz): the best finished attempt this
        -- month for this academic stage. Best = highest percentage,
        -- tie-break = fastest.
        SELECT DISTINCT ON (qa.user_id, qa.quiz_id)
            qa.user_id,
            qa.score,
            qa.total_questions,
            qa.time_taken_seconds,
            qa.finished_at
        FROM public.quiz_attempts qa
        JOIN public.quizzes q ON q.id = qa.quiz_id
        WHERE q.secondary_level = p_academic_stage
          AND qa.finished_at >= DATE_TRUNC('month', NOW())
          AND qa.finished_at <  DATE_TRUNC('month', NOW()) + INTERVAL '1 month'
          AND qa.total_questions > 0
        ORDER BY qa.user_id, qa.quiz_id,
                 qa.percentage_score DESC NULLS LAST,
                 qa.time_taken_seconds ASC NULLS LAST,
                 qa.finished_at ASC
    ),
    monthly_attempts AS (
        SELECT
            ba.user_id,
            AVG(ba.score * 100.0 / NULLIF(ba.total_questions, 0)) AS avg_score,
            COUNT(*) AS total_quizzes
        FROM best_attempts ba
        GROUP BY ba.user_id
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
$function$;

-- ---------- 2) progress: quiz_score keeps the BEST score ----------
CREATE OR REPLACE FUNCTION public.update_content_progress__internal(
  p_user_id uuid, p_content_type text, p_content_id uuid,
  p_course_id uuid, p_completion_percentage numeric DEFAULT NULL,
  p_quiz_score numeric DEFAULT NULL
)
 RETURNS json
 LANGUAGE plpgsql
 SECURITY DEFINER
AS $function$
DECLARE
    v_is_completed BOOLEAN := false;
    v_completed_at TIMESTAMPTZ := NULL;
BEGIN
    IF p_content_type = 'video' AND p_completion_percentage >= 85 THEN
        v_is_completed := true;
        v_completed_at := NOW();
    ELSIF p_content_type = 'quiz' AND p_quiz_score >= 60 THEN
        v_is_completed := true;
        v_completed_at := NOW();
    END IF;

    INSERT INTO public.content_progress (
        user_id, content_type, content_id, course_id,
        completion_percentage, quiz_score, is_completed, completed_at
    ) VALUES (
        p_user_id, p_content_type, p_content_id, p_course_id,
        p_completion_percentage, p_quiz_score, v_is_completed, v_completed_at
    )
    ON CONFLICT (user_id, content_type, content_id) DO UPDATE SET
        completion_percentage = COALESCE(EXCLUDED.completion_percentage, content_progress.completion_percentage),
        -- Best-attempt-wins: a retake can only RAISE the recorded score.
        -- COALESCE guards NULLs on both sides.
        quiz_score = CASE
            WHEN EXCLUDED.quiz_score IS NULL THEN content_progress.quiz_score
            ELSE GREATEST(COALESCE(content_progress.quiz_score, 0),
                          COALESCE(EXCLUDED.quiz_score, 0))
        END,
        is_completed = EXCLUDED.is_completed OR content_progress.is_completed,
        completed_at = COALESCE(EXCLUDED.completed_at, content_progress.completed_at),
        updated_at = NOW();

    RETURN json_build_object(
        'success', true,
        'is_completed', v_is_completed,
        'completed_at', v_completed_at
    );
END;
$function$;

COMMIT;

NOTIFY pgrst, 'reload schema';

-- ROLLBACK: restore previous bodies —
--   get_monthly_leaderboard: version without best_attempts CTE
--     (see pg_get_functiondef captured pre-migration / git history).
--   update_content_progress__internal: replace the GREATEST CASE
--     with `quiz_score = COALESCE(EXCLUDED.quiz_score,
--       content_progress.quiz_score)`.
