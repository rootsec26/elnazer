-- ============================================================
-- Batch 2a: submit_quiz_attempt gains p_attempt_id (idempotent
-- submission by attempt) — DROP + CREATE in ONE transaction,
-- no overloads. Grants: authenticated + service_role only.
--
-- Idempotent replay NEVER re-grades: a finished attempt returns
-- its STORED score/total/percentage with already_saved=true.
-- ============================================================

BEGIN;

DROP FUNCTION IF EXISTS public.submit_quiz_attempt(
  uuid, jsonb, timestamptz, timestamptz, integer, integer
);

CREATE FUNCTION public.submit_quiz_attempt(
  p_quiz_id       uuid,
  p_answers       jsonb,
  p_started_at    timestamptz DEFAULT NULL,
  p_finished_at   timestamptz DEFAULT NULL,
  p_time_taken_seconds integer DEFAULT NULL,
  p_cheat_violations   integer DEFAULT 0,
  p_attempt_id    uuid    DEFAULT NULL          -- NEW: explicit attempt target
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
  -- p_attempt_id path
  v_target_attempt_id UUID := NULL;
  v_att_user UUID;
  v_att_quiz UUID;
  v_att_finished TIMESTAMPTZ;
  v_att_score NUMERIC;
  v_att_total INTEGER;
  v_att_percentage NUMERIC;
BEGIN
  v_user_id := auth.uid();
  IF v_user_id IS NULL THEN
    RAISE EXCEPTION 'Not authenticated';
  END IF;

  -- ---------- Explicit attempt path ----------
  IF p_attempt_id IS NOT NULL THEN
    SELECT user_id, quiz_id, finished_at, score, total_questions,
           percentage_score
      INTO v_att_user, v_att_quiz, v_att_finished, v_att_score,
           v_att_total, v_att_percentage
    FROM public.quiz_attempts
    WHERE id = p_attempt_id;

    IF NOT FOUND THEN
      RAISE EXCEPTION 'Attempt not found';
    END IF;
    IF v_att_user <> v_user_id THEN
      RAISE EXCEPTION 'Attempt belongs to another user';
    END IF;
    IF v_att_quiz <> p_quiz_id THEN
      RAISE EXCEPTION 'Attempt does not belong to this quiz';
    END IF;

    IF v_att_finished IS NOT NULL THEN
      -- IDEMPOTENT REPLAY: already finished (first call committed but
      -- the response was lost). Return the STORED grade — never
      -- re-grade, never insert a second row. Same JSON shape as the
      -- fresh-submit return below ('results' is an empty array: the
      -- client already holds the detailed review locally).
      RETURN jsonb_build_object(
        'attempt_id', p_attempt_id,
        'score', v_att_score,
        'total', v_att_total,
        'percentage', v_att_percentage,
        'results', '[]'::jsonb,
        'already_saved', true
      );
    END IF;

    -- Open attempt: grade incoming answers and finish THIS row.
    v_target_attempt_id := p_attempt_id;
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

  -- ---------- Persist ----------
  IF v_target_attempt_id IS NOT NULL THEN
    -- Finish the explicitly-targeted open attempt.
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
        finished_at = v_now,
        completed_at = v_now,
        time_taken = v_taken,
        time_taken_seconds = v_taken,
        cheat_violations = COALESCE(p_cheat_violations, cheat_violations)
    WHERE id = v_target_attempt_id
      AND finished_at IS NULL            -- lost-race guard
    RETURNING id INTO v_attempt_id;

    IF v_attempt_id IS NULL THEN
      -- A concurrent call finished it first -> idempotent summary return.
      SELECT score, total_questions, percentage_score
        INTO v_att_score, v_att_total, v_att_percentage
      FROM public.quiz_attempts WHERE id = v_target_attempt_id;
      RETURN jsonb_build_object(
        'attempt_id', v_target_attempt_id,
        'score', v_att_score,
        'total', v_att_total,
        'percentage', v_att_percentage,
        'results', '[]'::jsonb,
        'already_saved', true
      );
    END IF;
  ELSE
    -- Legacy path (p_attempt_id NULL): resume the caller's open attempt
    -- for this quiz, otherwise start a new one.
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
  END IF;

  RETURN jsonb_build_object(
    'attempt_id', v_attempt_id,
    'score', v_score,
    'total', v_total,
    'percentage', v_percentage,
    'results', v_results
  );
END;
$function$;

REVOKE EXECUTE ON FUNCTION public.submit_quiz_attempt(
  uuid, jsonb, timestamptz, timestamptz, integer, integer, uuid
) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.submit_quiz_attempt(
  uuid, jsonb, timestamptz, timestamptz, integer, integer, uuid
) TO authenticated, service_role;

COMMIT;

NOTIFY pgrst, 'reload schema';

-- ============================================================
-- ROLLBACK:
--   BEGIN;
--   DROP FUNCTION IF EXISTS public.submit_quiz_attempt(
--     uuid, jsonb, timestamptz, timestamptz, integer, integer, uuid);
--   -- then re-run the CREATE from migration 111 verbatim
--   -- (6-arg version), plus:
--   REVOKE EXECUTE ON FUNCTION public.submit_quiz_attempt(
--     uuid, jsonb, timestamptz, timestamptz, integer, integer
--   ) FROM PUBLIC, anon;
--   GRANT EXECUTE ON FUNCTION public.submit_quiz_attempt(
--     uuid, jsonb, timestamptz, timestamptz, integer, integer
--   ) TO authenticated, service_role;
--   COMMIT;
--   NOTE: a rolled-back 6-arg function rejects the 7-arg call, so
--   deploy the client change and this migration together.
-- ============================================================
