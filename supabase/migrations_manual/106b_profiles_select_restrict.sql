-- =====================================================================
-- Migration 106b: B2 profiles — RESTRICT profiles SELECT
-- ⚠️ DEPLOY ORDER: publish frontend changes FIRST (they read other
--    students via public_profiles_safe / get_my_profile), THEN apply.
--
-- Replaces the world-readable policies:
--   "profiles_select_anon" / "profiles_select_authenticated" USING(true)
-- with a single policy: own row OR admin OR instructor-of-student.
-- Helpers are SECURITY DEFINER so no RLS recursion.
-- Admin Realtime subscription (UserManagement.tsx) keeps working —
-- admins satisfy the policy.
-- =====================================================================

DROP POLICY IF EXISTS "profiles_select_anon" ON public.profiles;
DROP POLICY IF EXISTS "profiles_select_authenticated" ON public.profiles;
DROP POLICY IF EXISTS "profiles_select_public" ON public.profiles;
DROP POLICY IF EXISTS "profiles_select_restricted" ON public.profiles;

CREATE POLICY "profiles_select_restricted" ON public.profiles
    FOR SELECT TO authenticated
    USING (
        id = auth.uid()
        OR public.is_admin(auth.uid())
        OR public.is_instructor_of_student(id)
    );

-- anon keeps ZERO access to profiles (95b already dropped anon SELECT;
-- this is defensive).
DROP POLICY IF EXISTS "profiles_select_anon_public" ON public.profiles;

-- =====================================================================
-- Manual verification:
--   -- student SELECT * FROM profiles → only own row
--   -- student SELECT * FROM profiles WHERE id=<other> → 0 rows
--   -- admin sees all; instructor sees own students
--   -- UserManagement realtime channel still receives profile updates
-- =====================================================================

-- =====================================================================
-- ROLLBACK
-- =====================================================================
-- DROP POLICY IF EXISTS "profiles_select_restricted" ON public.profiles;
-- CREATE POLICY "profiles_select_authenticated" ON public.profiles
--   FOR SELECT TO authenticated USING (true);
-- CREATE POLICY "profiles_select_anon" ON public.profiles
--   FOR SELECT TO anon USING (true);  -- only if 95b not yet applied
