-- ============================================================
-- Batch 2b: quiz_performance_stats — add unique_students column.
-- Existing columns unchanged (same names, same order; the new
-- column is appended LAST, as CREATE OR REPLACE VIEW requires).
-- Semantics unchanged: still aggregates ALL completed attempts.
-- ============================================================

BEGIN;

CREATE OR REPLACE VIEW public.quiz_performance_stats AS
 SELECT q.id AS quiz_id,
    q.title AS quiz_title,
    q.subject,
    count(qa.id) AS total_attempts,
    COALESCE(avg(qa.percentage_score), (0)::numeric) AS avg_score,
    COALESCE(max(qa.percentage_score), (0)::numeric) AS highest_score,
    COALESCE(min(qa.percentage_score), (0)::numeric) AS lowest_score,
    ((COALESCE(avg(qa.time_taken_seconds), (0)::numeric)))::integer AS avg_time_seconds,
    count(DISTINCT qa.user_id) AS unique_students
   FROM (quizzes q
     LEFT JOIN quiz_attempts qa ON (((qa.quiz_id = q.id) AND (qa.completed_at IS NOT NULL))))
  GROUP BY q.id, q.title, q.subject;

COMMIT;

NOTIFY pgrst, 'reload schema';

-- ROLLBACK: re-run the original view definition (without
-- unique_students) — see supabase/super_admin_analytics.sql
-- or the live pg_get_viewdef captured before this migration.
