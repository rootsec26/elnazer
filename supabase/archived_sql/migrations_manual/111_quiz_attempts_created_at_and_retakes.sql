-- 111: Fix quiz attempt persistence
-- Root causes found against live DB (project caueqeklbawrpfahhypr):
--   1. quiz_attempts had NO created_at column -> every .order("created_at")
--      and the ORDER BY inside submit_quiz_attempt() failed with 400.
--   2. UNIQUE (quiz_id, user_id) allowed only ONE attempt per student per
--      quiz EVER -> retakes and re-submits hit 409, and the "resume open
--      attempt" path could never work.
--   3. submit_quiz_attempt() never set status/completed_at/percentages, so
--      finished rows looked unfinished to status-based queries.
-- Idempotent: safe to run multiple times.

BEGIN;

-- 1) created_at column (also used for ordering open attempts)
ALTER TABLE public.quiz_attempts
  ADD COLUMN IF NOT EXISTS created_at timestamptz NOT NULL DEFAULT now();

-- Backfill deterministically for existing rows (started_at/completed_at as proxy)
UPDATE public.quiz_attempts
SET created_at = COALESCE(completed_at, finished_at, started_at, now())
WHERE created_at IS NULL;

-- 2) Replace "one attempt ever" with "one OPEN attempt per user+quiz".
--    Finished attempts no longer block retakes (max_attempts is enforced
--    in the UI / edge function). The partial unique index still prevents
--    duplicate open attempts from double-clicks / two tabs / StrictMode.
ALTER TABLE public.quiz_attempts
  DROP CONSTRAINT IF EXISTS quiz_attempts_quiz_id_user_id_key;

CREATE UNIQUE INDEX IF NOT EXISTS quiz_attempts_one_open_attempt
  ON public.quiz_attempts (quiz_id, user_id)
  WHERE finished_at IS NULL;

-- Helpful index for "latest open attempt" lookups
CREATE INDEX IF NOT EXISTS idx_quiz_attempts_open
  ON public.quiz_attempts (quiz_id, user_id, created_at DESC)
  WHERE finished_at IS NULL;

-- 3) submit_quiz_attempt: same signature, now fills ALL grade columns and
--    orders by the (now existing) created_at. SECURITY DEFINER owned by
--    postgres -> bypasses protect_quiz_attempt_grade_fields trigger.
CREATE OR REPLACE FUNCTION public.submit_quiz_attempt(
  p_quiz_id uuid,
  p_answers jsonb,
  p_started_at timestamp with time zone DEFAULT NULL::timestamp with time zone,
  p_finished_at timestamp with time zone DEFAULT NULL::timestamp with time zone,
  p_time_taken_seconds integer DEFAULT NULL::integer,
  p_cheat_violations integer DEFAULT 0
)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
DECLARE
  v_user_id UUID;
  v_questions JSONB;
  v_score INTEGER := 0;
  v_total INTEGER := 0;
  v_max_points INTEGER := 0;
  v_correct_count INTEGER := 0;
  v_results JSONB := '[]'::JSONB;
  v_attempt_id UUID;
  v_existing_id UUID;
  v_question JSONB;
  v_answer JSONB;
  v_question_id UUID;
  v_correct_option INTEGER;
  v_user_answer INTEGER;
  v_is_correct BOOLEAN;
  v_points INTEGER;
  v_now TIMESTAMPTZ;
  v_taken INTEGER;
  v_percentage NUMERIC;
