-- =====================================================================
-- Post-migration verification — SELECT only.
-- Run after applying migrations 92-100. Every check should return the
-- "expected" value noted inline.
-- =====================================================================

-- V1. enrollments guard trigger exists and is INVOKER
SELECT tgname, tgtype, p.proname,
       (SELECT prosecdef FROM pg_proc fp WHERE fp.proname = 'enrollments_guard') AS is_definer
FROM pg_trigger t
JOIN pg_proc p ON p.oid = t.tgfoid
JOIN pg_class c ON c.oid = t.tgrelid
JOIN pg_namespace n ON n.oid = c.relnamespace
WHERE n.nspname='public' AND c.relname='enrollments' AND tgname='enrollments_guard_trg';
-- expected: 1 row, is_definer = false

-- V2. profiles anon lockdown (after 95b)
SELECT polname, polroles FROM pg_policy pol
JOIN pg_class c ON c.oid = pol.polrelid
JOIN pg_namespace n ON n.oid = c.relnamespace
WHERE n.nspname='public' AND c.relname='profiles' AND polcmd='r';
-- expected: own/admin/instructor policies + profiles_select_authenticated;
--           NO qual=true policy open to public/anon
SELECT has_table_privilege('anon','public.profiles','SELECT') AS anon_can_select;
-- expected: false (after 95b)

-- V3. admins SELECT policy
SELECT polname, pg_get_expr(polqual, polrelid) AS qual
FROM pg_policy pol JOIN pg_class c ON c.oid=pol.polrelid
JOIN pg_namespace n ON n.oid=c.relnamespace
WHERE n.nspname='public' AND c.relname='admins' AND polcmd='r';
-- expected: qual references user_id = auth.uid() OR is_admin(...)

-- V4. search_path coverage — expect 0 rows (after 97b)
SELECT p.proname FROM pg_proc p JOIN pg_namespace n ON n.oid=p.pronamespace
WHERE n.nspname='public' AND p.prosecdef AND p.proconfig IS NULL;

-- V5. anon EXECUTE still present on student-facing RPCs (must stay true)
SELECT p.proname,
  has_function_privilege('anon', p.oid, 'EXECUTE') AS anon_exec
FROM pg_proc p JOIN pg_namespace n ON n.oid=p.pronamespace
WHERE n.nspname='public' AND p.proname IN (
  'has_course_access','check_content_access','submit_quiz_attempt',
  'redeem_course_access_code','get_public_student_count',
  'validate_secret_room_access','get_monthly_leaderboard'
);
-- expected: anon_exec true for the student-facing ones

-- V6. broken-table policies exist (after 99)
SELECT tablename, count(*) AS policies
FROM pg_policies
WHERE schemaname='public'
  AND tablename IN ('student_mistakes','course_enrollment_progress','review_details')
GROUP BY tablename;
-- expected: 3 / 2 / 3 rows respectively

-- V7. user_roles out of realtime publication (after 100)
SELECT count(*) AS still_published
FROM pg_publication_tables
WHERE pubname='supabase_realtime' AND schemaname='public' AND tablename='user_roles';
-- expected: 0

-- V8. rate-limit counter table + function (after 92)
SELECT to_regclass('public.api_rate_limit_counters') AS counters_table;
SELECT has_function_privilege('service_role','public.check_ip_rate_limit(text,integer,integer)','EXECUTE') AS svc_exec,
       has_function_privilege('anon','public.check_ip_rate_limit(text,integer,integer)','EXECUTE') AS anon_exec;
-- expected: table name / svc_exec=true, anon_exec=false

-- =====================================================================
-- الجولة 3 — تحقق إضافي (بعد 101 → 106b)
-- =====================================================================

-- 1) captcha_nonces: RLS مفعّل + لا policies + RPC ممنوحة لـ service_role فقط
SELECT 'captcha_nonces_rls' AS check, relrowsecurity AS ok
FROM pg_class WHERE relname='captcha_nonces' AND relnamespace='public'::regnamespace;
SELECT 'consume_captcha_nonce_grants' AS check, p.proname,
       has_function_privilege('anon', p.oid, 'EXECUTE') AS anon_exec,
       has_function_privilege('authenticated', p.oid, 'EXECUTE') AS auth_exec,
       has_function_privilege('service_role', p.oid, 'EXECUTE') AS sr_exec
FROM pg_proc p JOIN pg_namespace n ON n.oid=p.pronamespace
WHERE n.nspname='public' AND p.proname='consume_captcha_nonce';
-- متوقع: anon_exec=false, auth_exec=false, sr_exec=true

-- 2) لا policies كتابة مفتوحة على جداول المحتوى
SELECT tablename, policyname, cmd FROM pg_policies
WHERE schemaname='public'
  AND tablename IN ('course_files','course_videos','content_items','summaries','units','unit_videos','unit_files','unit_announcements')
  AND cmd IN ('INSERT','UPDATE','DELETE','ALL')
ORDER BY tablename;
-- متوقع: فقط سياسات is_admin / is_course_instructor / owner

-- 3) لا student SELECT على جداول الأكواد
SELECT tablename, policyname, cmd, roles FROM pg_policies
WHERE schemaname='public'
  AND tablename IN ('course_access_codes','access_codes','lecture_codes','secret_room_codes')
ORDER BY tablename;
-- متوقع: لا صفوف SELECT بأدوار authenticated غير مقيدة بـ is_admin/owner

-- 4) triggers الحماية موجودة
SELECT tgrelid::regclass AS tbl, tgname FROM pg_trigger
WHERE tgname IN ('trg_protect_quiz_attempt_grades','trg_protect_profile_privileged')
  AND NOT tgisinternal;

-- 5) functions الحماية: is_course_instructor / is_instructor_of_student
--    موجودة و anon_exec=false
SELECT p.proname, has_function_privilege('anon', p.oid, 'EXECUTE') AS anon_exec
FROM pg_proc p JOIN pg_namespace n ON n.oid=p.pronamespace
WHERE n.nspname='public'
  AND p.proname IN ('is_course_instructor','is_instructor_of_student','get_course_content_outline','get_my_profile','public_profiles_safe');

-- 6) view public_profiles_safe لا يكشف أعمدة حساسة
SELECT column_name FROM information_schema.columns
WHERE table_schema='public' AND table_name='public_profiles_safe' ORDER BY ordinal_position;
-- متوقع: id, display_name, username, avatar_url, academic_level, points, level

-- 7) صلاحيات خطرة = صفر
SELECT grantee, privilege_type, count(*) FROM information_schema.table_privileges
WHERE table_schema='public' AND grantee IN ('anon','authenticated')
  AND privilege_type IN ('TRUNCATE','REFERENCES','TRIGGER')
GROUP BY grantee, privilege_type;
-- متوقع: 0 صفوف

-- 8) notifications INSERT policy مقيدة
SELECT policyname, with_check FROM pg_policies
WHERE schemaname='public' AND tablename='notifications' AND cmd='INSERT';
-- متوقع: is_admin(auth.uid()) OR user_id = auth.uid()
