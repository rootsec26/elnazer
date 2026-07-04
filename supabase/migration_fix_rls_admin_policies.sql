-- ============================================================
-- MIGRATION 4: Fix RLS policies on student_bans
-- The admin policy checks admins.id instead of admins.user_id
-- This prevents admins from reading ban records.
-- ============================================================

-- Drop the broken admin policy
DROP POLICY IF EXISTS "Admins manage bans" ON public.student_bans;

-- Recreate with correct column: user_id instead of id
CREATE POLICY "Admins manage bans" ON public.student_bans
    FOR ALL USING (
        EXISTS (
            SELECT 1 FROM public.admins 
            WHERE user_id = auth.uid()
        )
    );

-- Also fix the related policies on other tables that have the same bug
DROP POLICY IF EXISTS "Admins see all terms" ON public.student_terms_acceptance;
CREATE POLICY "Admins see all terms" ON public.student_terms_acceptance
    FOR ALL USING (
        EXISTS (
            SELECT 1 FROM public.admins 
            WHERE user_id = auth.uid()
        )
    );

DROP POLICY IF EXISTS "Admins see all logouts" ON public.account_logout_tracking;
CREATE POLICY "Admins see all logouts" ON public.account_logout_tracking
    FOR ALL USING (
        EXISTS (
            SELECT 1 FROM public.admins 
            WHERE user_id = auth.uid()
        )
    );

DROP POLICY IF EXISTS "Admins see all code attempts" ON public.lecture_code_attempts;
CREATE POLICY "Admins see all code attempts" ON public.lecture_code_attempts
    FOR ALL USING (
        EXISTS (
            SELECT 1 FROM public.admins 
            WHERE user_id = auth.uid()
        )
    );

DROP POLICY IF EXISTS "Admins see all device tracking" ON public.device_switch_tracking;
CREATE POLICY "Admins see all device tracking" ON public.device_switch_tracking
    FOR ALL USING (
        EXISTS (
            SELECT 1 FROM public.admins 
            WHERE user_id = auth.uid()
        )
    );
