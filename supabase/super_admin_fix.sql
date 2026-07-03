-- ============================================================
-- SUPER ADMIN PERMISSIONS FIX
-- Run this in Supabase SQL Editor to fix admin permissions
-- ============================================================

-- First, drop existing policies if they exist (to avoid conflicts)
DO $$
BEGIN
    -- Drop existing policies on super_admin_settings
    DROP POLICY IF EXISTS "Only super admins can manage settings" ON public.super_admin_settings;
    DROP POLICY IF EXISTS "super_admin_settings_select" ON public.super_admin_settings;
 npm run devICY IF EXISTS "super_admin_settings_insert" ON public.super_admin_settings;
    DROP POLICY IF EXISTS "super_admin_settings_update" ON public.super_admin_settings;
    DROP POLICY IF EXISTS "super_admin_settings_delete" ON public.super_admin_settings;
    
    -- Drop existing policies on super_admin_audit_log
    DROP POLICY IF EXISTS "Only super admins can view audit log" ON public.super_admin_audit_log;
    DROP POLICY IF EXISTS "Only super admins can insert audit log" ON public.super_admin_audit_log;
    DROP POLICY IF EXISTS "super_admin_audit_select" ON public.super_admin_audit_log;
    DROP POLICY IF EXISTS "super_admin_audit_insert" ON public.super_admin_audit_log;
    
    -- Drop existing policies on platform_stats
    DROP POLICY IF EXISTS "Only super admins can manage platform stats" ON public.platform_stats;
    DROP POLICY IF EXISTS "platform_stats_select" ON public.platform_stats;
    DROP POLICY IF EXISTS "platform_stats_insert" ON public.platform_stats;
    DROP POLICY IF EXISTS "platform_stats_update" ON public.platform_stats;
    DROP POLICY IF EXISTS "platform_stats_delete" ON public.platform_stats;
    
    -- Drop existing policies on backup_configs
    DROP POLICY IF EXISTS "Only super admins can manage backup configs" ON public.backup_configs;
    DROP POLICY IF EXISTS "backup_configs_select" ON public.backup_configs;
    DROP POLICY IF EXISTS "backup_configs_insert" ON public.backup_configs;
    DROP POLICY IF EXISTS "backup_configs_update" ON public.backup_configs;
    DROP POLICY IF EXISTS "backup_configs_delete" ON public.backup_configs;
    
    -- Drop existing policies on system_maintenance
    DROP POLICY IF EXISTS "Everyone can view active maintenance" ON public.system_maintenance;
    DROP POLICY IF EXISTS "Only super admins can manage maintenance" ON public.system_maintenance;
    DROP POLICY IF EXISTS "system_maintenance_select" ON public.system_maintenance;
    DROP POLICY IF EXISTS "system_maintenance_insert" ON public.system_maintenance;
    DROP POLICY IF EXISTS "system_maintenance_update" ON public.system_maintenance;
    DROP POLICY IF EXISTS "system_maintenance_delete" ON public.system_maintenance;
END $$;

-- ============================================================
-- FUNCTIONS TO CHECK ADMIN PERMISSIONS
-- ============================================================

-- Function to check if user is super admin
CREATE OR REPLACE FUNCTION public.is_super_admin(user_uuid UUID)
RETURNS BOOLEAN 
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
    RETURN EXISTS (
        SELECT 1 FROM public.admins 
        WHERE user_id = user_uuid 
        AND role = 'super_admin'
    );
END;
$$;

-- Function to check if user is any admin (super_admin, admin, or doctor)
CREATE OR REPLACE FUNCTION public.is_admin(user_uuid UUID)
RETURNS BOOLEAN 
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
    RETURN EXISTS (
        SELECT 1 FROM public.admins 
        WHERE user_id = user_uuid 
        AND role IN ('super_admin', 'admin', 'doctor')
    );
END;
$$;

-- Function to get current user's admin role
CREATE OR REPLACE FUNCTION public.get_admin_role(user_uuid UUID)
RETURNS TEXT 
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
    v_role TEXT;
BEGIN
    SELECT role INTO v_role
    FROM public.admins 
    WHERE user_id = user_uuid;
    
    RETURN COALESCE(v_role, 'none');
END;
$$;

-- ============================================================
-- ENABLE RLS ON TABLES
-- ============================================================

