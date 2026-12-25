-- =====================================================================
-- Migration 106c: profile_ids_exist(uuid[]) — existence check RPC
--
-- SAFE TO APPLY BEFORE the frontend deploy: it only ADDS a function.
--
-- Purpose: AuthCallbackPage.emailHasProfile resolves auth user ids by
-- email (all_users_view) then checks whether any of them has a profiles
-- row. After 106b restricts profiles SELECT, a student can no longer see
-- other users' profile rows, so the check must go through a narrow
-- SECURITY DEFINER RPC that returns ONLY the ids that exist — no other
-- columns, no row data.
--
-- Disclosure note: caller must already know the candidate ids (they come
-- from all_users_view, which is already readable). The function reveals
-- only "does a profiles row exist for this id" — same information the
-- old direct SELECT exposed.
-- =====================================================================

CREATE OR REPLACE FUNCTION public.profile_ids_exist(p_ids uuid[])
RETURNS SETOF uuid
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $$
    SELECT p.id
    FROM public.profiles p
    WHERE p.id = ANY (p_ids);
$$;

REVOKE ALL ON FUNCTION public.profile_ids_exist(uuid[]) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.profile_ids_exist(uuid[]) TO authenticated, service_role;

-- =====================================================================
-- Manual verification:
--   SELECT * FROM public.profile_ids_exist(ARRAY['<any-user-uuid>']);  -- authenticated OK
--   SELECT * FROM public.profile_ids_exist(ARRAY['<any-user-uuid>']);  -- anon → permission denied
-- =====================================================================

-- =====================================================================
-- ROLLBACK
-- =====================================================================
-- DROP FUNCTION IF EXISTS public.profile_ids_exist(uuid[]);
