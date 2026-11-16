-- =====================================================================
-- Migration 103: quiz_attempts grade-field protection (v2 — fixed)
--
-- v1 referenced columns that don't exist (points_earned, completed,
-- passed) which would have made the trigger fail on EVERY write, and
-- used COALESCE() which let a client-supplied score survive INSERT.
-- v2 uses the REAL column list (verified via information_schema):
--   id, quiz_id, user_id, score, total_marks, percentage, time_taken,
--   status, started_at, completed_at, answers, total_questions,
--   time_taken_seconds, correct_answers, wrong_answers,
--   percentage_score, finished_at, cheat_violations
--
-- Frontend reality (verified):
--   - QuizExamPage.tsx:236 INSERTs the attempt row at quiz start
--     (score:0, cheat_violations:0) — allowed.
--   - QuizExamPage.tsx:287 UPDATEs cheat_violations on tab-blur —
--     MUST stay allowed (anti-cheat), so it is NOT protected.
--   - QuizExamPage.tsx:393 / QuizPlayer.tsx:256 submit via
--     submit_quiz_attempt RPC (SECURITY DEFINER, owner postgres) —
--     privileged path, bypasses trigger.
--   - evaluate-quiz-answers edge fn uses SERVICE_ROLE_KEY
--     (index.ts:5,12) — privileged, bypasses trigger.
--   - Client-graded fallbacks (QuizExamPage ~428, QuizPlayer ~305)
--     wrote score directly — frontend fixed separately to stop doing
--     that; the trigger is the safety net regardless.
--
-- INSERT (non-privileged): grade fields forced to safe defaults.
-- UPDATE (non-privileged): changes to grade/completion fields rejected.
-- Allowed for students: answers, cheat_violations, started_at,
-- quiz_id/user_id identity (RLS already scopes to own rows).
-- =====================================================================

CREATE OR REPLACE FUNCTION public.protect_quiz_attempt_grade_fields()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = pg_catalog, public
AS $$
DECLARE
    v_privileged BOOLEAN := current_user IN ('postgres', 'service_role', 'supabase_admin')
                         OR public.is_admin(auth.uid());
BEGIN
    IF v_privileged THEN
        RETURN NEW;  -- trusted paths: submit_quiz_attempt (postgres),
                     -- evaluate-quiz-answers (service_role), admins
    END IF;

    IF TG_OP = 'INSERT' THEN
        -- Force grade fields to safe defaults regardless of payload
        NEW.score              := 0;
        NEW.total_marks        := NULL;
        NEW.percentage         := 0;
        NEW.percentage_score   := 0;
        NEW.correct_answers    := 0;
        NEW.wrong_answers      := 0;
        NEW.time_taken         := NULL;
        NEW.time_taken_seconds := 0;
        NEW.status             := COALESCE(NEW.status, 'in_progress');
        NEW.completed_at       := NULL;
        NEW.finished_at        := NULL;
        RETURN NEW;
    END IF;

    -- UPDATE: block changes to grade/completion fields
    IF NEW.score              IS DISTINCT FROM OLD.score
    OR NEW.total_marks        IS DISTINCT FROM OLD.total_marks
    OR NEW.percentage         IS DISTINCT FROM OLD.percentage
    OR NEW.percentage_score   IS DISTINCT FROM OLD.percentage_score
    OR NEW.correct_answers    IS DISTINCT FROM OLD.correct_answers
    OR NEW.wrong_answers      IS DISTINCT FROM OLD.wrong_answers
    OR NEW.time_taken         IS DISTINCT FROM OLD.time_taken
    OR NEW.time_taken_seconds IS DISTINCT FROM OLD.time_taken_seconds
    OR NEW.status             IS DISTINCT FROM OLD.status
    OR NEW.completed_at       IS DISTINCT FROM OLD.completed_at
    OR NEW.finished_at        IS DISTINCT FROM OLD.finished_at THEN
        RAISE EXCEPTION 'Quiz grades can only be set by the server (submit_quiz_attempt)';
    END IF;
    RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_protect_quiz_attempt_grades ON public.quiz_attempts;
CREATE TRIGGER trg_protect_quiz_attempt_grades
    BEFORE INSERT OR UPDATE ON public.quiz_attempts
    FOR EACH ROW EXECUTE FUNCTION public.protect_quiz_attempt_grade_fields();

-- =====================================================================
-- Manual verification:
--   -- student INSERT (...,score=100) → saved with score=0
--   -- student UPDATE ... SET score=100 → EXCEPTION
--   -- student UPDATE ... SET cheat_violations=3 → OK (anti-cheat)
--   -- submit_quiz_attempt RPC → OK (runs as postgres owner)
--   -- evaluate-quiz-answers (service_role) → OK
-- =====================================================================

-- =====================================================================
-- ROLLBACK
-- =====================================================================
-- DROP TRIGGER IF EXISTS trg_protect_quiz_attempt_grades ON public.quiz_attempts;
-- DROP FUNCTION IF EXISTS public.protect_quiz_attempt_grade_fields();