-- Enable RLS (if not already enabled)
ALTER TABLE IF EXISTS public.super_admin_settings ENABLE ROW LEVEL SECURITY;
ALTER TABLE IF EXISTS public.super_admin_audit_log ENABLE ROW LEVEL SECURITY;
ALTER TABLE IF EXISTS public.platform_stats ENABLE ROW LEVEL SECURITY;
ALTER TABLE IF EXISTS public.backup_configs ENABLE ROW LEVEL SECURITY;
ALTER TABLE IF EXISTS public.system_maintenance ENABLE ROW LEVEL SECURITY;

-- Force RLS for table owners too
ALTER TABLE IF EXISTS public.super_admin_settings FORCE ROW LEVEL SECURITY;
ALTER TABLE IF EXISTS public.super_admin_audit_log FORCE ROW LEVEL SECURITY;
ALTER TABLE IF EXISTS public.platform_stats FORCE ROW LEVEL SECURITY;
ALTER TABLE IF EXISTS public.backup_configs FORCE ROW LEVEL SECURITY;
ALTER TABLE IF EXISTS public.system_maintenance FORCE ROW LEVEL SECURITY;

-- ============================================================
-- CREATE NEW RLS POLICIES
-- ============================================================

-- super_admin_settings: Only super admins can do anything
CREATE POLICY "super_admin_settings_select" ON public.super_admin_settings
    FOR SELECT 
    TO authenticated 
    USING (public.is_super_admin(auth.uid()));

CREATE POLICY "super_admin_settings_insert" ON public.super_admin_settings
    FOR INSERT 
    TO authenticated 
    WITH CHECK (public.is_super_admin(auth.uid()));

CREATE POLICY "super_admin_settings_update" ON public.super_admin_settings
    FOR UPDATE 
    TO authenticated 
    USING (public.is_super_admin(auth.uid()))
    WITH CHECK (public.is_super_admin(auth.uid()));

CREATE POLICY "super_admin_settings_delete" ON public.super_admin_settings
    FOR DELETE 
    TO authenticated 
    USING (public.is_super_admin(auth.uid()));

-- super_admin_audit_log: Only super admins
CREATE POLICY "super_admin_audit_select" ON public.super_admin_audit_log
    FOR SELECT 
    TO authenticated 
    USING (public.is_super_admin(auth.uid()));

CREATE POLICY "super_admin_audit_insert" ON public.super_admin_audit_log
    FOR INSERT 
    TO authenticated 
    WITH CHECK (public.is_super_admin(auth.uid()));

-- platform_stats: Only super admins
CREATE POLICY "platform_stats_select" ON public.platform_stats
    FOR SELECT 
    TO authenticated 
    USING (public.is_super_admin(auth.uid()));

CREATE POLICY "platform_stats_insert" ON public.platform_stats
    FOR INSERT 
    TO authenticated 
    WITH CHECK (public.is_super_admin(auth.uid()));

CREATE POLICY "platform_stats_update" ON public.platform_stats
    FOR UPDATE 
    TO authenticated 
    USING (public.is_super_admin(auth.uid()))
    WITH CHECK (public.is_super_admin(auth.uid()));

CREATE POLICY "platform_stats_delete" ON public.platform_stats
    FOR DELETE 
    TO authenticated 
    USING (public.is_super_admin(auth.uid()));

-- backup_configs: Only super admins
CREATE POLICY "backup_configs_select" ON public.backup_configs
    FOR SELECT 
    TO authenticated 
    USING (public.is_super_admin(auth.uid()));

CREATE POLICY "backup_configs_insert" ON public.backup_configs
    FOR INSERT 
    TO authenticated 
    WITH CHECK (public.is_super_admin(auth.uid()));

CREATE POLICY "backup_configs_update" ON public.backup_configs
    FOR UPDATE 
    TO authenticated 
    USING (public.is_super_admin(auth.uid()))
    WITH CHECK (public.is_super_admin(auth.uid()));

CREATE POLICY "backup_configs_delete" ON public.backup_configs
    FOR DELETE 
    TO authenticated 
    USING (public.is_super_admin(auth.uid()));

-- system_maintenance: Public can view active maintenance, only super admins can manage
CREATE POLICY "system_maintenance_select" ON public.system_maintenance
    FOR SELECT 
    TO authenticated 
    USING (is_active = true OR public.is_super_admin(auth.uid()));

