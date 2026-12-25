-- =====================================================================
-- Migration 95b: profiles — close anonymous SELECT
--
-- ⚠️ APPLY ONLY AFTER the new frontend (HomePage using
--    get_public_student_count) is deployed to production.
--
-- Problem: five permissive policies grant SELECT on public.profiles to
-- {public} / {anon,authenticated} with USING (true). Anonymous visitors
-- can dump every student's email, phone, is_banned, device_count, etc.
--
-- Legitimate anon usage found in code: ONLY the homepage stats counter
-- (now served by get_public_student_count from migration 95a).
-- Everything else reads profiles while authenticated.
--
-- Order of operations inside this file is deliberate:
--   1. Create the authenticated-wide replacement policy FIRST (so
--      authenticated users never lose access, even mid-migration).
--   2. THEN drop the world-readable policies.
--   3. REVOKE the table-level SELECT grant from anon (defence in depth).
-- =====================================================================

-- 1. Replacement policy for authenticated users (created before drops).
DROP POLICY IF EXISTS "profiles_select_authenticated" ON public.profiles;
CREATE POLICY "profiles_select_authenticated"
    ON public.profiles
    FOR SELECT
    TO authenticated
    USING (true);

-- 2. Drop every policy that exposes profiles to anon/public.
--    (Names verified via pg_policies — includes the {public}-roled dupes.)
DROP POLICY IF EXISTS "Allow public read access"                ON public.profiles;
DROP POLICY IF EXISTS "Allow public read access to profiles"    ON public.profiles;
DROP POLICY IF EXISTS "Profiles are readable by everyone"       ON public.profiles;
DROP POLICY IF EXISTS "Profiles are viewable by everyone"       ON public.profiles;
DROP POLICY IF EXISTS "profiles_public_select"                  ON public.profiles;

-- 3. Defence in depth: anon loses the table-level SELECT grant too.
REVOKE SELECT ON public.profiles FROM anon;

-- =====================================================================
-- Manual verification:
--   -- as anon (should return 0 rows / permission denied):
--   SELECT id, email, phone FROM public.profiles LIMIT 5;
--   -- counter still works for anon:
--   SELECT public.get_public_student_count();
--   -- authenticated user still reads profiles (leaderboard etc.):
--   SET LOCAL ROLE authenticated;
--   SELECT id, display_name FROM public.profiles LIMIT 5;
-- =====================================================================

-- =====================================================================
-- ROLLBACK
-- =====================================================================
-- DROP POLICY IF EXISTS "profiles_select_authenticated" ON public.profiles;
-- GRANT SELECT ON public.profiles TO anon;
-- CREATE POLICY "profiles_public_select" ON public.profiles
--     FOR SELECT TO public USING (true);
-- (The other four dropped policies can be recreated identically —
--  all were FOR SELECT with qual = true.)
