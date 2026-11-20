-- Weekly health check for Al-Nazir platform (read-only).
-- Run in Supabase Dashboard > SQL Editor once a week, or via:
--   npx supabase db query --linked -f scripts/weekly_health_check.sql

-- 1) Content counts
SELECT 'content_counts' AS section;
SELECT
  (SELECT count(*) FROM public.quizzes)          AS quizzes,
  (SELECT count(*) FROM public.quiz_questions)   AS quiz_questions,
  (SELECT count(*) FROM public.courses)          AS courses,
  (SELECT count(*) FROM public.units)            AS units,
  (SELECT count(*) FROM public.content_items)    AS content_items;

-- 2) Attempts submitted today (UTC)
SELECT 'attempts_today' AS section;
SELECT count(*) AS attempts_today
FROM public.quiz_attempts
WHERE finished_at >= date_trunc('day', now() AT TIME ZONE 'UTC');

-- 3) Last 5 students who registered
SELECT 'latest_signups' AS section;
SELECT email, created_at
FROM auth.users
ORDER BY created_at DESC
LIMIT 5;

-- 4) Open attempts older than 24 hours (stale — should be reviewed)
SELECT 'stale_open_attempts' AS section;
SELECT id, user_id, quiz_id, started_at,
       now() - started_at AS age
FROM public.quiz_attempts
WHERE finished_at IS NULL
  AND started_at < now() - interval '24 hours'
ORDER BY started_at;