BEGIN
  v_user_id := auth.uid();
  IF v_user_id IS NULL THEN
    RAISE EXCEPTION 'Not authenticated';
  END IF;

  v_now := COALESCE(p_finished_at, now());
  v_taken := COALESCE(
    p_time_taken_seconds,
    EXTRACT(EPOCH FROM (v_now - COALESCE(p_started_at, v_now)))::INTEGER
  );

  -- Fetch all questions for this quiz server-side (includes correct_option)
  SELECT jsonb_agg(
    jsonb_build_object(
      'id', q.id,
      'correct_option', q.correct_option,
      'points', COALESCE(q.points, 1)
    )
    ORDER BY q.order_index
  ) INTO v_questions
  FROM public.quiz_questions q
  WHERE q.quiz_id = p_quiz_id;

  IF v_questions IS NULL OR jsonb_array_length(v_questions) = 0 THEN
    RAISE EXCEPTION 'Quiz not found or has no questions';
  END IF;

  v_total := jsonb_array_length(v_questions);

  -- Grade each question server-side
  FOR i IN 0..v_total - 1 LOOP
    v_question := v_questions->i;
    v_question_id := (v_question->>'id')::UUID;
    v_correct_option := (v_question->>'correct_option')::INTEGER;
    v_points := COALESCE((v_question->>'points')::INTEGER, 1);
    v_max_points := v_max_points + v_points;

    -- Find user's answer for this question
    SELECT value INTO v_answer
    FROM jsonb_array_elements(p_answers) AS elem
    WHERE (elem->>'question_id')::UUID = v_question_id;

    IF v_answer IS NOT NULL AND (v_answer->>'selected_option') IS NOT NULL THEN
      v_user_answer := (v_answer->>'selected_option')::INTEGER;
      v_is_correct := (v_user_answer = v_correct_option);
      IF v_is_correct THEN
        v_score := v_score + v_points;
        v_correct_count := v_correct_count + 1;
      END IF;
    ELSE
      v_user_answer := NULL;
      v_is_correct := false;
    END IF;

    v_results := v_results || jsonb_build_object(
      'question_id', v_question_id,
      'selected_option', v_user_answer,
      'is_correct', v_is_correct,
      'points_earned', CASE WHEN v_is_correct THEN v_points ELSE 0 END
    );
  END LOOP;

  v_percentage := CASE
    WHEN v_max_points > 0 THEN ROUND((v_score::NUMERIC / v_max_points) * 100, 2)
    ELSE 0
  END;

  -- Resume the open attempt if one exists, otherwise start a new one.
  SELECT id INTO v_existing_id
  FROM public.quiz_attempts
  WHERE quiz_id = p_quiz_id
    AND user_id = v_user_id
    AND finished_at IS NULL
  ORDER BY created_at DESC
  LIMIT 1;

  IF v_existing_id IS NOT NULL THEN
    UPDATE public.quiz_attempts
    SET score = v_score,
        total_marks = v_max_points,
        total_questions = v_total,
        percentage = v_percentage,
        percentage_score = v_percentage,
        correct_answers = v_correct_count,
        wrong_answers = v_total - v_correct_count,
        answers = p_answers,
        status = 'completed',
        started_at = COALESCE(started_at, COALESCE(p_started_at, v_now)),
        finished_at = v_now,
        completed_at = v_now,
        time_taken = v_taken,
        time_taken_seconds = v_taken,
        cheat_violations = COALESCE(p_cheat_violations, 0)
    WHERE id = v_existing_id
    RETURNING id INTO v_attempt_id;
  ELSE
    INSERT INTO public.quiz_attempts (
      quiz_id, user_id, score, total_marks, total_questions,
      percentage, percentage_score, correct_answers, wrong_answers,
      answers, status, started_at, finished_at, completed_at,
      time_taken, time_taken_seconds, cheat_violations
    ) VALUES (
      p_quiz_id, v_user_id, v_score, v_max_points, v_total,
      v_percentage, v_percentage, v_correct_count, v_total - v_correct_count,
      p_answers, 'completed',
      COALESCE(p_started_at, v_now), v_now, v_now,
      v_taken, v_taken,
      COALESCE(p_cheat_violations, 0)
    )
    RETURNING id INTO v_attempt_id;
  END IF;

  RETURN jsonb_build_object(
    'attempt_id', v_attempt_id,
    'score', v_score,
    'total', v_total,
    'results', v_results
  );
END;
$function$;

-- 4) Grants (idempotent) — authenticated students call submit_quiz_attempt;
--    admin_quiz_attempt_review self-guards via is_admin() inside the function.
GRANT EXECUTE ON FUNCTION public.submit_quiz_attempt(uuid, jsonb, timestamptz, timestamptz, integer, integer) TO authenticated;
GRANT EXECUTE ON FUNCTION public.admin_quiz_attempt_review(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.verify_quiz_signature(uuid, text, bigint, text, integer) TO authenticated;

COMMIT;

-- Reload PostgREST schema cache so the fixed function/columns are visible
NOTIFY pgrst, 'reload schema';
