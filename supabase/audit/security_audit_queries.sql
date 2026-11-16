-- =====================================================================
-- Security Audit Queries — READ ONLY (SELECT statements only)
-- Safe to run in Supabase SQL Editor. No DDL, no DML, no modifications.
-- Run each numbered block separately and share the results.
-- =====================================================================

-- ---------------------------------------------------------------------
-- Q1: public tables WITHOUT Row Level Security enabled
-- (rownsecurity = false means RLS is OFF — very dangerous if exposed)
-- ---------------------------------------------------------------------
SELECT n.nspname AS schema, c.relname AS table_name, c.relrowsecurity AS rls_enabled
FROM pg_class c
JOIN pg_namespace n ON n.oid = c.relnamespace
WHERE n.nspname = 'public'
  AND c.relkind IN ('r','p')           -- ordinary tables + partitioned tables
  AND c.relrowsecurity = false
ORDER BY c.relname;

-- ---------------------------------------------------------------------
-- Q2: tables with RLS ENABLED but ZERO policies (locked or wide open
--     depending on grants — check together with Q3)
-- ---------------------------------------------------------------------
SELECT n.nspname AS schema, c.relname AS table_name
FROM pg_class c
JOIN pg_namespace n ON n.oid = c.relnamespace
WHERE n.nspname = 'public'
  AND c.relkind IN ('r','p')
  AND c.relrowsecurity = true
  AND NOT EXISTS (
      SELECT 1 FROM pg_policies p
      WHERE p.schemaname = n.nspname AND p.tablename = c.relname
  )
ORDER BY c.relname;

-- ---------------------------------------------------------------------
-- Q3: table-level privileges for anon / authenticated.
--     Look for TRUNCATE, REFERENCES, TRIGGER (DDL-ish, never needed by
--     app roles), plus DELETE/UPDATE on sensitive tables.
-- ---------------------------------------------------------------------
SELECT grantee, table_name, privilege_type
FROM information_schema.role_table_grants
WHERE table_schema = 'public'
  AND grantee IN ('anon', 'authenticated')
  AND privilege_type IN ('TRUNCATE','REFERENCES','TRIGGER')
ORDER BY grantee, table_name, privilege_type;

-- Same but for DELETE/UPDATE on the sensitive tables only
SELECT grantee, table_name, privilege_type
FROM information_schema.role_table_grants
WHERE table_schema = 'public'
  AND grantee IN ('anon', 'authenticated')
  AND privilege_type IN ('DELETE','UPDATE','INSERT')
  AND table_name IN (
    'profiles','student_profiles','student_details','admins','user_roles',
    'enrollments','payment_requests','quiz_attempts','quiz_attempt_details',
    'courses','course_videos','course_files','summaries','access_codes',
    'course_access_codes','lecture_codes','student_bans','appeals',
    'audit_log','audit_logs','admin_audit_trail','notifications',
    'parent_report_links','secret_room_codes','secret_room_content',
    'secret_documents','secret_videos','secret_quizzes','bookings',
    'password_history','password_reset_tokens','user_devices',
    'device_fingerprints','user_sessions','admin_sessions','issued_certificates'
  )
ORDER BY grantee, table_name, privilege_type;

-- ---------------------------------------------------------------------
-- Q4: SECURITY DEFINER functions WITHOUT SET search_path
--     (search_path hijacking risk)
-- ---------------------------------------------------------------------
SELECT n.nspname AS schema, p.proname AS function_name,
       pg_get_function_identity_arguments(p.oid) AS args,
       p.prosecdef AS security_definer
FROM pg_proc p
JOIN pg_namespace n ON n.oid = p.pronamespace
WHERE n.nspname = 'public'
  AND p.prosecdef = true
  AND p.proconfig IS NULL   -- no SET clauses at all
ORDER BY p.proname;

-- Also list SECURITY DEFINER functions that DO have search_path set,
-- for completeness (spot-check they set it to a safe value)
SELECT n.nspname AS schema, p.proname AS function_name, p.proconfig
FROM pg_proc p
JOIN pg_namespace n ON n.oid = p.pronamespace
WHERE n.nspname = 'public'
  AND p.prosecdef = true
  AND p.proconfig IS NOT NULL
ORDER BY p.proname
LIMIT 200;

