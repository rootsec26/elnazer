-- ============================================================
-- quiz_attempts inspection — READ ONLY (no writes)
-- Run in Supabase SQL Editor after migration 111.
-- ============================================================

-- 1) Partial unique index enforcing ONE open attempt per (quiz,user)
SELECT indexname, indexdef
FROM pg_indexes
WHERE schemaname = 'public' AND tablename = 'quiz_attempts'
ORDER BY indexname;

-- 2) Duplicate OPEN attempts (should return 0 rows)
SELECT quiz_id, user_id, count(*) AS open_rows
FROM public.quiz_attempts
WHERE finished_at IS NULL
GROUP BY quiz_id, user_id
HAVING count(*) > 1;

-- 3) Attempts missing finished_at (all open attempts)
SELECT id, quiz_id, user_id, status, started_at, created_at,
       now() - COALESCE(started_at, created_at) AS open_for
FROM public.quiz_attempts
WHERE finished_at IS NULL
ORDER BY created_at;

-- 4) Open attempts older than 24h (stale — candidates for auto-close)
SELECT id, quiz_id, user_id, started_at, created_at
FROM public.quiz_attempts
WHERE finished_at IS NULL
  AND COALESCE(started_at, created_at) < now() - interval '24 hours'
ORDER BY created_at;

-- 5) Retake distribution: users with >1 finished attempt per quiz
SELECT quiz_id, user_id, count(*) AS finished_attempts
FROM public.quiz_attempts
WHERE finished_at IS NOT NULL
GROUP BY quiz_id, user_id
HAVING count(*) > 1
ORDER BY finished_attempts DESC;

-- 6) RPC existence + grants
SELECT p.proname, pg_get_function_identity_arguments(p.oid) AS args,
       p.prosecdef AS security_definer,
       (SELECT string_agg(r.rolname, ', ')
        FROM aclexplode(p.proacl) a
        JOIN pg_roles r ON r.oid = a.grantee
        WHERE a.privilege_type = 'EXECUTE') AS execute_grantees
FROM pg_proc p
JOIN pg_namespace n ON n.oid = p.pronamespace
WHERE n.nspname = 'public'
  AND p.proname IN ('submit_quiz_attempt', 'admin_quiz_attempt_review',
                    'save_quiz_progress__internal')
ORDER BY p.proname;

-- 7) Columns actually present on quiz_attempts
SELECT column_name, data_type, is_nullable
FROM information_schema.columns
WHERE table_schema = 'public' AND table_name = 'quiz_attempts'
ORDER BY ordinal_position;

-- 8) Views/functions that read quiz_attempts (impact review)
SELECT c.relname AS view_name
FROM pg_class c
WHERE c.relkind = 'v' AND pg_get_viewdef(c.oid) ILIKE '%quiz_attempts%';
