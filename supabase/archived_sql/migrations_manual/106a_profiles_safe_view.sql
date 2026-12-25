-- =====================================================================
-- Migration 106a: B2 profiles — safe public view + self RPC + helpers
-- (additive only; tightening happens in 106b AFTER frontend deploy)
--
-- public_profiles_safe exposes ONLY non-sensitive columns. No email,
-- phone, is_banned, device_*, certificates, role internals.
-- get_my_profile() returns the caller's FULL own row (self-service).
-- Helper functions are SECURITY DEFINER STABLE so 106b's RLS policy
-- can check "is this student mine" without infinite recursion
-- (the project previously hit fix_500_errors from recursive policies).
-- =====================================================================

-- ---------- 1. Safe public view (authenticated only) ----------
CREATE OR REPLACE VIEW public.public_profiles_safe
WITH (security_invoker = true) AS
SELECT
    id,
    display_name,
    username,
    avatar_url,
    academic_level,
    points,
    level
FROM public.profiles;

REVOKE ALL ON public.public_profiles_safe FROM PUBLIC, anon;
GRANT SELECT ON public.public_profiles_safe TO authenticated, service_role;

-- ---------- 2. Self profile RPC (full own row) ----------
CREATE OR REPLACE FUNCTION public.get_my_profile()
RETURNS SETOF public.profiles
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $$
    SELECT * FROM public.profiles WHERE id = auth.uid();
$$;

REVOKE ALL ON FUNCTION public.get_my_profile() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.get_my_profile() TO authenticated, service_role;

-- ---------- 3. Helpers for 106b (no recursion) ----------
-- Is the caller an instructor whose courses this student is enrolled in?
CREATE OR REPLACE FUNCTION public.is_instructor_of_student(p_student_id uuid)
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $$
    SELECT EXISTS (
        SELECT 1
        FROM public.enrollments e
        JOIN public.courses c ON c.id = e.course_id
        WHERE e.student_id = p_student_id
          AND c.instructor_id = auth.uid()
    );
$$;

REVOKE ALL ON FUNCTION public.is_instructor_of_student(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.is_instructor_of_student(uuid) TO authenticated, service_role;

-- Convenience: caller is admin (delegates to existing is_admin).
-- (is_admin already exists — reused directly by 106b.)

-- =====================================================================
-- Manual verification:
--   SELECT * FROM public_profiles_safe;            -- authenticated OK
--   SELECT * FROM public_profiles_safe;            -- anon → permission denied
--   SELECT * FROM get_my_profile();                -- own full row
-- =====================================================================

-- =====================================================================
-- ROLLBACK
-- =====================================================================
-- DROP VIEW IF EXISTS public.public_profiles_safe;
-- DROP FUNCTION IF EXISTS public.get_my_profile();
-- DROP FUNCTION IF EXISTS public.is_instructor_of_student(uuid);
