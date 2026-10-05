-- ============================================================================
-- MIGRATION 60: FIX 42P17 - "infinite recursion detected in policy for relation admins"
-- ============================================================================
-- ROOT CAUSES FOUND IN THIS REPO'S SQL HISTORY
--
--  (A) SELF-REFERENCING POLICIES ON public.admins
--      supabase/admin_permissions_and_invitations.sql creates:
--          CREATE POLICY "super_admin_can_delete_admins" ON public.admins
--            USING ( ... AND (SELECT role FROM public.admins WHERE user_id = auth.uid()) ...);
--      supabase/auth_tables_reset.sql and migrations_manual/02_rls_policies.sql create:
--          "Only super admins can manage admins"
--            USING (EXISTS (SELECT 1 FROM public.admins a WHERE ...));
--      A sub-query on the SAME table inside one of its own policies makes
--      PostgreSQL raise 42P17 (infinite recursion) on ANY access to admins.
--
--  (B) FORCE ROW LEVEL SECURITY + SECURITY DEFINER helpers
--      migrations_manual/39_security_hardening_zero_trust.sql,
--      supabase/protect_admins.sql, supabase/super_admin_fix.sql and
--      supabase/ultimate_security_protection.sql all run:
--          ALTER TABLE public.admins FORCE ROW LEVEL SECURITY;
--      With FORCE enabled, even the table owner is subject to the policies.
--      The SECURITY DEFINER helpers is_admin()/is_super_admin() are owned by
--      that same owner and query public.admins, while the admins policies call
--      is_admin()/is_super_admin() -> the policy re-enters itself -> recursion.
--
--  FIX APPLIED HERE (idempotent, safe to run more than once)
--     1. force_row_security = false on public.admins
--     2. drop EVERY policy on public.admins (whatever script created it)
--     3. recreate is_admin()/is_super_admin() as SECURITY DEFINER + STABLE with
--        a pinned search_path (they can never be blocked, never re-enter RLS)
--     4. recreate a minimal non-recursive policy set:
--        - SELECT   : TO authenticated, USING (true)  (other tables' policies do
--                     EXISTS (SELECT 1 FROM public.admins ...) and need to read it)
--        - INSERT/UPDATE/DELETE : only public.is_super_admin() (SECURITY DEFINER,
--                     NEVER an inline sub-query on admins)
--     5. expose get_admin_user_ids() so the frontend stops doing
--        supabase.from("admins").select("user_id") for notification fan-out
--
-- VERIFY AFTER RUNNING (should return 0 recursive policies, 4 clean ones):
--     SELECT policyname, qual, with_check FROM pg_policies
--      WHERE schemaname = 'public' AND tablename = 'admins';
-- ============================================================================

-- ----------------------------------------------------------------------------
-- STEP 1: stop forcing RLS on public.admins (root cause B)
-- ----------------------------------------------------------------------------
DO $$
BEGIN
    ALTER TABLE public.admins SET (force_row_security = false);
EXCEPTION WHEN OTHERS THEN
    RAISE NOTICE 'force_row_security could not be changed: %', SQLERRM;
END $$;

-- ----------------------------------------------------------------------------
-- STEP 2: drop EVERY policy currently defined on public.admins (root cause A)
-- ----------------------------------------------------------------------------
DO $$
DECLARE
    pol RECORD;
BEGIN
    FOR pol IN
        SELECT policyname
          FROM pg_policies
         WHERE schemaname = 'public'
           AND tablename = 'admins'
    LOOP
        EXECUTE format('DROP POLICY IF EXISTS %I ON public.admins', pol.policyname);
        RAISE NOTICE 'Dropped admins policy: %', pol.policyname;
    END LOOP;
END $$;

