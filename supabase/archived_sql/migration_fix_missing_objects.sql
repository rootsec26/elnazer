-- ============================================================
-- MIGRATION: Fix Missing Views, RPC Functions, and RLS
-- Run this in Supabase SQL Editor
-- ============================================================

-- ============================================================
-- 1. VIEW: admin_list_view
-- ============================================================
DROP VIEW IF EXISTS public.admin_list_view;

CREATE OR REPLACE VIEW public.admin_list_view AS
SELECT 
    a.id,
    a.user_id,
    u.email,
    a.role,
    a.created_at AS admin_since,
    a.updated_at,
    COALESCE(sp.first_name, u.raw_user_meta_data->>'first_name', '') AS first_name,
    COALESCE(sp.last_name, u.raw_user_meta_data->>'last_name', '') AS last_name,
    u.last_sign_in_at
FROM public.admins a
JOIN auth.users u ON a.user_id = u.id
LEFT JOIN public.student_profiles sp ON u.id = sp.user_id
ORDER BY 
    CASE a.role 
        WHEN 'super_admin' THEN 1 
        WHEN 'doctor' THEN 2
        WHEN 'admin' THEN 3
        ELSE 4 
    END,
    a.created_at DESC;

GRANT SELECT ON public.admin_list_view TO authenticated;


-- ============================================================
-- 2. RPC: get_admin_analytics_summary
--    Returns shape matching AdminAnalyticsPage.tsx expectations
-- ============================================================
DROP FUNCTION IF EXISTS public.get_admin_analytics_summary();

