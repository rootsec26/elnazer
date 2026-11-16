-- =====================================================================
-- Migration 97b: SET search_path on SECURITY DEFINER functions missing it
--
-- ~40-66 public SECURITY DEFINER functions have proconfig IS NULL (no
-- SET clause) → search_path hijacking risk.
--
-- Guards (NOT a blind sweep):
--   * only functions owned by 'postgres' (excludes supabase_* owners)
--   * excludes extension members (pg_depend deptype = 'e')
--   * excludes functions whose body references vault / net / cron /
--     storage / pgsodium / graphql schemas (none found on live catalog,
--     but the guard stays for safety)
--   * dry-run list: see 97a_search_path_dry_run.sql — review before apply
--
-- search_path = public, extensions, pg_temp
--   pg_catalog is always searched implicitly; auth.*/storage.* references
--   inside these functions are already schema-qualified.
-- =====================================================================

DO $$
DECLARE
    r RECORD;
    v_count INT := 0;
BEGIN
    FOR r IN
        SELECT n.nspname AS schema, p.proname AS fname,
               pg_get_function_identity_arguments(p.oid) AS args
        FROM pg_proc p
        JOIN pg_namespace n ON n.oid = p.pronamespace
        JOIN pg_roles ro ON ro.oid = p.proowner
        WHERE n.nspname = 'public'
          AND p.prosecdef = true
          AND p.proconfig IS NULL
          AND ro.rolname = 'postgres'
          AND NOT EXISTS (
              SELECT 1 FROM pg_depend d
              WHERE d.classid = 'pg_proc'::regclass
                AND d.objid = p.oid
                AND d.deptype = 'e'
          )
          AND pg_get_functiondef(p.oid) !~* '\m(vault|net|cron|storage|pgsodium|supabase_functions|graphql)\M'
        ORDER BY p.proname
    LOOP
        EXECUTE format(
            'ALTER FUNCTION %I.%I(%s) SET search_path = public, extensions, pg_temp',
            r.schema, r.fname, r.args
        );
        v_count := v_count + 1;
        RAISE NOTICE 'patched search_path: %.%(%)', r.fname, r.args;
    END LOOP;
    RAISE NOTICE 'Total functions patched: %', v_count;
END $$;

-- =====================================================================
-- Manual verification (after applying):
--   SELECT p.proname FROM pg_proc p JOIN pg_namespace n ON n.oid=p.pronamespace
--   WHERE n.nspname='public' AND p.prosecdef AND p.proconfig IS NULL;
--   -- expected: 0 rows (or only excluded extension/foreign-schema ones)
-- =====================================================================

-- =====================================================================
-- ROLLBACK (reset search_path for the same function set):
-- =====================================================================
-- DO $$
-- DECLARE r RECORD;
-- BEGIN
--     FOR r IN
--         SELECT n.nspname AS schema, p.proname AS fname,
--                pg_get_function_identity_arguments(p.oid) AS args
--         FROM pg_proc p JOIN pg_namespace n ON n.oid = p.pronamespace
--         WHERE n.nspname = 'public' AND p.prosecdef = true
--           AND p.proconfig::text LIKE '%search_path=public, extensions, pg_temp%'
--     LOOP
--         EXECUTE format('ALTER FUNCTION %I.%I(%s) RESET search_path',
--                        r.schema, r.fname, r.args);
--     END LOOP;
-- END $$;
