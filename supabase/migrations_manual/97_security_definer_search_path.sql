-- =====================================================================
-- Migration 97: SET search_path on SECURITY DEFINER functions missing it
--
-- ~40 public SECURITY DEFINER functions have proconfig IS NULL (no
-- SET clause) → search_path hijacking risk if an attacker can create
-- objects in a schema earlier in the path.
--
-- This DO block sets search_path = public, extensions, pg_temp on every
-- SECURITY DEFINER function in public that currently lacks ANY config —
-- generated from the live pg_proc catalog (same list as audit Q4).
-- pg_catalog is always searched implicitly; auth/storage references in
-- these functions are schema-qualified already.
--
-- NOTE: this is intentionally a catalog-driven fix — review the function
-- list it touches (printed via RAISE NOTICE) before/after applying.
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
        WHERE n.nspname = 'public'
          AND p.prosecdef = true
          AND p.proconfig IS NULL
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
--   -- expected: 0 rows
-- =====================================================================

-- =====================================================================
-- ROLLBACK (reset search_path to default for the same function set):
-- =====================================================================
-- DO $$
-- DECLARE r RECORD;
-- BEGIN
--     FOR r IN
--         SELECT n.nspname AS schema, p.proname AS fname,
--                pg_get_function_identity_arguments(p.oid) AS args
--         FROM pg_proc p JOIN pg_namespace n ON n.oid = p.pronamespace
--         WHERE n.nspname = 'public' AND p.prosecdef = true
--           AND p.proconfig::text LIKE '%search_path%public, extensions, pg_temp%'
--     LOOP
--         EXECUTE format('ALTER FUNCTION %I.%I(%s) RESET search_path',
--                        r.schema, r.fname, r.args);
--     END LOOP;
-- END $$;
