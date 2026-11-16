-- DRY-RUN 103_quiz_attempts_grade_guard — transaction + probes + ROLLBACK. Non-transactional stmts: none.
BEGIN;
SET LOCAL lock_timeout='3s'; SET LOCAL statement_timeout='60s';

-- =====================================================================
-- Migration 103 v3: quiz_attempts grade-field protection
--
-- Column list verified via information_schema (18 cols):
--   id, quiz_id, user_id, score, total_marks, percentage, time_taken,
--   status, started_at, completed_at, answers, total_questions,
--   time_taken_seconds, correct_answers, wrong_answers,
--   percentage_score, finished_at, cheat_violations
--
-- Rules (non-privileged = not postgres/service_role/supabase_admin/admin):
--   INSERT: grade fields forced to safe defaults; finished_at NULL.
--   UPDATE on a FINISHED attempt (OLD.finished_at NOT NULL):
--     every column frozen — the attempt is immutable.
--   UPDATE on an OPEN attempt (finished_at IS NULL):
--     allowed: cheat_violations (must be >= OLD — anti-cheat counter
--       can only grow), answers (draft payload — QuizExamPage does not
--       write drafts directly; kept allowed harmlessly since grades are
--       server-computed anyway).
--     blocked: everything else incl. started_at/quiz_id/user_id.
--
-- Privileged paths unaffected: submit_quiz_attempt (owner postgres),
-- evaluate-quiz-answers (service_role), admins.
-- Timing note: started_at is client-supplied at attempt creation
-- (QuizExamPage.tsx:243) — documented gap; duration is recomputed
-- server-side by evaluate-quiz-answers from the DB row.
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
        RETURN NEW;
    END IF;

    IF TG_OP = 'INSERT' THEN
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

    -- UPDATE -----------------------------------------------------------
    -- Finished attempts are fully immutable for students.
    IF OLD.finished_at IS NOT NULL THEN
        RAISE EXCEPTION 'Submitted quiz attempts are immutable';
    END IF;

    -- Open attempt: cheat counter may only increase; answers may be
    -- rewritten (draft); EVERYTHING else is frozen.
    IF NEW.cheat_violations IS DISTINCT FROM OLD.cheat_violations
       AND NEW.cheat_violations < OLD.cheat_violations THEN
        RAISE EXCEPTION 'cheat_violations cannot be decreased';
    END IF;

    IF NEW.quiz_id              IS DISTINCT FROM OLD.quiz_id
    OR NEW.user_id              IS DISTINCT FROM OLD.user_id
    OR NEW.score                IS DISTINCT FROM OLD.score
    OR NEW.total_marks          IS DISTINCT FROM OLD.total_marks
    OR NEW.percentage           IS DISTINCT FROM OLD.percentage
    OR NEW.percentage_score     IS DISTINCT FROM OLD.percentage_score
    OR NEW.correct_answers      IS DISTINCT FROM OLD.correct_answers
    OR NEW.wrong_answers        IS DISTINCT FROM OLD.wrong_answers
    OR NEW.time_taken           IS DISTINCT FROM OLD.time_taken
    OR NEW.time_taken_seconds   IS DISTINCT FROM OLD.time_taken_seconds
    OR NEW.status               IS DISTINCT FROM OLD.status
    OR NEW.completed_at         IS DISTINCT FROM OLD.completed_at
    OR NEW.finished_at          IS DISTINCT FROM OLD.finished_at
    OR NEW.started_at           IS DISTINCT FROM OLD.started_at
    OR NEW.total_questions      IS DISTINCT FROM OLD.total_questions THEN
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
--   -- open attempt: UPDATE cheat_violations=OLD-1 → EXCEPTION
--   -- open attempt: UPDATE cheat_violations=OLD+1 → OK
--   -- open attempt: UPDATE score=5 → EXCEPTION
--   -- finished attempt: UPDATE answers only → EXCEPTION (immutable)
--   -- INSERT with score=100 → stored as 0; finished_at forced NULL
--   -- submit_quiz_attempt / evaluate-quiz-answers → unaffected
-- =====================================================================

-- =====================================================================
-- ROLLBACK
-- =====================================================================
-- DROP TRIGGER IF EXISTS trg_protect_quiz_attempt_grades ON public.quiz_attempts;
-- DROP FUNCTION IF EXISTS public.protect_quiz_attempt_grade_fields();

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