-- ---------------------------------------------------------------------
-- Q5: policies that are effectively "allow everything" for app roles
--     (USING(true) or WITH CHECK(true)) on sensitive tables
-- ---------------------------------------------------------------------
SELECT schemaname, tablename, policyname, roles, cmd, qual, with_check
FROM pg_policies
WHERE schemaname = 'public'
  AND tablename IN (
    'profiles','student_profiles','student_details','admins','user_roles',
    'enrollments','payment_requests','quiz_attempts','courses',
    'course_videos','course_files','access_codes','course_access_codes',
    'lecture_codes','student_bans','appeals','audit_log','audit_logs',
    'admin_audit_trail','notifications','parent_report_links',
    'secret_room_codes','secret_room_content','secret_documents',
    'secret_videos','secret_quizzes','bookings','password_history',
    'password_reset_tokens','user_devices','device_fingerprints',
    'user_sessions','admin_sessions','issued_certificates','vocabulary'
  )
  AND (
       qual = 'true'
    OR with_check = 'true'
    OR qual ILIKE '%auth.uid() IS NOT NULL%'
    AND tablename IN ('admins','user_roles','profiles','enrollments','payment_requests')
  )
ORDER BY tablename, policyname;

-- Full dump of policies on the most sensitive tables (review manually)
SELECT schemaname, tablename, policyname, roles, cmd, qual, with_check
FROM pg_policies
WHERE schemaname = 'public'
  AND tablename IN ('admins','user_roles','profiles','enrollments',
                    'payment_requests','student_bans','parent_report_links',
                    'password_reset_tokens','admin_sessions','issued_certificates')
ORDER BY tablename, policyname;

-- ---------------------------------------------------------------------
-- Q6: EXECUTE privileges — can anon / PUBLIC execute sensitive RPCs?
-- ---------------------------------------------------------------------
SELECT routine_schema, routine_name,
       grantee, privilege_type
FROM information_schema.role_routine_grants
WHERE routine_schema = 'public'
  AND grantee IN ('anon','PUBLIC','authenticated')
  AND routine_name ~* '(^admin_|^redeem_|submit_|_admin$|delete_|ban|issue_|get_admin|verify_|check_rate_limit|increment_rate_limit|is_admin|is_user_banned|create_notification|send_bulk|notify_all)'
ORDER BY routine_name, grantee;

-- Functions executable by PUBLIC/anon that are SECURITY DEFINER
-- (most dangerous combination)
SELECT n.nspname AS schema, p.proname AS function,
       pg_get_function_identity_arguments(p.oid) AS args
FROM pg_proc p
JOIN pg_namespace n ON n.oid = p.pronamespace
WHERE n.nspname = 'public'
  AND p.prosecdef = true
  AND (p.proacl IS NULL OR p.proacl::text LIKE '%=X/%' OR EXISTS (
        SELECT 1 FROM aclexplode(p.proacl) a
        WHERE a.grantee = 0))  -- PUBLIC
ORDER BY p.proname
LIMIT 300;

-- ---------------------------------------------------------------------
-- Q7: storage buckets + their policies
-- ---------------------------------------------------------------------
SELECT id, name, public, file_size_limit, allowed_mime_types
FROM storage.buckets;

SELECT policyname, roles, cmd, qual, with_check
FROM pg_policies
WHERE schemaname = 'storage'
ORDER BY tablename, policyname;

-- ---------------------------------------------------------------------
-- Q8: realtime publication — which tables are exposed via supabase_realtime
-- ---------------------------------------------------------------------
SELECT * FROM pg_publication_tables
WHERE pubname = 'supabase_realtime';

-- ---------------------------------------------------------------------
-- Q9: views in public that might bypass RLS (security_invoker check)
-- ---------------------------------------------------------------------
SELECT table_name,
       COALESCE((SELECT option_value FROM pg_options_to_table(c.reloptions) LIMIT 1), 'default') AS opts
FROM information_schema.views v
JOIN pg_class c ON c.relname = v.table_name
JOIN pg_namespace n ON n.oid = c.relnamespace AND n.nspname = v.table_schema
WHERE v.table_schema = 'public'
ORDER BY table_name
LIMIT 200;

-- security_invoker views specifically (Postgres 15+)
SELECT c.relname AS view_name, c.reloptions
FROM pg_class c
JOIN pg_namespace n ON n.oid = c.relnamespace
WHERE n.nspname = 'public'
  AND c.relkind = 'v'
ORDER BY c.relname;

-- ---------------------------------------------------------------------
-- Q10: oversized / unexpected grants — full picture for anon
-- ---------------------------------------------------------------------
SELECT table_name, string_agg(privilege_type, ', ' ORDER BY privilege_type) AS anon_privs
FROM information_schema.role_table_grants
WHERE table_schema = 'public' AND grantee = 'anon'
GROUP BY table_name
ORDER BY table_name;
