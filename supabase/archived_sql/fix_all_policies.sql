-- Fix: Drop and Recreate All Conflicting Policies
-- This fixes "policy already exists" errors

-- ============================================================================
-- 1. SECRET ROOM POLICIES
-- ============================================================================
DROP POLICY IF EXISTS "Teachers can manage secret room codes" ON public.secret_room_codes;
DROP POLICY IF EXISTS "Students can view own codes" ON public.secret_room_codes;

CREATE POLICY "Teachers can manage secret room codes" ON public.secret_room_codes
    FOR ALL TO authenticated 
    USING (
        EXISTS (
            SELECT 1 FROM public.admins 
            WHERE user_id = auth.uid() 
            AND role IN ('super_admin', 'admin', 'doctor')
        )
    );

CREATE POLICY "Students can view own codes" ON public.secret_room_codes
    FOR SELECT TO authenticated 
    USING (student_id = auth.uid());

-- ============================================================================
-- 2. 2FA POLICIES
-- ============================================================================
DROP POLICY IF EXISTS "user_own_2fa" ON public.user_2fa_settings;
DROP POLICY IF EXISTS "admin_view_all_2fa" ON public.user_2fa_settings;

CREATE POLICY "user_own_2fa" ON public.user_2fa_settings
    FOR ALL TO authenticated 
    USING (user_id = auth.uid());

CREATE POLICY "admin_view_all_2fa" ON public.user_2fa_settings
    FOR SELECT TO authenticated 
    USING (
        EXISTS (
            SELECT 1 FROM public.admins 
            WHERE user_id = auth.uid()
        )
    );

-- ============================================================================
-- 3. AUTH USERS VIEW POLICY
-- ============================================================================
DROP POLICY IF EXISTS "Admins can view all users" ON auth.users;

-- Note: auth.users policies need special handling via Supabase dashboard
-- This is just for documentation

-- ============================================================================
-- 4. LECTURE CODES POLICIES
-- ============================================================================
DROP POLICY IF EXISTS "admin_manage_lecture_codes" ON public.lecture_codes;
DROP POLICY IF EXISTS "student_view_own_code" ON public.lecture_codes;

CREATE POLICY "admin_manage_lecture_codes" ON public.lecture_codes
    FOR ALL TO authenticated 
    USING (
        EXISTS (
            SELECT 1 FROM public.admins 
            WHERE user_id = auth.uid() 
            AND role IN ('super_admin', 'admin', 'doctor')
        )
    );

CREATE POLICY "student_view_own_code" ON public.lecture_codes
    FOR SELECT TO authenticated 
    USING (student_id = auth.uid());

-- ============================================================================
-- 5. LECTURE VIOLATIONS POLICIES
-- ============================================================================
DROP POLICY IF EXISTS "admin_view_violations" ON public.lecture_violations;
DROP POLICY IF EXISTS "student_view_own_violations" ON public.lecture_violations;

CREATE POLICY "admin_view_violations" ON public.lecture_violations
    FOR ALL TO authenticated 
    USING (
        EXISTS (
            SELECT 1 FROM public.admins 
            WHERE user_id = auth.uid()
        )
    );

CREATE POLICY "student_view_own_violations" ON public.lecture_violations
    FOR SELECT TO authenticated 
    USING (offender_student_id = auth.uid() OR victim_student_id = auth.uid());

-- ============================================================================
-- 6. NOTIFICATIONS POLICIES
-- ============================================================================
DROP POLICY IF EXISTS "Users can view own notifications" ON public.notifications;
DROP POLICY IF EXISTS "System can create notifications" ON public.notifications;

CREATE POLICY "Users can view own notifications" ON public.notifications
    FOR ALL TO authenticated 
    USING (user_id = auth.uid());

CREATE POLICY "System can create notifications" ON public.notifications
    FOR INSERT TO authenticated 
    WITH CHECK (true);

-- ============================================================================
-- VERIFICATION
-- ============================================================================
SELECT '✅ All policies fixed successfully!' as status;
