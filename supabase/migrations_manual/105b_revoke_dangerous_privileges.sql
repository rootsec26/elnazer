-- =====================================================================
-- Migration 105b: Revoke non-DML privileges from anon/authenticated
--
-- information_schema.table_privileges showed anon and authenticated
-- hold TRUNCATE / REFERENCES / TRIGGER on 1-2 public tables (default
-- privileges grant arwdDxtm). RLS does NOT cover TRUNCATE/REFERENCES/
-- TRIGGER — TRUNCATE bypasses RLS entirely on Postgres < 17 semantics
-- and is catastrophic; REFERENCES allows FK creation abuse.
--
-- This revokes ONLY TRUNCATE, REFERENCES, TRIGGER on every table in
-- public. SELECT/INSERT/UPDATE/DELETE grants are untouched (RLS
-- governs them).
-- =====================================================================

DO $$
DECLARE
    r RECORD;
BEGIN
    FOR r IN
        SELECT table_name
        FROM information_schema.tables
        WHERE table_schema = 'public'
          AND table_type = 'BASE TABLE'
    LOOP
        EXECUTE format(
            'REVOKE TRUNCATE, REFERENCES, TRIGGER ON public.%I FROM anon, authenticated',
            r.table_name
        );
    END LOOP;
END $$;

-- Default privileges: stop future tables auto-granting Dxt to API roles.
-- (Supabase default ACLs live under supabase_admin/postgres — altering
-- them affects only NEW objects; existing grants unchanged.)
ALTER DEFAULT PRIVILEGES FOR ROLE postgres IN SCHEMA public
    REVOKE TRUNCATE, REFERENCES, TRIGGER ON TABLES FROM anon, authenticated;

-- =====================================================================
-- Manual verification:
--   SELECT privilege_type FROM information_schema.table_privileges
--   WHERE table_schema='public' AND grantee IN ('anon','authenticated')
--     AND privilege_type IN ('TRUNCATE','REFERENCES','TRIGGER');
--   → expect 0 rows
-- =====================================================================

-- =====================================================================
-- ROLLBACK
-- =====================================================================
-- DO $$
-- DECLARE r RECORD;
-- BEGIN
--   FOR r IN SELECT table_name FROM information_schema.tables
--            WHERE table_schema='public' AND table_type='BASE TABLE'
--   LOOP
--     EXECUTE format('GRANT TRUNCATE, REFERENCES, TRIGGER ON public.%I TO anon, authenticated', r.table_name);
--   END LOOP;
-- END $$;
-- ALTER DEFAULT PRIVILEGES FOR ROLE postgres IN SCHEMA public
--   GRANT TRUNCATE, REFERENCES, TRIGGER ON TABLES TO anon, authenticated;
