-- ============================================================
-- MIGRATION 2: Missing Views and RPC Functions
-- Run this in Supabase SQL Editor AFTER migration_fix_missing_objects.sql
-- ============================================================

-- ============================================================
-- 1. VIEW: all_users_view
--    Used by UserManagement.tsx and StudentBansTab.tsx fallback
-- ============================================================
DROP VIEW IF EXISTS public.all_users_view;

CREATE OR REPLACE VIEW public.all_users_view AS
SELECT 
    u.id AS user_id,
    u.email,
    u.created_at AS registered_at,
    u.last_sign_in_at,
    u.email_confirmed_at IS NOT NULL AS is_email_confirmed,
    COALESCE(a.role, 'student') AS user_role,
    a.user_id IS NOT NULL AS is_admin,
    CASE 
        WHEN u.id = '1c87ba98-0e81-4cea-b327-d5a6ab426f54'::UUID THEN true 
        ELSE false 
    END AS is_protected_super_admin,
    COALESCE(sp.first_name, u.raw_user_meta_data->>'first_name', '') AS first_name,
    COALESCE(sp.last_name, u.raw_user_meta_data->>'last_name', '') AS last_name,
    COALESCE(sp.student_phone, u.raw_user_meta_data->>'phone', '') AS phone
FROM auth.users u
LEFT JOIN public.admins a ON u.id = a.user_id
LEFT JOIN public.student_profiles sp ON u.id = sp.user_id
ORDER BY 
    CASE 
        WHEN u.id = '1c87ba98-0e81-4cea-b327-d5a6ab426f54'::UUID THEN 0
        WHEN a.role = 'super_admin' THEN 1
        WHEN a.role = 'admin' THEN 2
        WHEN a.role = 'doctor' THEN 3
        WHEN a.role = 'viewer' THEN 4
        ELSE 5
    END,
    u.created_at DESC;

GRANT SELECT ON public.all_users_view TO authenticated;


-- ============================================================
-- 2. VIEW: student_full_profiles (with full_name column)
--    Ensures full_name column exists for StudentBansTab.tsx
-- ============================================================
DROP VIEW IF EXISTS public.student_full_profiles;

CREATE OR REPLACE VIEW public.student_full_profiles AS
SELECT 
    au.id AS user_id,
    au.email,
    au.created_at,
    au.last_sign_in_at,
    COALESCE(NULLIF(sp.first_name, ''), au.raw_user_meta_data->>'first_name', '') AS first_name,
    COALESCE(NULLIF(sp.last_name, ''), au.raw_user_meta_data->>'last_name', '') AS last_name,
    TRIM(
        COALESCE(NULLIF(sp.first_name, ''), au.raw_user_meta_data->>'first_name', '') || ' ' ||
        COALESCE(NULLIF(sp.last_name, ''), au.raw_user_meta_data->>'last_name', '')
    ) AS full_name,
    COALESCE(NULLIF(sp.student_phone, ''), au.raw_user_meta_data->>'phone', '') AS student_phone,
    COALESCE(NULLIF(sp.parent_phone, ''), au.raw_user_meta_data->>'parent_phone', '') AS parent_phone,
    COALESCE(sp.academic_level, au.raw_user_meta_data->>'academic_level', '') AS academic_level,
    COALESCE(sp.secondary_level, au.raw_user_meta_data->>'secondary_level', '') AS secondary_level,
    EXISTS (
        SELECT 1 FROM public.student_bans sb 
        WHERE sb.student_id = au.id 
        AND sb.is_active = true 
        AND (sb.ban_expires_at IS NULL OR sb.ban_expires_at > NOW())
    ) AS is_banned
FROM auth.users au
LEFT JOIN public.student_profiles sp ON au.id = sp.user_id;

GRANT SELECT ON public.student_full_profiles TO authenticated;


