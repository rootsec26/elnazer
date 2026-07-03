-- Phase 2: Verify and Fix Table Schemas

-- ============================================================================
-- 1. CHECK UNITS TABLE STRUCTURE
-- ============================================================================

SELECT column_name, data_type, is_nullable, column_default
FROM information_schema.columns
WHERE table_name = 'units'
AND table_schema = 'public'
ORDER BY ordinal_position;

-- ============================================================================
-- 2. CHECK USER_ROLES TABLE STRUCTURE
-- ============================================================================

SELECT column_name, data_type, is_nullable, column_default
FROM information_schema.columns
WHERE table_name = 'user_roles'
AND table_schema = 'public'
ORDER BY ordinal_position;

-- ============================================================================
-- 3. ADD MISSING COLUMNS TO UNITS TABLE
-- ============================================================================

-- Add secondary_level if not exists
ALTER TABLE units 
ADD COLUMN IF NOT EXISTS secondary_level TEXT;

-- Add unit_number if not exists
ALTER TABLE units 
ADD COLUMN IF NOT EXISTS unit_number INTEGER;

-- Add description if not exists
ALTER TABLE units 
ADD COLUMN IF NOT EXISTS description TEXT;

-- ============================================================================
-- 4. ADD MISSING COLUMNS TO USER_ROLES TABLE
-- ============================================================================

-- Add user_id if not exists
ALTER TABLE user_roles
ADD COLUMN IF NOT EXISTS user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE;

-- Add role if not exists
ALTER TABLE user_roles
ADD COLUMN IF NOT EXISTS role TEXT NOT NULL DEFAULT 'user';

-- Add created_at if not exists
ALTER TABLE user_roles
ADD COLUMN IF NOT EXISTS created_at TIMESTAMPTZ DEFAULT NOW();

-- ============================================================================
-- 5. ADD UNIQUE CONSTRAINTS (SAFE VERSION)
-- ============================================================================

-- Add unique constraint for user_roles (only if not exists)
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint 
    WHERE conname = 'user_roles_user_id_unique' 
    AND conrelid = 'user_roles'::regclass
  ) THEN
    ALTER TABLE user_roles
    ADD CONSTRAINT user_roles_user_id_unique UNIQUE (user_id);
  END IF;
END $$;

-- Add unique constraint for units on id only (safer approach)
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint 
    WHERE conname = 'units_id_unique' 
    AND conrelid = 'units'::regclass
  ) THEN
    ALTER TABLE units
    ADD CONSTRAINT units_id_unique UNIQUE (id);
  END IF;
END $$;

-- ============================================================================
-- 6. CREATE INDEXES FOR PERFORMANCE
-- ============================================================================

CREATE INDEX IF NOT EXISTS idx_units_secondary_level ON units(secondary_level);
CREATE INDEX IF NOT EXISTS idx_units_unit_number ON units(unit_number);
CREATE INDEX IF NOT EXISTS idx_user_roles_user_id ON user_roles(user_id);
CREATE INDEX IF NOT EXISTS idx_user_roles_role ON user_roles(role);

-- ============================================================================
-- 7. VERIFICATION
-- ============================================================================

SELECT 'Schema verification and fixes completed!' as status;

-- Show final structure
SELECT 
  t.table_name,
  c.column_name,
  c.data_type,
  c.is_nullable
FROM information_schema.tables t
JOIN information_schema.columns c ON t.table_name = c.table_name
WHERE t.table_name IN ('units', 'user_roles')
AND t.table_schema = 'public'
ORDER BY t.table_name, c.ordinal_position;