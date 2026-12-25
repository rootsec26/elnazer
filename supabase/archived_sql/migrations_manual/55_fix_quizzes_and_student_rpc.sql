-- ============================================================================
-- MIGRATION 55: FIX QUIZZES RLS (403) & SECURE ADMIN STUDENT DIRECTORY RPC
-- Date: 2026-08-08
-- Purpose:
--   1. Fix the 403 Forbidden error on `quizzes?select=id` and
--      `quizzes?status=eq.published` (used by student analytics): authenticated
--      users must be able to SELECT published quizzes; admins read all.
--   2. Supply a SECURITY DEFINER RPC that loads the full student directory
--      (Email, Name, Academic Level) for the Student Management UI without
--      RLS blocking other users' PII.
-- Safe to run multiple times (idempotent).
-- ============================================================================

-- ============================================================================
-- 1. FIX quizzes READ POLICY
-- ============================================================================

DROP POLICY IF EXISTS "Allow users to read published quizzes" ON public.quizzes;
DROP POLICY IF EXISTS "temp_all" ON public.quizzes;

CREATE POLICY "Allow users to read published quizzes"
ON public.quizzes
FOR SELECT
TO authenticated
USING (
    status = 'published'
    OR public.is_admin(auth.uid())
);

-- Ensure authenticated role has table-level SELECT (RLS policies are the
-- access gate; without this GRANT even valid policies yield 403/empty rows)
GRANT SELECT ON public.quizzes TO authenticated;

-- ============================================================================
-- 2. SECURITY DEFINER RPC FOR ADMIN STUDENTS DIRECTORY
-- ============================================================================

-- Ensure profiles.created_at exists (used for directory ordering)
ALTER TABLE public.profiles
    ADD COLUMN IF NOT EXISTS created_at TIMESTAMPTZ DEFAULT NOW();

CREATE OR REPLACE FUNCTION public.get_admin_students_directory()
RETURNS TABLE (
    id UUID,
    full_name TEXT,
    email TEXT,
    academic_level TEXT,
    created_at TIMESTAMPTZ
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, auth
AS $$
BEGIN
    -- Strict security check: caller MUST be an admin
    IF NOT public.is_admin(auth.uid()) THEN
        RAISE EXCEPTION 'Access denied';
    END IF;

    RETURN QUERY
    SELECT
        p.id,
        COALESCE(p.full_name, u.raw_user_meta_data->>'full_name', 'Unnamed Student')::TEXT AS full_name,
        COALESCE(u.email, p.email, 'No Email')::TEXT AS email,
        COALESCE(p.academic_level, u.raw_user_meta_data->>'academic_level', 'Not Specified')::TEXT AS academic_level,
        COALESCE(p.created_at, u.created_at) AS created_at
    FROM public.profiles p
    LEFT JOIN auth.users u ON p.id = u.id
    ORDER BY COALESCE(p.created_at, u.created_at) DESC;
END;
$$;

GRANT EXECUTE ON FUNCTION public.get_admin_students_directory() TO authenticated;

-- ============================================================================
-- VERIFICATION
-- ============================================================================

SELECT 'Migration 55: Quizzes RLS fix + admin students directory RPC applied' AS status;
