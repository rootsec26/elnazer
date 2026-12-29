-- ============================================================
-- Ghost Owner — private config delta
--
-- The previously applied version of 20261230120000_ghost_owner
-- hardcoded the owner email inside SECURITY DEFINER functions.
-- This migration moves the owner identity into public.owner_config
-- (service-role only) so no private identifier lives in the repo.
--
-- Remote-only delta: create the config table and replace the two
-- helper functions. Policies and leaderboard are unchanged (they
-- call is_ghost_owner() by name).
-- ============================================================

CREATE TABLE IF NOT EXISTS public.owner_config (
    key   TEXT PRIMARY KEY,
    value TEXT NOT NULL
);

ALTER TABLE public.owner_config ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.owner_config FROM PUBLIC, anon, authenticated;
GRANT SELECT ON public.owner_config TO service_role;

CREATE OR REPLACE FUNCTION public.is_ghost_owner()
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $$
    SELECT auth.uid() IS NOT NULL
       AND auth.uid() = (
           SELECT NULLIF(value, '')::uuid
           FROM public.owner_config
           WHERE key = 'owner_user_id'
       );
$$;

CREATE OR REPLACE FUNCTION public.is_ghost_owner_id(p_user_id UUID)
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $$
    SELECT p_user_id IS NOT NULL
       AND p_user_id = (
           SELECT NULLIF(value, '')::uuid
           FROM public.owner_config
           WHERE key = 'owner_user_id'
       );
$$;

REVOKE ALL ON FUNCTION public.is_ghost_owner() FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.is_ghost_owner_id(UUID) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.is_ghost_owner() TO authenticated;
GRANT EXECUTE ON FUNCTION public.is_ghost_owner_id(UUID) TO authenticated, service_role;
