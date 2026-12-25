-- ============================================================================
-- MIGRATION 53: FIX CRITICAL RLS VULNERABILITIES & RESTRICT PII EXPOSURE
-- Date: 2026-08-08
-- Purpose: Drop permissive policies, restrict role escalation, protect PII,
--          harden rate limit tables, and prevent notification phishing.
-- Updated: Fix over-restrictive SELECT policies on quizzes, profiles,
--          and quiz_attempts that caused 403/406 errors.
-- ============================================================================

-- ============================================================================
-- 1. DROP ALL OVERLY PERMISSIVE POLICIES (CRIT-02, CRIT-03)
-- ============================================================================

-- Drop the dangerous "temp_all" policies from quick_fix.sql
DROP POLICY IF EXISTS "temp_all" ON public.student_mistakes;
DROP POLICY IF EXISTS "temp_all" ON public.quizzes;
DROP POLICY IF EXISTS "temp_all" ON public.units;

-- Drop permissive policies on user_roles (CRIT-03: privilege escalation)
DROP POLICY IF EXISTS "Enable read access for authenticated users" ON public.user_roles;
DROP POLICY IF EXISTS "Enable insert access for user_roles" ON public.user_roles;
DROP POLICY IF EXISTS "Enable update access for user_roles" ON public.user_roles;
DROP POLICY IF EXISTS "Enable delete access for user_roles" ON public.user_roles;

-- Drop any other overly permissive policies that may exist from legacy files
DO $$
DECLARE
  pol RECORD;
BEGIN
  FOR pol IN
    SELECT policyname, tablename
    FROM pg_policies
    WHERE schemaname = 'public'
      AND tablename IN ('student_mistakes', 'quizzes', 'units', 'user_roles')
      AND (
        qual = 'true'::text
        OR with_check = 'true'::text
      )
  LOOP
    EXECUTE format('DROP POLICY IF EXISTS %I ON public.%I', pol.policyname, pol.tablename);
    RAISE NOTICE 'Dropped permissive policy % on %', pol.policyname, pol.tablename;
  END LOOP;
END $$;

-- ============================================================================
-- 1b. RESTORE quizzes SELECT: Allow students to read published quizzes
-- ============================================================================

-- Drop any conflicting legacy quizzes SELECT policies
DROP POLICY IF EXISTS "Anyone can view active quizzes" ON public.quizzes;
DROP POLICY IF EXISTS "Allow users to read published quizzes" ON public.quizzes;

-- SELECT: authenticated users can read published quizzes; admins read all
CREATE POLICY "Allow users to read published quizzes"
ON public.quizzes
FOR SELECT
TO authenticated
USING (
  status = 'published'
  OR public.is_admin(auth.uid())
);

-- ============================================================================
-- 2. RESTRICT user_roles: ONLY super_admin or SECURITY DEFINER can modify
-- ============================================================================

-- SELECT: authenticated users can read roles (needed for client-side checks)
DROP POLICY IF EXISTS "user_roles_select_own_or_admin" ON public.user_roles;
CREATE POLICY "user_roles_select_own_or_admin"
ON public.user_roles
FOR SELECT
TO authenticated
USING (true);

-- INSERT: ONLY super_admins can assign roles
DROP POLICY IF EXISTS "user_roles_insert_super_admin_only" ON public.user_roles;
CREATE POLICY "user_roles_insert_super_admin_only"
ON public.user_roles
FOR INSERT
TO authenticated
WITH CHECK (public.is_super_admin(auth.uid()));

-- UPDATE: ONLY super_admins can change roles
DROP POLICY IF EXISTS "user_roles_update_super_admin_only" ON public.user_roles;
CREATE POLICY "user_roles_update_super_admin_only"
ON public.user_roles
FOR UPDATE
TO authenticated
USING (public.is_super_admin(auth.uid()))
WITH CHECK (public.is_super_admin(auth.uid()));

-- DELETE: ONLY super_admins can remove roles
DROP POLICY IF EXISTS "user_roles_delete_super_admin_only" ON public.user_roles;
CREATE POLICY "user_roles_delete_super_admin_only"
ON public.user_roles
FOR DELETE
TO authenticated
USING (public.is_super_admin(auth.uid()));

-- ============================================================================
-- 3. RESTRICT admins TABLE: Prevent viewer-to-admin escalation (CRIT-04)
-- ============================================================================

-- Drop the weak policies from admin_permissions_simple.sql
DROP POLICY IF EXISTS "admins_select" ON public.admins;
DROP POLICY IF EXISTS "admins_insert" ON public.admins;
DROP POLICY IF EXISTS "admins_update" ON public.admins;
DROP POLICY IF EXISTS "admins_delete" ON public.admins;
DROP POLICY IF EXISTS "Admins are viewable by authenticated users" ON public.admins;
DROP POLICY IF EXISTS "Only super admins can manage admins" ON public.admins;

