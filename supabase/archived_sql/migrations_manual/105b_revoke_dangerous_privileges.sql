-- =====================================================================
-- Migration 105b-1: Revoke non-DML privileges from anon/authenticated
-- (split from 105b; the ALTER DEFAULT PRIVILEGES part is deferred to
-- 105b-2 — see docs/security/migration_execution_order.md)
--
-- information_schema.table_privileges showed anon and authenticated
-- hold TRUNCATE / REFERENCES / TRIGGER on 1-2 public tables.
-- RLS does NOT cover these — TRUNCATE bypasses RLS entirely.
-- This revokes ONLY TRUNCATE, REFERENCES, TRIGGER on every BASE TABLE
-- in public. SELECT/INSERT/UPDATE/DELETE grants are untouched.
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

-- =====================================================================
-- NOTE for future migrations: after this, NEW tables get default ACLs
-- granting arwdDxtm to anon/authenticated/service_role (pg_default_acl).
-- Any NEW table created later MUST get explicit
--   GRANT SELECT,INSERT,UPDATE,DELETE ON <t> TO authenticated, service_role;
-- as needed — and should also run the same TRUNCATE/REFERENCES/TRIGGER
-- revoke. Deferred default-ACL fix: migration 105b-2 (not yet written).
-- =====================================================================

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
