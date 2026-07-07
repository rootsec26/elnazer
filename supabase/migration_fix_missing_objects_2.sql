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
    COALESCE(sp.student_phone, u.raw_user_meta_data->>'phone', '') AS phone,
    COALESCE(sp.academic_level, u.raw_user_meta_data->>'academic_level', '') AS academic_level,
    COALESCE(u.raw_user_meta_data->>'os', '') AS os,
    COALESCE(u.raw_user_meta_data->>'browser', '') AS browser,
    COALESCE(u.raw_user_meta_data->>'device_type', '') AS device_type,
    COALESCE(u.raw_user_meta_data->>'screen_resolution', '') AS screen_resolution,
    COALESCE(u.raw_user_meta_data->>'client_lang', '') AS client_lang,
    COALESCE(u.raw_user_meta_data->>'timezone', '') AS timezone,
    COALESCE(u.raw_user_meta_data->>'user_agent', '') AS user_agent,
    CAST(NULLIF(u.raw_user_meta_data->>'cpu_cores', '') AS INTEGER) AS cpu_cores,
    CAST(NULLIF(u.raw_user_meta_data->>'device_memory', '') AS NUMERIC(4,1)) AS device_memory,
    COALESCE(u.raw_user_meta_data->>'gpu_renderer', '') AS gpu_renderer,
    COALESCE(u.raw_user_meta_data->>'available_resolution', '') AS available_resolution,
    CAST(NULLIF(u.raw_user_meta_data->>'device_pixel_ratio', '') AS NUMERIC(3,1)) AS device_pixel_ratio,
    COALESCE(u.raw_user_meta_data->>'color_depth', '') AS color_depth,
    COALESCE(u.raw_user_meta_data->>'network_effective_type', '') AS network_effective_type,
    COALESCE(u.raw_user_meta_data->>'ip_address', '') AS ip_address,
    COALESCE(u.raw_user_meta_data->>'ip_city', '') AS ip_city,
    COALESCE(u.raw_user_meta_data->>'ip_region', '') AS ip_region,
    COALESCE(u.raw_user_meta_data->>'ip_isp', '') AS ip_isp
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

-- ============================================================
-- FIX: secret_room_codes RLS policies
-- Ensures Admins/Teachers have SELECT and INSERT access to resolve 403 errors
-- ============================================================
ALTER TABLE IF EXISTS public.secret_room_codes ENABLE ROW LEVEL SECURITY;

-- Drop policies from migration 39 (named differently) to avoid conflicts
DROP POLICY IF EXISTS "Secret room codes: Admin read" ON public.secret_room_codes;
DROP POLICY IF EXISTS "Secret room codes: Admin insert" ON public.secret_room_codes;
DROP POLICY IF EXISTS "Secret room codes: Admin update" ON public.secret_room_codes;

DROP POLICY IF EXISTS "Admins can manage secret room codes" ON public.secret_room_codes;
CREATE POLICY "Admins can manage secret room codes" 
    ON public.secret_room_codes
    FOR ALL
    TO authenticated
    USING (
        -- Check direct admins table membership (the canonical source)
        EXISTS (SELECT 1 FROM public.admins WHERE user_id = auth.uid())
        OR
        -- Fallback: check metadata (matches AuthContext.tsx logic where isAdmin = isDbAdmin || isAdminInMetadata)
        EXISTS (
            SELECT 1 FROM auth.users 
            WHERE id = auth.uid() 
            AND (
                COALESCE(raw_user_meta_data->>'admin_role', '') IN ('admin', 'super_admin', 'doctor', 'viewer')
                OR COALESCE(raw_user_meta_data->>'role', '') IN ('admin', 'super_admin', 'doctor', 'viewer')
                OR COALESCE(raw_app_meta_data->>'admin_role', '') IN ('admin', 'super_admin', 'doctor', 'viewer')
                OR COALESCE(raw_app_meta_data->>'role', '') IN ('admin', 'super_admin', 'doctor', 'viewer')
            )
        )
    );

DROP POLICY IF EXISTS "Students can view own secret room codes" ON public.secret_room_codes;
DROP POLICY IF EXISTS "Allow public select for secret codes" ON public.secret_room_codes;
CREATE POLICY "Allow public select for secret codes"
    ON public.secret_room_codes
    FOR SELECT
    TO authenticated
    USING (true);

-- ============================================================
-- FIX: Slow profiles.is_banned query (sequential scan -> index scan)
-- ============================================================
CREATE INDEX IF NOT EXISTS idx_profiles_is_banned ON public.profiles(is_banned);

-- ============================================================
-- FIX: quizzes_with_ratings 400 Bad Request
-- Ensures all quizzes columns exist and the view is recreated to pick them up
-- ============================================================

-- 1. Add all potentially missing columns to quizzes table
ALTER TABLE IF EXISTS public.quizzes
    ADD COLUMN IF NOT EXISTS user_id UUID REFERENCES auth.users(id) ON DELETE SET NULL,
    ADD COLUMN IF NOT EXISTS source_type TEXT NOT NULL DEFAULT 'manual',
    ADD COLUMN IF NOT EXISTS summary_id UUID REFERENCES public.summaries(id) ON DELETE SET NULL,
    ADD COLUMN IF NOT EXISTS subject TEXT,
    ADD COLUMN IF NOT EXISTS department TEXT,
    ADD COLUMN IF NOT EXISTS year TEXT,
    ADD COLUMN IF NOT EXISTS secondary_level TEXT,
    ADD COLUMN IF NOT EXISTS unit_name TEXT,
    ADD COLUMN IF NOT EXISTS max_attempts INTEGER,
    ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ DEFAULT now(),
    ADD COLUMN IF NOT EXISTS grade_id UUID,
    ADD COLUMN IF NOT EXISTS unit_id UUID;

-- 2. Recreate quizzes_with_ratings view to include all current columns
-- Use DROP + CREATE instead of CREATE OR REPLACE to avoid column rename errors
-- when q.* expands to newly added columns (e.g. anti_cheat_disable_copy from migration 31)
DROP VIEW IF EXISTS public.quizzes_with_ratings CASCADE;
CREATE VIEW public.quizzes_with_ratings AS
SELECT
    q.*,
    COALESCE(AVG(r.rating), 0) AS avg_rating,
    COUNT(r.id) AS reviews_count
FROM public.quizzes q
LEFT JOIN public.reviews r ON q.id = r.quiz_id
GROUP BY q.id;