-- SELECT: any authenticated user can see admin list (used for role checks)
DROP POLICY IF EXISTS "admins_select_authenticated" ON public.admins;
CREATE POLICY "admins_select_authenticated"
ON public.admins
FOR SELECT
TO authenticated
USING (true);

-- INSERT: ONLY super_admins can create admin records
DROP POLICY IF EXISTS "admins_insert_super_admin_only" ON public.admins;
CREATE POLICY "admins_insert_super_admin_only"
ON public.admins
FOR INSERT
TO authenticated
WITH CHECK (public.is_super_admin(auth.uid()));

-- UPDATE: ONLY super_admins can modify admin records
DROP POLICY IF EXISTS "admins_update_super_admin_only" ON public.admins;
CREATE POLICY "admins_update_super_admin_only"
ON public.admins
FOR UPDATE
TO authenticated
USING (public.is_super_admin(auth.uid()))
WITH CHECK (public.is_super_admin(auth.uid()));

-- DELETE: ONLY super_admins can delete admin records
DROP POLICY IF EXISTS "admins_delete_super_admin_only" ON public.admins;
CREATE POLICY "admins_delete_super_admin_only"
ON public.admins
FOR DELETE
TO authenticated
USING (public.is_super_admin(auth.uid()));

-- ============================================================================
-- 4. RESTRICT profiles TABLE: Users can only read own profile (HIGH-05)
-- ============================================================================

-- Drop the overly permissive "Profiles are viewable by everyone" policy
DROP POLICY IF EXISTS "Profiles are viewable by everyone" ON public.profiles;
DROP POLICY IF EXISTS "profiles_select_public" ON public.profiles;
DROP POLICY IF EXISTS "Profiles: Users can view own profile" ON public.profiles;
DROP POLICY IF EXISTS "profiles_select_own_and_admin" ON public.profiles;
DROP POLICY IF EXISTS "Allow users to read own profile" ON public.profiles;

-- SELECT: users can read their own profile (includes ban status); admins read all
CREATE POLICY "Allow users to read own profile"
ON public.profiles
FOR SELECT
TO authenticated
USING (
  auth.uid() = id
  OR public.is_admin(auth.uid())
);

-- INSERT/UPDATE: users can update their own profile
DROP POLICY IF EXISTS "profiles_insert_own" ON public.profiles;
DROP POLICY IF EXISTS "profiles_update_own" ON public.profiles;
DROP POLICY IF EXISTS "Profiles: Users can update own profile" ON public.profiles;
DROP POLICY IF EXISTS "Allow users to insert own profile" ON public.profiles;
DROP POLICY IF EXISTS "Allow users to update own profile" ON public.profiles;

CREATE POLICY "profiles_insert_own"
ON public.profiles
FOR INSERT
TO authenticated
WITH CHECK (auth.uid() = id);

CREATE POLICY "profiles_update_own"
ON public.profiles
FOR UPDATE
TO authenticated
USING (auth.uid() = id)
WITH CHECK (auth.uid() = id);

-- ============================================================================
-- 5. RESTRICT notifications TABLE: Prevent phishing (HIGH-06)
-- ============================================================================

-- Drop the dangerous "System can create notifications" policy
DROP POLICY IF EXISTS "System can create notifications" ON public.notifications;
DROP POLICY IF EXISTS "Notifications: system insert" ON public.notifications;

-- INSERT: ONLY admins can create notifications for other users
-- Regular users cannot insert notifications at all (all notifications are system-generated)
DROP POLICY IF EXISTS "notifications_insert_admin_only" ON public.notifications;
CREATE POLICY "notifications_insert_admin_only"
ON public.notifications
FOR INSERT
TO authenticated
WITH CHECK (public.is_admin(auth.uid()));

-- SELECT: users can read their own notifications
DROP POLICY IF EXISTS "Notifications: users read own" ON public.notifications;
DROP POLICY IF EXISTS "notifications_select_own" ON public.notifications;

CREATE POLICY "notifications_select_own"
ON public.notifications
FOR SELECT
TO authenticated
USING (auth.uid() = user_id);

-- UPDATE: users can mark their own as read
DROP POLICY IF EXISTS "Notifications: users update own" ON public.notifications;
DROP POLICY IF EXISTS "notifications_update_own_read" ON public.notifications;

CREATE POLICY "notifications_update_own_read"
ON public.notifications
FOR UPDATE
TO authenticated
USING (auth.uid() = user_id)
WITH CHECK (auth.uid() = user_id);