-- ----------------------------------------------------------------------------
-- STEP 3: admin helper functions - SECURITY DEFINER + STABLE + pinned search_path
--         They read public.admins as the function owner, which bypasses RLS
--         (force_row_security is now off), so they can never recurse.
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.is_super_admin(user_uuid UUID)
RETURNS BOOLEAN
LANGUAGE plpgsql
SECURITY DEFINER
STABLE
SET search_path = public, pg_temp
AS $$
BEGIN
    IF user_uuid IS NULL THEN
        RETURN false;
    END IF;
    RETURN EXISTS (
        SELECT 1 FROM public.admins
         WHERE user_id = user_uuid
           AND role = 'super_admin'
    );
END;
$$;

CREATE OR REPLACE FUNCTION public.is_admin(user_uuid UUID)
RETURNS BOOLEAN
LANGUAGE plpgsql
SECURITY DEFINER
STABLE
SET search_path = public, pg_temp
AS $$
BEGIN
    IF user_uuid IS NULL THEN
        RETURN false;
    END IF;
    RETURN EXISTS (
        SELECT 1 FROM public.admins
         WHERE user_id = user_uuid
           AND role IN ('super_admin', 'admin', 'doctor')
    );
END;
$$;

GRANT EXECUTE ON FUNCTION public.is_admin(UUID) TO anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.is_super_admin(UUID) TO anon, authenticated, service_role;

-- ----------------------------------------------------------------------------
-- STEP 4: clean, non-recursive policies on public.admins
--         None of them may contain a sub-query on public.admins.
-- ----------------------------------------------------------------------------
ALTER TABLE public.admins ENABLE ROW LEVEL SECURITY;

-- SELECT: any authenticated user may read the admin list (role checks in other
-- policies rely on it). USING (true) cannot recurse by definition.
CREATE POLICY "admins_select_authenticated"
    ON public.admins
    FOR SELECT
    TO authenticated
    USING (true);

-- INSERT: super admins only, via the SECURITY DEFINER helper
CREATE POLICY "admins_insert_super_admin_only"
    ON public.admins
    FOR INSERT
    TO authenticated
    WITH CHECK (public.is_super_admin(auth.uid()));

-- UPDATE: super admins only
CREATE POLICY "admins_update_super_admin_only"
    ON public.admins
    FOR UPDATE
    TO authenticated
    USING (public.is_super_admin(auth.uid()))
    WITH CHECK (public.is_super_admin(auth.uid()));

-- DELETE: super admins only
CREATE POLICY "admins_delete_super_admin_only"
    ON public.admins
    FOR DELETE
    TO authenticated
    USING (public.is_super_admin(auth.uid()));

GRANT SELECT, INSERT, UPDATE, DELETE ON public.admins TO authenticated;

-- ----------------------------------------------------------------------------
-- STEP 5: RPC used by the frontend instead of querying public.admins directly
--         (useNotifications.notifyAdmins + AdminNotifications "all_staff")
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.get_admin_user_ids()
RETURNS UUID[]
LANGUAGE sql
SECURITY DEFINER
STABLE
SET search_path = public, pg_temp
AS $$
    SELECT COALESCE(array_agg(a.user_id), '{}'::uuid[])
      FROM public.admins a;
$$;

REVOKE EXECUTE ON FUNCTION public.get_admin_user_ids() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.get_admin_user_ids() TO authenticated, service_role;

-- ----------------------------------------------------------------------------
-- STEP 6: log
-- ----------------------------------------------------------------------------
DO $$
BEGIN
    INSERT INTO public.system_logs (level, message, metadata, created_at)
    VALUES (
        'warning',
        'Migration 60 applied - fixed admins table infinite recursion (42P17)',
        jsonb_build_object(
            'fix1', 'force_row_security disabled on public.admins',
            'fix2', 'all policies on public.admins dropped and recreated without inline admins sub-queries',
            'fix3', 'is_admin/is_super_admin recreated as SECURITY DEFINER STABLE with pinned search_path',
            'fix4', 'added get_admin_user_ids() RPC so the frontend never selects public.admins directly'
        ),
        NOW()
    );
EXCEPTION WHEN OTHERS THEN
    NULL;
END $$;
