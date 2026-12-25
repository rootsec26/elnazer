-- =====================================================================
-- Migration 74: Restrict aura_lesson_specs WRITES to super_admin/admin
--
-- is_admin(uuid) returns true for roles ('super_admin','admin','doctor')
-- and does NOT check admins.is_active. The aura_specs_admin_all policy
-- therefore lets 'doctor' (and inactive admins) write lesson specs.
--
-- Fix WITHOUT touching is_admin or the existing permissive policy:
-- add RESTRICTIVE policies on INSERT/UPDATE/DELETE that AND with the
-- permissive one — writes now additionally require an ACTIVE
-- super_admin/admin row in public.admins.
--
-- SELECT stays governed by aura_specs_admin_all (is_admin) so doctors
-- can still READ specs for review.
--
-- NOT APPLIED — show first, apply on approval.
-- =====================================================================

CREATE POLICY "aura_specs_write_super_admin_only_insert" ON public.aura_lesson_specs
    AS RESTRICTIVE FOR INSERT TO authenticated
    WITH CHECK (
        EXISTS (
            SELECT 1 FROM public.admins a
            WHERE a.user_id = auth.uid()
              AND a.role IN ('super_admin', 'admin')
              AND a.is_active = true
        )
    );

CREATE POLICY "aura_specs_write_super_admin_only_update" ON public.aura_lesson_specs
    AS RESTRICTIVE FOR UPDATE TO authenticated
    USING (
        EXISTS (
            SELECT 1 FROM public.admins a
            WHERE a.user_id = auth.uid()
              AND a.role IN ('super_admin', 'admin')
              AND a.is_active = true
        )
    )
    WITH CHECK (
        EXISTS (
            SELECT 1 FROM public.admins a
            WHERE a.user_id = auth.uid()
              AND a.role IN ('super_admin', 'admin')
              AND a.is_active = true
        )
    );

CREATE POLICY "aura_specs_write_super_admin_only_delete" ON public.aura_lesson_specs
    AS RESTRICTIVE FOR DELETE TO authenticated
    USING (
        EXISTS (
            SELECT 1 FROM public.admins a
            WHERE a.user_id = auth.uid()
              AND a.role IN ('super_admin', 'admin')
              AND a.is_active = true
        )
    );

-- Rollback:
--   DROP POLICY IF EXISTS aura_specs_write_super_admin_only_insert ON public.aura_lesson_specs;
--   DROP POLICY IF EXISTS aura_specs_write_super_admin_only_update ON public.aura_lesson_specs;
--   DROP POLICY IF EXISTS aura_specs_write_super_admin_only_delete ON public.aura_lesson_specs;
