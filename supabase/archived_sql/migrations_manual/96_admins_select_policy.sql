-- =====================================================================
-- Migration 96: admins table — restrict SELECT to self + admins
--
-- Problem: `admins_select_authenticated` has USING (true) — ANY logged-in
-- user (student) can read the full admins table: every admin's user_id,
-- email linkage and role.
--
-- Fix: users may read only their OWN row; admins (is_admin definer fn,
-- which bypasses RLS so no recursion) read all rows.
--
-- Verified usage: AuthContext fetches the caller's own admin row;
-- admin dashboards read all rows as admins. No legitimate flow needs a
-- student to enumerate other admins.
-- =====================================================================

DROP POLICY IF EXISTS "admins_select_authenticated" ON public.admins;

CREATE POLICY "admins_select_self_or_admin"
    ON public.admins
    FOR SELECT
    TO authenticated
    USING (user_id = auth.uid() OR public.is_admin(auth.uid()));

-- =====================================================================
-- Manual verification:
--   -- as a normal student (should see ONLY own row or zero rows):
--   SELECT user_id, role FROM public.admins;
--   -- as an admin (should see all rows):
--   SELECT user_id, role FROM public.admins;
-- =====================================================================

-- =====================================================================
-- ROLLBACK
-- =====================================================================
-- DROP POLICY IF EXISTS "admins_select_self_or_admin" ON public.admins;
-- CREATE POLICY "admins_select_authenticated" ON public.admins
--     FOR SELECT TO authenticated USING (true);
