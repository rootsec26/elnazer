-- ROLLBACK for 96_admins_select_policy — regenerated 2026-11-16 from live catalog (defs: _db_snapshot/function_defs_raw.txt; policies/proacl: live SELECT).
-- Run inside a transaction.

DROP POLICY IF EXISTS "admins_select_self_or_admin" ON public.admins;
CREATE POLICY "admins_select_authenticated" ON public.admins
    FOR SELECT
    TO authenticated
    USING (true);

-- ROLLBACK END
