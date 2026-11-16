-- =====================================================================
-- Migration 97a: DRY-RUN — list SECURITY DEFINER functions that
-- migration 97 will patch. SELECT only, safe to run anytime.
--
-- Criteria (verified against live catalog 2026-11):
--   * nspname = 'public'
--   * prosecdef = true
--   * proconfig IS NULL            (no SET clause at all)
--   * owner = 'postgres'           (excludes supabase_* role owners)
--   * NOT an extension member      (pg_depend deptype='e')
--   * def does NOT reference vault/net/cron/storage/pgsodium/graphql
--     (verified: zero matches on the live catalog)
--
-- Run this BEFORE 97 to review the exact function list.
-- =====================================================================

SELECT
    p.proname,
    pg_get_function_identity_arguments(p.oid) AS args,
    r.rolname AS owner
FROM pg_proc p
JOIN pg_namespace n ON n.oid = p.pronamespace
JOIN pg_roles r ON r.oid = p.proowner
WHERE n.nspname = 'public'
  AND p.prosecdef = true
  AND p.proconfig IS NULL
  AND r.rolname = 'postgres'
  AND NOT EXISTS (
      SELECT 1 FROM pg_depend d
      WHERE d.classid = 'pg_proc'::regclass
        AND d.objid = p.oid
        AND d.deptype = 'e'
  )
  AND pg_get_functiondef(p.oid) !~* '\m(vault|net|cron|storage|pgsodium|supabase_functions|graphql)\M'
ORDER BY p.proname;

-- Expected on the live DB: ~66 rows (all owner=postgres, none extension,
-- none referencing foreign schemas — verified via the same predicates).
