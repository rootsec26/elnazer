-- Phase 1: Fix RLS Policies for user_roles and units tables

-- ============================================================================
-- 1. FIX USER_ROLES TABLE
-- ============================================================================

-- Drop existing policies if they exist
DROP POLICY IF EXISTS "Enable read access for authenticated users" ON user_roles;
DROP POLICY IF EXISTS "Enable insert access for user_roles" ON user_roles;
DROP POLICY IF EXISTS "Enable update access for user_roles" ON user_roles;
DROP POLICY IF EXISTS "Enable delete access for user_roles" ON user_roles;

-- Create new policies for user_roles
CREATE POLICY "Enable read access for authenticated users"
ON user_roles
FOR SELECT
TO authenticated
USING (true);

CREATE POLICY "Enable insert access for user_roles"
ON user_roles
FOR INSERT
TO authenticated
WITH CHECK (true);

CREATE POLICY "Enable update access for user_roles"
ON user_roles
FOR UPDATE
TO authenticated
USING (true)
WITH CHECK (true);

CREATE POLICY "Enable delete access for user_roles"
ON user_roles
FOR DELETE
TO authenticated
USING (true);

-- ============================================================================
-- 2. FIX UNITS TABLE
-- ============================================================================

-- Drop existing policies if they exist
DROP POLICY IF EXISTS "Enable read access for units" ON units;
DROP POLICY IF EXISTS "Enable insert access for units" ON units;
DROP POLICY IF EXISTS "Enable update access for units" ON units;
DROP POLICY IF EXISTS "Enable delete access for units" ON units;

-- Create new policies for units
CREATE POLICY "Enable read access for units"
ON units
FOR SELECT
TO authenticated
USING (true);

CREATE POLICY "Enable insert access for units"
ON units
FOR INSERT
TO authenticated
WITH CHECK (true);

CREATE POLICY "Enable update access for units"
ON units
FOR UPDATE
TO authenticated
USING (true)
WITH CHECK (true);

CREATE POLICY "Enable delete access for units"
ON units
FOR DELETE
TO authenticated
USING (true);

-- ============================================================================
-- 3. VERIFICATION
-- ============================================================================

SELECT 'RLS Policies fixed successfully!' as status;

-- List all policies
SELECT 
  schemaname,
  tablename,
  policyname,
  permissive,
  roles,
  cmd
FROM pg_policies 
WHERE tablename IN ('user_roles', 'units')
ORDER BY tablename, policyname;