CREATE POLICY "system_maintenance_insert" ON public.system_maintenance
    FOR INSERT 
    TO authenticated 
    WITH CHECK (public.is_super_admin(auth.uid()));

CREATE POLICY "system_maintenance_update" ON public.system_maintenance
    FOR UPDATE 
    TO authenticated 
    USING (public.is_super_admin(auth.uid()))
    WITH CHECK (public.is_super_admin(auth.uid()));

CREATE POLICY "system_maintenance_delete" ON public.system_maintenance
    FOR DELETE 
    TO authenticated 
    USING (public.is_super_admin(auth.uid()));

-- ============================================================
-- GRANT PERMISSIONS TO ROLES
-- ============================================================

-- Grant usage on schema
GRANT USAGE ON SCHEMA public TO authenticated;
GRANT USAGE ON SCHEMA public TO anon;

-- Grant permissions on tables to authenticated users (RLS will still apply)
GRANT SELECT, INSERT, UPDATE, DELETE ON public.super_admin_settings TO authenticated;
GRANT SELECT, INSERT ON public.super_admin_audit_log TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.platform_stats TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.backup_configs TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.system_maintenance TO authenticated;

-- Grant sequence permissions
GRANT USAGE ON ALL SEQUENCES IN SCHEMA public TO authenticated;

-- ============================================================
-- FIX EXISTING ADMIN TABLE POLICIES (if needed)
-- ============================================================

-- Ensure admins table has proper RLS
ALTER TABLE IF EXISTS public.admins ENABLE ROW LEVEL SECURITY;
ALTER TABLE IF EXISTS public.admins FORCE ROW LEVEL SECURITY;

-- Drop and recreate admins table policies
DROP POLICY IF EXISTS "Admins are viewable by authenticated users" ON public.admins;
DROP POLICY IF EXISTS "Only super admins can manage admins" ON public.admins;
DROP POLICY IF EXISTS "admins_select" ON public.admins;
DROP POLICY IF EXISTS "admins_insert" ON public.admins;
DROP POLICY IF EXISTS "admins_update" ON public.admins;
DROP POLICY IF EXISTS "admins_delete" ON public.admins;

-- Admins table policies: Only super admins can manage other admins
CREATE POLICY "admins_select" ON public.admins
    FOR SELECT 
    TO authenticated 
    USING (public.is_super_admin(auth.uid()) OR auth.uid() = user_id);

CREATE POLICY "admins_insert" ON public.admins
    FOR INSERT 
    TO authenticated 
    WITH CHECK (public.is_super_admin(auth.uid()));

CREATE POLICY "admins_update" ON public.admins
    FOR UPDATE 
    TO authenticated 
    USING (public.is_super_admin(auth.uid()))
    WITH CHECK (public.is_super_admin(auth.uid()));

CREATE POLICY "admins_delete" ON public.admins
    FOR DELETE 
    TO authenticated 
    USING (public.is_super_admin(auth.uid()));

-- Grant permissions on admins table
GRANT SELECT, INSERT, UPDATE, DELETE ON public.admins TO authenticated;

-- ============================================================
-- TEST QUERIES (Run these to verify permissions)
-- ============================================================

/*
-- Test 1: Check if is_super_admin function works
SELECT public.is_super_admin('YOUR_USER_UUID_HERE');

-- Test 2: Check if is_admin function works  
SELECT public.is_admin('YOUR_USER_UUID_HERE');

-- Test 3: Check your admin role
SELECT public.get_admin_role(auth.uid());

-- Test 4: Try to select from super_admin_settings (should work if you're super admin)
SELECT * FROM public.super_admin_settings LIMIT 1;

-- Test 5: Check all admins
SELECT * FROM public.admins;

-- Test 6: Check if RLS is enabled
SELECT relname, relrowsecurity, relforcerowsecurity 
FROM pg_class 
WHERE relname IN ('super_admin_settings', 'super_admin_audit_log', 'admins');
*/

-- ============================================================
-- VERIFICATION QUERY - Shows all policies
-- ============================================================

-- This will show all RLS policies on the super admin tables
SELECT 
    schemaname,
    tablename,
    policyname,
    permissive,
    roles,
    cmd,
    qual,
    with_check
FROM pg_policies 
WHERE tablename IN ('super_admin_settings', 'super_admin_audit_log', 'platform_stats', 'backup_configs', 'system_maintenance', 'admins')
ORDER BY tablename, policyname;
