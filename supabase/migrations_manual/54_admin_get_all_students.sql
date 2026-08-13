-- ============================================================================
-- MIGRATION 54: SECURE ADMIN RPC FOR FULL STUDENT DIRECTORY & QUIZ RLS FIX
-- Date: 2026-08-08
-- Purpose:
--   1. Provide an admin-only SECURITY DEFINER RPC that returns the full
--      student directory (id, full_name, email, academic_level, created_at)
--      so the Student Management UI can render real names/emails/levels
--      instead of "N/A" (standard client queries cannot read other users'
--      emails because of Supabase RLS restrictions).
--   2. Re-assert the quizzes SELECT policy so authenticated users can read
--      published quizzes (fixes the persistent 403 Forbidden error).
-- Safe to run multiple times (idempotent).
-- ============================================================================

-- ============================================================================
-- 1. ENSURE profiles.created_at EXISTS (used for directory ordering)
-- ============================================================================

ALTER TABLE public.profiles
    ADD COLUMN IF NOT EXISTS created_at TIMESTAMPTZ DEFAULT NOW();

-- ============================================================================
-- 2. ADMIN-ONLY STUDENT DIRECTORY RPC (SECURITY DEFINER)
-- ============================================================================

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
        RAISE EXCEPTION 'Access denied: Admin privileges required.';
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
-- 3. FIX quizzes SELECT POLICY: authenticated users can read published quizzes
-- ============================================================================

DROP POLICY IF EXISTS "Allow users to read published quizzes" ON public.quizzes;

CREATE POLICY "Allow users to read published quizzes"
ON public.quizzes
FOR SELECT
TO authenticated
USING (
    status = 'published'
    OR public.is_admin(auth.uid())
);

-- ============================================================================
-- VERIFICATION
-- ============================================================================

SELECT 'Migration 54: Admin directory RPC + quiz RLS fix applied' AS status;
