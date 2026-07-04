-- ============================================================================
-- CRITICAL FIX: Create user_roles table (never created via migrations)
-- This table is queried by AuthContext.tsx but was missing from the schema.
-- Run this FIRST in Supabase SQL Editor before all other migrations.
-- ============================================================================

-- 1. Create the table
CREATE TABLE IF NOT EXISTS public.user_roles (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE NOT NULL,
  role TEXT NOT NULL DEFAULT 'user',
  created_at TIMESTAMPTZ DEFAULT NOW(),
  UNIQUE(user_id)
);

-- 2. Enable Row Level Security
ALTER TABLE public.user_roles ENABLE ROW LEVEL SECURITY;

-- 3. Drop existing policies (idempotent)
DROP POLICY IF EXISTS "Enable read access for authenticated users" ON public.user_roles;
DROP POLICY IF EXISTS "Enable insert access for user_roles" ON public.user_roles;
DROP POLICY IF EXISTS "Enable update access for user_roles" ON public.user_roles;
DROP POLICY IF EXISTS "Enable delete access for user_roles" ON public.user_roles;

-- 4. Create RLS policies
-- Any authenticated user can read user_roles (needed for admin checks)
CREATE POLICY "Enable read access for authenticated users"
  ON public.user_roles
  FOR SELECT
  TO authenticated
  USING (true);

-- Only authenticated users can insert (for admin assignment)
CREATE POLICY "Enable insert access for user_roles"
  ON public.user_roles
  FOR INSERT
  TO authenticated
  WITH CHECK (true);

-- Only authenticated users can update (for role changes)
CREATE POLICY "Enable update access for user_roles"
  ON public.user_roles
  FOR UPDATE
  TO authenticated
  USING (true)
  WITH CHECK (true);

-- Only authenticated users can delete (for role removal)
CREATE POLICY "Enable delete access for user_roles"
  ON public.user_roles
  FOR DELETE
  TO authenticated
  USING (true);

-- 5. Create indexes for performance
CREATE INDEX IF NOT EXISTS idx_user_roles_user_id ON public.user_roles(user_id);
CREATE INDEX IF NOT EXISTS idx_user_roles_role ON public.user_roles(role);

-- 6. Verification
SELECT 'user_roles table created successfully!' AS status;

SELECT column_name, data_type, is_nullable, column_default
FROM information_schema.columns
WHERE table_name = 'user_roles'
AND table_schema = 'public'
ORDER BY ordinal_position;

SELECT policyname, roles, cmd
FROM pg_policies
WHERE tablename = 'user_roles'
ORDER BY policyname;
