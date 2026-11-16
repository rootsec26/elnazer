-- DRY-RUN 105b_revoke_dangerous_privileges — transaction + probes + ROLLBACK. Non-transactional stmts: none.
BEGIN;
SET LOCAL lock_timeout='3s'; SET LOCAL statement_timeout='60s';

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

SELECT set_config('request.jwt.claims', json_build_object('sub',(SELECT id::text FROM public.profiles LIMIT 1),'role','authenticated')::text, true);
SET LOCAL ROLE authenticated;
DO $probe$ DECLARE v_report TEXT:=''; v_cnt INT; BEGIN
  BEGIN DELETE FROM public.course_files; GET DIAGNOSTICS v_cnt=ROW_COUNT; v_report:=v_report||format('P1 del course_files=%s %s\n',v_cnt,CASE WHEN v_cnt=0 THEN 'PASS' ELSE 'FAIL' END); EXCEPTION WHEN OTHERS THEN v_report:=v_report||'P1 -> '||SQLERRM||E'\n'; END;
  BEGIN SELECT count(*) INTO v_cnt FROM public.course_access_codes; v_report:=v_report||format('P2 read codes n=%s\n',v_cnt); EXCEPTION WHEN OTHERS THEN v_report:=v_report||'P2 -> '||SQLERRM||E'\n'; END;
  BEGIN UPDATE public.profiles SET points=99999 WHERE id=auth.uid(); v_report:=v_report||'P3 own points NO-ERROR(check 104)\n'; EXCEPTION WHEN OTHERS THEN v_report:=v_report||'P3 -> '||SQLERRM||E'\n'; END;
  BEGIN UPDATE public.quiz_attempts SET score=100 WHERE user_id=auth.uid(); v_report:=v_report||'P4 quiz score NO-ERROR(check 103)\n'; EXCEPTION WHEN OTHERS THEN v_report:=v_report||'P4 -> '||SQLERRM||E'\n'; END;
  BEGIN INSERT INTO public.notifications(user_id,title,message) SELECT id,'x','y' FROM public.profiles WHERE id<>auth.uid() LIMIT 1; v_report:=v_report||'P5 notify-other NO-ERROR(check 105)\n'; EXCEPTION WHEN OTHERS THEN v_report:=v_report||'P5 -> '||SQLERRM||E'\n'; END;
  RAISE NOTICE '%', v_report;
END $probe$;
ROLLBACK;
