-- =====================================================================
-- Migration 95: profiles — close anonymous SELECT + public counter RPC
--
-- Problem: five permissive policies grant SELECT on public.profiles to
-- {public} / {anon,authenticated} with USING (true). Anonymous visitors
-- can dump every student's email, phone, is_banned, device_count, etc.
--
-- Legitimate anon usage found in code: ONLY the homepage stats counter
-- (src/pages/HomePage.tsx ~line 115) which counts profiles. Everything
-- else reads profiles while authenticated.
--
-- Fix:
--   1. Drop the world-readable SELECT policies.
--   2. Add one authenticated-wide SELECT policy (preserves current
--      behaviour for logged-in users — leaderboards etc. still work).
--   3. REVOKE table-level SELECT from anon (defence in depth).
--   4. Add get_public_student_count() RPC so the homepage counter keeps
--      working without exposing rows.
--
-- B2 (column-limited public profile view) is a separate, later step.
-- =====================================================================

-- 1. Drop permissive public SELECT policies (names verified via pg_policies)
DROP POLICY IF EXISTS "Allow public read access"                ON public.profiles;
DROP POLICY IF EXISTS "Allow public read access to profiles"    ON public.profiles;
DROP POLICY IF EXISTS "Profiles are readable by everyone"       ON public.profiles;
DROP POLICY IF EXISTS "Profiles are viewable by everyone"       ON public.profiles;
DROP POLICY IF EXISTS "profiles_public_select"                  ON public.profiles;

-- 2. Authenticated users keep read access (same as today).
DROP POLICY IF EXISTS "profiles_select_authenticated" ON public.profiles;
CREATE POLICY "profiles_select_authenticated"
    ON public.profiles
    FOR SELECT
    TO authenticated
    USING (true);

-- 3. Defence in depth: anon loses the table-level SELECT grant too.
REVOKE SELECT ON public.profiles FROM anon;

-- 4. Narrow public counter for the homepage stats (no row data exposed).
CREATE OR REPLACE FUNCTION public.get_public_student_count()
RETURNS BIGINT
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $$
    SELECT COUNT(*)::BIGINT FROM public.profiles;
$$;

REVOKE ALL ON FUNCTION public.get_public_student_count() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.get_public_student_count() TO anon, authenticated;

-- =====================================================================
-- Manual verification:
--   -- as anon (should return 0 rows / permission denied):
--   SELECT id, email, phone FROM public.profiles LIMIT 5;
--   -- counter still works for anon:
--   SELECT public.get_public_student_count();
--   -- authenticated user still reads profiles (leaderboard etc.):
--   SELECT id, display_name FROM public.profiles LIMIT 5;
-- =====================================================================

-- =====================================================================
-- ROLLBACK
-- =====================================================================
-- DROP FUNCTION IF EXISTS public.get_public_student_count();
-- DROP POLICY IF EXISTS "profiles_select_authenticated" ON public.profiles;
-- GRANT SELECT ON public.profiles TO anon;
-- CREATE POLICY "profiles_public_select" ON public.profiles
--     FOR SELECT TO public USING (true);
-- (The other four dropped policies can be recreated the same way if needed:
--  "Allow public read access", "Allow public read access to profiles",
--  "Profiles are readable by everyone", "Profiles are viewable by everyone"
--  — all were FOR SELECT with qual = true.)
