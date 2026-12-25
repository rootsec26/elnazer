-- =====================================================================
-- Migration 95a: get_public_student_count() — anon-safe counter RPC
--
-- SAFE TO APPLY BEFORE the frontend deploy: it only ADDS a function.
-- The homepage still uses the old profiles count query until the new
-- frontend is live; nothing breaks either way.
--
-- Purpose: after 95b closes anonymous SELECT on profiles, the homepage
-- stats counter (src/pages/HomePage.tsx) needs a narrow RPC that returns
-- a single number — no row data.
-- =====================================================================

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
-- ROLLBACK
-- =====================================================================
-- DROP FUNCTION IF EXISTS public.get_public_student_count();
