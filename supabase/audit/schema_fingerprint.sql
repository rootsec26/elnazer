-- =====================================================================
-- schema_fingerprint.sql — SELECT-only
-- Produces counts + stable hashes of schema objects so you can diff the
-- LIVE project vs STAGING before running attack tests.
-- Run on BOTH projects; compare outputs.
-- =====================================================================

SELECT 'policies' AS kind, count(*) AS n,
       md5(string_agg(tablename||'|'||policyname||'|'||cmd||'|'||coalesce(qual,'')||'|'||coalesce(with_check,''), E'\n' ORDER BY tablename, policyname)) AS fingerprint
FROM pg_policies WHERE schemaname='public'
UNION ALL
SELECT 'functions', count(*),
       md5(string_agg(proname||'|'||pg_get_function_identity_arguments(p.oid), E'\n' ORDER BY proname))
FROM pg_proc p JOIN pg_namespace n ON n.oid=p.pronamespace WHERE n.nspname='public'
UNION ALL
SELECT 'triggers', count(*),
       md5(string_agg(tgrelid::regclass::text||'|'||tgname, E'\n' ORDER BY tgrelid::regclass::text, tgname))
FROM pg_trigger WHERE NOT tgisinternal
UNION ALL
SELECT 'views', count(*),
       md5(string_agg(table_name, E'\n' ORDER BY table_name))
FROM information_schema.views WHERE table_schema='public'
UNION ALL
SELECT 'rls_tables', count(*),
       md5(string_agg(relname, E'\n' ORDER BY relname))
FROM pg_class c JOIN pg_namespace n ON n.oid=c.relnamespace
WHERE n.nspname='public' AND c.relkind='r' AND c.relrowsecurity
ORDER BY kind;
