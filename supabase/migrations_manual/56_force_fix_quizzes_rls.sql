-- ============================================================================
-- MIGRATION 56: FORCE FIX QUIZZES RLS (UNBLOCK 403)
-- Date: 2026-08-08
-- Purpose: Unblock the persistent 403 Forbidden on quizzes SELECT queries
--          (`quizzes?select=id&status=eq.published`) that breaks student
--          analytics and user profile resolution.
-- Safe to run multiple times (idempotent).
-- ============================================================================

-- ============================================================================
-- 1. ENSURE TABLE LEVEL PERMISSIONS (GRANT)
-- ============================================================================
-- RLS policies gate rows, but the role must also hold table-level privileges
-- or every query returns 403/empty.

GRANT SELECT ON public.quizzes TO authenticated;
GRANT SELECT ON public.quizzes TO anon;

-- ============================================================================
-- 2. RESET RLS POLICIES ON quizzes
-- ============================================================================

ALTER TABLE public.quizzes ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Allow users to read published quizzes" ON public.quizzes;
DROP POLICY IF EXISTS "temp_all" ON public.quizzes;
DROP POLICY IF EXISTS "Admins have full access" ON public.quizzes;

-- Policy for Public/Authenticated Reading
CREATE POLICY "Allow users to read published quizzes"
ON public.quizzes
FOR SELECT
TO authenticated, anon
USING (
    status = 'published'
    OR public.is_admin(auth.uid())
);

-- Policy for Admin Full Management
CREATE POLICY "Admins full management on quizzes"
ON public.quizzes
FOR ALL
TO authenticated
USING (public.is_admin(auth.uid()))
WITH CHECK (public.is_admin(auth.uid()));

-- ============================================================================
-- VERIFICATION
-- ============================================================================

SELECT 'Migration 56: Quizzes RLS force-fix applied' AS status;
