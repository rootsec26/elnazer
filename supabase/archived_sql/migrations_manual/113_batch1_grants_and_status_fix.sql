-- ============================================================
-- Batch 1: tighten submit_quiz_attempt grants + fix stale
-- open attempt with NULL status.
-- Idempotent. Safe to re-run.
-- ============================================================

BEGIN;

-- 1) submit_quiz_attempt must NOT be callable by anon.
--    The function itself rejects auth.uid() IS NULL, but least-privilege
--    says anon shouldn't reach it at all.
REVOKE EXECUTE ON FUNCTION public.submit_quiz_attempt(
  uuid, jsonb, timestamptz, timestamptz, integer, integer
) FROM PUBLIC, anon;

-- Ensure authenticated + service_role keep EXECUTE (idempotent).
GRANT EXECUTE ON FUNCTION public.submit_quiz_attempt(
  uuid, jsonb, timestamptz, timestamptz, integer, integer
) TO authenticated, service_role;

-- 2) The single legacy open attempt has status NULL (created before the
--    grade-guard trigger existed). Normalize it to 'in_progress'.
--    Runs as postgres -> trigger's privileged path, no freeze issue.
UPDATE public.quiz_attempts
SET status = 'in_progress'
WHERE id = '1f029ec4-0bd7-432c-b4bb-5ba47a3768cd'
  AND finished_at IS NULL
  AND status IS NULL;

COMMIT;

NOTIFY pgrst, 'reload schema';

-- ============================================================
-- ROLLBACK (run manually if needed):
--
-- BEGIN;
-- GRANT EXECUTE ON FUNCTION public.submit_quiz_attempt(
--   uuid, jsonb, timestamptz, timestamptz, integer, integer
-- ) TO anon;
-- UPDATE public.quiz_attempts
-- SET status = NULL
-- WHERE id = '1f029ec4-0bd7-432c-b4bb-5ba47a3768cd';
-- COMMIT;
-- NOTE: restoring anon EXECUTE re-opens the surface we just closed;
-- only do it if a client legitimately calls this RPC unauthenticated
-- (none should — the function requires auth.uid()).
-- ============================================================
