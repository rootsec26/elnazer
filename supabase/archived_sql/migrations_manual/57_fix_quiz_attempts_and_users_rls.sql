-- ============================================================================
-- MIGRATION 57: FIX QUIZ_ATTEMPTS + USERS RLS (UNBLOCK 42501/403)
-- Date: 2026-08-13
-- Purpose: Unblock the persistent 403 Forbidden on quiz_attempts SELECT
--          queries and the "permission denied for table users (42501)" that
--          surfaces when creating quizzes or loading analytics.
--          Client code now reads user info exclusively through the public
--          `profiles` table instead of joining `auth.users`, so the remaining
--          fix here is proper grants + an RLS SELECT policy on quiz_attempts.
-- Safe to run multiple times (idempotent).
-- ============================================================================

-- ============================================================================
-- 1. ENSURE TABLE LEVEL PERMISSIONS (GRANT)
-- ============================================================================
-- Table-level privileges gate every query before RLS rows are even considered.
-- `submitAttempt` (client insert) and `getUserAttempts` (client select) both
-- hit quiz_attempts directly, so authenticated needs SELECT + INSERT + UPDATE.

GRANT SELECT, INSERT, UPDATE ON public.quiz_attempts TO authenticated;

-- ============================================================================
-- 2. RESET RLS POLICIES ON quiz_attempts
-- ============================================================================

ALTER TABLE public.quiz_attempts ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Admins read all quiz attempts" ON public.quiz_attempts;
DROP POLICY IF EXISTS "Users read own attempts" ON public.quiz_attempts;
DROP POLICY IF EXISTS "Allow users to read own attempts" ON public.quiz_attempts;
DROP POLICY IF EXISTS "Users can view own quiz attempts" ON public.quiz_attempts;
DROP POLICY IF EXISTS "Admins can view all quiz attempts" ON public.quiz_attempts;

-- SELECT: admins can read every attempt; every user can read their own.
CREATE POLICY "Admins read all quiz attempts"
ON public.quiz_attempts
FOR SELECT
TO authenticated
USING (
    public.is_admin(auth.uid())
    OR auth.uid() = user_id
);

-- ============================================================================
-- VERIFICATION
-- ============================================================================

SELECT 'Migration 57: quiz_attempts RLS + grants applied' AS status;