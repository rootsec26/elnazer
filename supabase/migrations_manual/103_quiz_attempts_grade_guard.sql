-- =====================================================================
-- Migration 103: quiz_attempts grade-field protection
--
-- Problem: student INSERT/UPDATE policies on quiz_attempts let a
-- student write score/percentage/etc. directly, bypassing
-- submit_quiz_attempt (owner postgres → recomputes server-side) and
-- evaluate-quiz-answers edge function.
--
-- Approach (same pattern as migration 94): SECURITY INVOKER trigger —
-- current_user stays the real caller, so trusted paths
-- (postgres/service_role/supabase_admin, SECURITY DEFINER RPCs owned by
-- postgres, and admins) are exempt; direct student writes are not.
--
-- INSERT: sensitive columns are forced to safe defaults (0/NULL/false)
--   so the frontend's "start attempt" insert (src/lib/quiz.ts:89)
--   keeps working while forged grades are impossible.
-- UPDATE: any change to sensitive columns by a student is rejected.
--
-- quiz_attempt_details has no direct-write policies of its own beyond
-- the ones verified; student_quiz_history / quiz_performance_history
-- have NO policies (deny-all) — nothing to change there.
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
    -- grade/control columns students must never set directly
    v_cols CONSTANT TEXT[] := ARRAY[
        'score', 'total_marks', 'percentage', 'percentage_score',
        'correct_answers', 'wrong_answers', 'points_earned',
        'time_taken_seconds', 'finished_at', 'completed',
        'passed', 'cheat_violations'
    ];
BEGIN
    IF v_privileged THEN
        RETURN NEW;  -- trusted paths unaffected
    END IF;

    IF TG_OP = 'INSERT' THEN
        -- Force grade fields to safe defaults regardless of payload
        NEW.score              := COALESCE(NEW.score, 0);
        NEW.percentage         := COALESCE(NEW.percentage, 0);
        NEW.percentage_score   := COALESCE(NEW.percentage_score, 0);
        NEW.correct_answers    := COALESCE(NEW.correct_answers, 0);
        NEW.wrong_answers      := COALESCE(NEW.wrong_answers, 0);
        NEW.points_earned      := COALESCE(NEW.points_earned, 0);
        NEW.time_taken_seconds := COALESCE(NEW.time_taken_seconds, 0);
        NEW.completed          := COALESCE(NEW.completed, false);
        NEW.passed             := COALESCE(NEW.passed, false);
        NEW.cheat_violations   := COALESCE(NEW.cheat_violations, '[]'::jsonb);
        NEW.finished_at        := NULL;
        RETURN NEW;
    END IF;

    -- UPDATE: block changes to grade fields (identity columns allowed)
    IF NEW.score              IS DISTINCT FROM OLD.score
    OR NEW.total_marks        IS DISTINCT FROM OLD.total_marks
    OR NEW.percentage         IS DISTINCT FROM OLD.percentage
    OR NEW.percentage_score   IS DISTINCT FROM OLD.percentage_score
    OR NEW.correct_answers    IS DISTINCT FROM OLD.correct_answers
    OR NEW.wrong_answers      IS DISTINCT FROM OLD.wrong_answers
    OR NEW.points_earned      IS DISTINCT FROM OLD.points_earned
    OR NEW.time_taken_seconds IS DISTINCT FROM OLD.time_taken_seconds
    OR NEW.completed          IS DISTINCT FROM OLD.completed
    OR NEW.passed             IS DISTINCT FROM OLD.passed
    OR NEW.cheat_violations   IS DISTINCT FROM OLD.cheat_violations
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
--   -- as student: INSERT INTO quiz_attempts(...,score=100) → row saved
--   --   with score=0 (forced); UPDATE quiz_attempts SET score=100 → ERROR
--   -- submit_quiz_attempt(...) as student → succeeds (owner postgres)
-- =====================================================================

-- =====================================================================
-- ROLLBACK
-- =====================================================================
-- DROP TRIGGER IF EXISTS trg_protect_quiz_attempt_grades ON public.quiz_attempts;
-- DROP FUNCTION IF EXISTS public.protect_quiz_attempt_grade_fields();