-- ============================================================
-- 3. RPC: get_financial_dashboard_stats
--    Returns revenue and transaction stats for FinancialDashboard.tsx
-- ============================================================
DROP FUNCTION IF EXISTS public.get_financial_dashboard_stats();

CREATE OR REPLACE FUNCTION public.get_financial_dashboard_stats()
RETURNS TABLE(
    total_revenue NUMERIC,
    monthly_revenue NUMERIC,
    total_transactions BIGINT
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
    -- If earnings table doesn't exist, return zeros
    IF NOT EXISTS (
        SELECT 1 FROM information_schema.tables 
        WHERE table_schema = 'public' AND table_name = 'earnings'
    ) THEN
        total_revenue := 0;
        monthly_revenue := 0;
        total_transactions := 0;
        RETURN NEXT;
        RETURN;
    END IF;

    RETURN QUERY
    SELECT 
        COALESCE(SUM(e.amount), 0)::NUMERIC AS total_revenue,
        COALESCE((
            SELECT SUM(e2.amount) 
            FROM public.earnings e2 
            WHERE e2.created_at >= DATE_TRUNC('month', NOW())
        ), 0)::NUMERIC AS monthly_revenue,
        (SELECT COUNT(*) FROM public.earnings)::BIGINT AS total_transactions;
END;
$$;

GRANT EXECUTE ON FUNCTION public.get_financial_dashboard_stats() TO authenticated;


-- ============================================================
-- 4. RPC: get_monthly_leaderboard
--    Returns top students by quiz score for MonthlyLeaderboard.tsx
-- ============================================================
DROP FUNCTION IF EXISTS public.get_monthly_leaderboard(TEXT);

CREATE OR REPLACE FUNCTION public.get_monthly_leaderboard(p_academic_stage TEXT)
RETURNS TABLE(
    student_id UUID,
    display_name TEXT,
    avatar_url TEXT,
    average_score NUMERIC,
    quizzes_completed BIGINT,
    rank BIGINT
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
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
        COALESCE(p.display_name, p.full_name, p.username, 'Anonymous') AS display_name,
        p.avatar_url,
        ROUND(ma.avg_score, 1)::NUMERIC AS average_score,
        ma.total_quizzes AS quizzes_completed,
        ROW_NUMBER() OVER (ORDER BY ma.avg_score DESC) AS rank
    FROM monthly_attempts ma
    LEFT JOIN public.profiles p ON p.id = ma.user_id
    ORDER BY ma.avg_score DESC
    LIMIT 10;
END;
$$;

GRANT EXECUTE ON FUNCTION public.get_monthly_leaderboard(TEXT) TO authenticated;


-- ============================================================
-- 5. RPC: get_videos_with_lecture_codes
--    Returns videos with lecture codes for LectureCodesTab.tsx
-- ============================================================
DROP FUNCTION IF EXISTS public.get_videos_with_lecture_codes();

CREATE OR REPLACE FUNCTION public.get_videos_with_lecture_codes()
RETURNS TABLE(
    id UUID,
    title TEXT,
    course_id UUID,
    course_title TEXT,
    lecture_code_id TEXT,
    secondary_level TEXT,
    unit_name TEXT,
    created_at TIMESTAMPTZ
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
    -- If course_videos table doesn't exist, return empty
    IF NOT EXISTS (
        SELECT 1 FROM information_schema.tables 
        WHERE table_schema = 'public' AND table_name = 'course_videos'
    ) THEN
        RETURN;
    END IF;

    RETURN QUERY
    SELECT 
        cv.id,
        cv.title,
        cv.course_id,
        c.title AS course_title,
        cv.lecture_code_id,
        cv.secondary_level,
        cv.unit_name,
        cv.created_at
    FROM public.course_videos cv
    LEFT JOIN public.courses c ON cv.course_id = c.id
    WHERE cv.lecture_code_id IS NOT NULL
    ORDER BY cv.created_at DESC;
END;
$$;

GRANT EXECUTE ON FUNCTION public.get_videos_with_lecture_codes() TO authenticated;
