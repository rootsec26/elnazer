-- Server-side quiz grading RPC
-- Accepts student answers, fetches correct answers securely, grades, saves, returns result

CREATE OR REPLACE FUNCTION submit_quiz_attempt(
  p_quiz_id UUID,
  p_answers JSONB,
  p_started_at TIMESTAMPTZ DEFAULT NULL,
  p_finished_at TIMESTAMPTZ DEFAULT NULL,
  p_time_taken_seconds INTEGER DEFAULT NULL,
  p_cheat_violations INTEGER DEFAULT 0
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_user_id UUID;
  v_questions JSONB;
  v_score INTEGER := 0;
  v_total INTEGER := 0;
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
BEGIN
  v_user_id := auth.uid();
  IF v_user_id IS NULL THEN
    RAISE EXCEPTION 'Not authenticated';
  END IF;

  v_now := COALESCE(p_finished_at, now());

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

    -- Find user's answer for this question
    SELECT value INTO v_answer
    FROM jsonb_array_elements(p_answers) AS elem
    WHERE (elem->>'question_id')::UUID = v_question_id;

    IF v_answer IS NOT NULL AND (v_answer->>'selected_option') IS NOT NULL THEN
      v_user_answer := (v_answer->>'selected_option')::INTEGER;
      v_is_correct := (v_user_answer = v_correct_option);
      IF v_is_correct THEN
        v_score := v_score + v_points;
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

  -- Upsert the attempt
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
        total_questions = v_total,
        answers = p_answers,
        finished_at = v_now,
        time_taken_seconds = COALESCE(p_time_taken_seconds, EXTRACT(EPOCH FROM (v_now - COALESCE(p_started_at, v_now)))::INTEGER),
        cheat_violations = COALESCE(p_cheat_violations, 0)
    WHERE id = v_existing_id
    RETURNING id INTO v_attempt_id;
  ELSE
    INSERT INTO public.quiz_attempts (
      quiz_id, user_id, score, total_questions, answers,
      started_at, finished_at, time_taken_seconds, cheat_violations
    ) VALUES (
      p_quiz_id, v_user_id, v_score, v_total, p_answers,
      COALESCE(p_started_at, v_now), v_now,
      COALESCE(p_time_taken_seconds, EXTRACT(EPOCH FROM (v_now - COALESCE(p_started_at, v_now)))::INTEGER),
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
$$;

GRANT EXECUTE ON FUNCTION submit_quiz_attempt TO authenticated;