CREATE OR REPLACE FUNCTION public.get_admin_analytics_summary()
RETURNS TABLE(
    total_users BIGINT,
    total_messages BIGINT,
    total_views BIGINT,
    total_clicks BIGINT,
    top_content_types JSONB,
    recent_activity JSONB
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
    RETURN QUERY
    SELECT 
        -- Total registered users
        (SELECT COUNT(*) FROM auth.users)::BIGINT AS total_users,
        
        -- Total messages (from chat_messages if exists, else 0)
        (SELECT COALESCE(COUNT(*), 0) FROM public.chat_messages)::BIGINT AS total_messages,
        
        -- Total views
        (SELECT COALESCE(COUNT(*), 0) FROM public.analytics WHERE action_type = 'view')::BIGINT AS total_views,
        
        -- Total clicks
        (SELECT COALESCE(COUNT(*), 0) FROM public.analytics WHERE action_type = 'click')::BIGINT AS total_clicks,
        
        -- Top content types as JSON array
        (
            SELECT COALESCE(
                jsonb_agg(jsonb_build_object('type', content_type, 'count', cnt) ORDER BY cnt DESC),
                '[]'::jsonb
            )
            FROM (
                SELECT content_type, COUNT(*) AS cnt
                FROM public.analytics
                GROUP BY content_type
                ORDER BY cnt DESC
                LIMIT 5
            ) sub
        )::JSONB AS top_content_types,
        
        -- Recent activity as JSON array
        (
            SELECT COALESCE(
                jsonb_agg(jsonb_build_object('action', action_type, 'content_type', content_type, 'created_at', created_at) ORDER BY created_at DESC),
                '[]'::jsonb
            )
            FROM (
                SELECT action_type, content_type, created_at
                FROM public.analytics
                ORDER BY created_at DESC
                LIMIT 10
            ) sub
        )::JSONB AS recent_activity;
END;
$$;

GRANT EXECUTE ON FUNCTION public.get_admin_analytics_summary() TO authenticated;


-- ============================================================
-- 3. RPC: get_banned_users_list
--    Returns all currently banned users with ban details
-- ============================================================
DROP FUNCTION IF EXISTS public.get_banned_users_list();

CREATE OR REPLACE FUNCTION public.get_banned_users_list()
RETURNS TABLE(
    user_id UUID,
    email TEXT,
    display_name TEXT,
    ban_type TEXT,
    ban_reason TEXT,
    banned_at TIMESTAMPTZ,
    ban_expires_at TIMESTAMPTZ
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
    RETURN QUERY
    SELECT 
        sb.student_id AS user_id,
        au.email,
        COALESCE(
            p.display_name,
            p.full_name,
            p.first_name || ' ' || p.last_name,
            au.email
        ) AS display_name,
        sb.ban_type,
        sb.ban_reason,
        sb.banned_at,
        sb.ban_expires_at
    FROM public.student_bans sb
    JOIN auth.users au ON sb.student_id = au.id
    LEFT JOIN public.profiles p ON sb.student_id = p.id
    WHERE sb.is_active = true
    ORDER BY sb.banned_at DESC;
END;
$$;

GRANT EXECUTE ON FUNCTION public.get_banned_users_list() TO authenticated;


-- ============================================================
-- 4. RPC: get_violation_statistics
--    Returns violation and ban counts
-- ============================================================
DROP FUNCTION IF EXISTS public.get_violation_statistics();

CREATE OR REPLACE FUNCTION public.get_violation_statistics()
RETURNS TABLE(
    total_violations BIGINT,
    active_bans BIGINT,
    violations_today BIGINT,
    violations_this_week BIGINT
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
    RETURN QUERY
    SELECT 
        (SELECT COUNT(*) FROM public.lecture_violations)::BIGINT,
        (SELECT COUNT(*) FROM public.student_bans WHERE is_active = true)::BIGINT,
        (SELECT COUNT(*) FROM public.lecture_violations WHERE created_at > NOW() - INTERVAL '1 day')::BIGINT,
        (SELECT COUNT(*) FROM public.lecture_violations WHERE created_at > NOW() - INTERVAL '7 days')::BIGINT;
END;
$$;

GRANT EXECUTE ON FUNCTION public.get_violation_statistics() TO authenticated;


-- ============================================================
-- 5. FIX: user_roles RLS policies
--    Current policies are wide open (USING (true) for all).
--    Restrict to: users can only SELECT their own row,
--    service_role handles mutations.
-- ============================================================

-- Drop overly permissive policies
DROP POLICY IF EXISTS "Enable read access for authenticated users" ON public.user_roles;
DROP POLICY IF EXISTS "Enable insert access for user_roles" ON public.user_roles;
DROP POLICY IF EXISTS "Enable update access for user_roles" ON public.user_roles;
DROP POLICY IF EXISTS "Enable delete access for user_roles" ON public.user_roles;

-- SELECT: Users can read their own role
CREATE POLICY "Users can read own role"
    ON public.user_roles FOR SELECT
    TO authenticated
    USING (user_id = auth.uid());

-- SELECT: Admins can read all roles
CREATE POLICY "Admins can read all roles"
    ON public.user_roles FOR SELECT
    TO authenticated
    USING (
        EXISTS (
            SELECT 1 FROM public.admins
            WHERE user_id = auth.uid()
            AND role IN ('super_admin', 'admin')
        )
    );

-- INSERT: Only service_role can insert (via admin functions)
-- No INSERT policy for authenticated = only service_role can insert

-- UPDATE: Only service_role can update (via admin functions)
-- No UPDATE policy for authenticated = only service_role can update

-- DELETE: Only service_role can delete
-- No DELETE policy for authenticated = only service_role can delete


-- ============================================================
-- 6. FIX: Create 'unban_student' alias (frontend calls this name)
--    The existing function is named 'admin_unban_student'
-- ============================================================
DROP FUNCTION IF EXISTS public.unban_student(UUID);

CREATE OR REPLACE FUNCTION public.unban_student(p_student_id UUID)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
    -- Delegate to admin_unban_student if it exists
    IF EXISTS (
        SELECT 1 FROM pg_proc WHERE proname = 'admin_unban_student'
    ) THEN
        RETURN public.admin_unban_student(p_student_id);
    END IF;

    -- Fallback: directly unban
    UPDATE public.student_bans
    SET is_active = false, updated_at = NOW()
    WHERE student_id = p_student_id AND is_active = true;

    UPDATE public.profiles
    SET banned_until = NULL, ban_reason = NULL
    WHERE id = p_student_id;

    RETURN jsonb_build_object(
        'success', true,
        'message', 'Student unbanned successfully'
    );
END;
$$;

GRANT EXECUTE ON FUNCTION public.unban_student(UUID) TO authenticated;


-- ============================================================
-- 7. SAFETY: Ensure chat_messages table exists (for analytics)
--    If it doesn't exist, get_admin_analytics_summary returns 0
-- ============================================================
CREATE TABLE IF NOT EXISTS public.chat_messages (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID REFERENCES auth.users(id) ON DELETE SET NULL,
    content TEXT,
    role TEXT DEFAULT 'user',
    created_at TIMESTAMPTZ DEFAULT NOW()
);

ALTER TABLE public.chat_messages ENABLE ROW LEVEL SECURITY;

-- Only service_role should write to chat_messages
CREATE POLICY "Service role manages chat_messages"
    ON public.chat_messages FOR ALL
    TO service_role
    USING (true)
    WITH CHECK (true);

GRANT SELECT ON public.chat_messages TO authenticated;