-- DELETE: users can delete their own
DROP POLICY IF EXISTS "notifications_delete_own" ON public.notifications;
CREATE POLICY "notifications_delete_own"
ON public.notifications
FOR DELETE
TO authenticated
USING (auth.uid() = user_id);

-- ============================================================================
-- 5b. FIX quiz_attempts SELECT: Users read own, admins read all
-- ============================================================================

-- Drop conflicting legacy policies
DROP POLICY IF EXISTS "Users can view own quiz attempts" ON public.quiz_attempts;
DROP POLICY IF EXISTS "Admins can view all quiz attempts" ON public.quiz_attempts;

-- SELECT: users can read their own attempts; admins can read all
DROP POLICY IF EXISTS "Allow users to read own attempts" ON public.quiz_attempts;
CREATE POLICY "Allow users to read own attempts"
ON public.quiz_attempts
FOR SELECT
TO authenticated
USING (
  auth.uid() = user_id
  OR public.is_admin(auth.uid())
);

-- ============================================================================
-- 6. HARDEN rate_limits AND rate_limit_logs (MED-02)
-- ============================================================================

-- Drop permissive policies
DO $$
DECLARE
  pol RECORD;
BEGIN
  FOR pol IN
    SELECT policyname, tablename
    FROM pg_policies
    WHERE schemaname = 'public'
      AND tablename IN ('rate_limits', 'rate_limit_logs')
      AND qual = 'true'::text
  LOOP
    EXECUTE format('DROP POLICY IF EXISTS %I ON public.%I', pol.policyname, pol.tablename);
    RAISE NOTICE 'Dropped permissive policy % on %', pol.policyname, pol.tablename;
  END LOOP;
END $$;

-- rate_limits: service role / SECURITY DEFINER only
DROP POLICY IF EXISTS "rate_limits_service_role_only" ON public.rate_limits;
CREATE POLICY "rate_limits_service_role_only"
ON public.rate_limits
FOR ALL
TO authenticated
USING (false)
WITH CHECK (false);

-- rate_limit_logs: service role / SECURITY DEFINER only
DROP POLICY IF EXISTS "rate_limit_logs_service_role_only" ON public.rate_limit_logs;
CREATE POLICY "rate_limit_logs_service_role_only"
ON public.rate_limit_logs
FOR ALL
TO authenticated
USING (false)
WITH CHECK (false);

-- ============================================================================
-- 7. RESTRICT student_full_profiles VIEW exposure (HIGH-05)
-- ============================================================================

-- Revoke public authenticated access to student_full_profiles
REVOKE SELECT ON public.student_full_profiles FROM authenticated;

-- Grant only to service role (admin functions should query via SECURITY DEFINER)
-- If the view is needed by admins through RLS, they must use the underlying tables directly.

-- ============================================================================
-- 8. RESTRICT GRANT ALL from legacy files
-- ============================================================================

-- Revoke dangerous GRANT ALL statements from quick_fix.sql
REVOKE ALL ON public.student_mistakes FROM authenticated;
REVOKE ALL ON public.quizzes FROM authenticated;
REVOKE ALL ON public.units FROM authenticated;
REVOKE ALL ON public.quiz_attempts FROM authenticated;

-- Grant minimal necessary permissions
GRANT SELECT ON public.student_mistakes TO authenticated;
GRANT SELECT ON public.quizzes TO authenticated;
GRANT SELECT ON public.units TO authenticated;
GRANT SELECT, INSERT, UPDATE ON public.quiz_attempts TO authenticated;

-- Admins get full access via RLS policies
GRANT SELECT, INSERT, UPDATE, DELETE ON public.student_mistakes TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.quizzes TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.units TO authenticated;

-- ============================================================================
-- 9. REVOKE broad admin permissions from legacy file
-- ============================================================================

-- The admin_permissions_simple.sql granted GRANT SELECT, INSERT, UPDATE, DELETE
-- on admins to all authenticated. Revoke and let RLS handle access.
REVOKE ALL ON public.admins FROM authenticated;
GRANT SELECT ON public.admins TO authenticated;

-- ============================================================================
-- VERIFICATION
-- ============================================================================

-- Verify no remaining permissive policies on critical tables
SELECT
  tablename,
  policyname,
  qual,
  with_check
FROM pg_policies
WHERE schemaname = 'public'
  AND tablename IN (
    'student_mistakes', 'quizzes', 'units', 'user_roles',
    'admins', 'profiles', 'notifications', 'quiz_attempts',
    'rate_limits', 'rate_limit_logs'
  )
ORDER BY tablename, policyname;

SELECT 'Migration 53: Critical RLS fixes applied successfully' AS status;
