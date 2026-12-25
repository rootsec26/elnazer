-- ============================================
-- 133: SECURITY HARDENING — PHASE 1
--
-- 1) submit_quiz_attempt: server-side access control + time enforcement
--    - course-bound quizzes -> has_course_access() (enrollment / access
--      code / free published course / admin / instructor)
--    - code-gated quizzes (unit-scoped or standalone, no course link)
--      -> require a successful verify_access_code redemption
--    - quiz owner / creator / admin always allowed
--    - draft or unpublished quizzes rejected for students
--    - submissions past duration_seconds/duration_minutes + 60s grace are
--      rejected based on the SERVER-side quiz_attempts.started_at
--      (client timers and timestamps are never trusted)
-- 2) submit_secret_room_quiz: stop returning correct_answer on wrong
--    submissions (SECURITY_AUDIT.md confirmed leak)
-- 3) security_invoker=on for views that do not depend on auth.* tables
--    (views joining auth.users are intentionally skipped — see notes)
-- ============================================

BEGIN;

-- ── 1. submit_quiz_attempt (hardened) ──────────────────────────
CREATE OR REPLACE FUNCTION public.submit_quiz_attempt(p_quiz_id uuid, p_answers jsonb, p_started_at timestamp with time zone DEFAULT NULL::timestamp with time zone, p_finished_at timestamp with time zone DEFAULT NULL::timestamp with time zone, p_time_taken_seconds integer DEFAULT NULL::integer, p_cheat_violations integer DEFAULT 0, p_attempt_id uuid DEFAULT NULL::uuid)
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
  v_att_started TIMESTAMPTZ;
  -- access control + server-side timing
  v_quiz RECORD;
  v_is_admin BOOLEAN;
  v_duration_sec INTEGER;
  v_attempt_started TIMESTAMPTZ;
BEGIN
  v_user_id := auth.uid();
  IF v_user_id IS NULL THEN
    RAISE EXCEPTION 'Not authenticated';
  END IF;

  -- ---------- Explicit attempt path ----------
  IF p_attempt_id IS NOT NULL THEN
    SELECT user_id, quiz_id, finished_at, score, total_questions,
           percentage_score, started_at
      INTO v_att_user, v_att_quiz, v_att_finished, v_att_score,
           v_att_total, v_att_percentage, v_att_started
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
      -- the response was lost). Return the STORED grade ��? never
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

  -- ---------- Quiz access control ----------
  -- The attempt-row replay path above already returned for finished
  -- attempts, so this check only gates NEW submissions.
  SELECT id, course_id, unit_id, user_id, created_by, status, is_published,
         duration_seconds, duration_minutes
    INTO v_quiz
  FROM public.quizzes
  WHERE id = p_quiz_id;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Quiz not found';
  END IF;

  v_is_admin := public.is_admin(v_user_id);
  IF NOT v_is_admin
     AND v_quiz.user_id IS DISTINCT FROM v_user_id
     AND v_quiz.created_by IS DISTINCT FROM v_user_id THEN

    -- Draft/unpublished quizzes are not submittable by students.
    IF v_quiz.is_published IS DISTINCT FROM true
       AND v_quiz.status IS DISTINCT FROM 'published'
       AND v_quiz.status IS DISTINCT FROM 'active' THEN
      RAISE EXCEPTION 'Quiz is not available';
    END IF;

    IF v_quiz.course_id IS NOT NULL THEN
      -- Course-bound quiz: enrollment / course access code / free course.
      -- has_course_access() resolves auth.uid() from the caller JWT.
      IF NOT public.has_course_access(v_quiz.course_id) THEN
        RAISE EXCEPTION 'You do not have access to this quiz';
      END IF;
    ELSIF EXISTS (
      SELECT 1 FROM public.content_access_settings s
      WHERE s.content_type = 'quiz'
        AND s.content_id = p_quiz_id::text
        AND s.requires_code = true
    ) THEN
      -- Code-gated content (unit-scoped or standalone quizzes have no
      -- course enrollment model): require a successful verify_access_code
      -- redemption recorded for this student.
      IF NOT EXISTS (
        SELECT 1
        FROM public.access_code_verifications av
        JOIN public.access_codes ac ON ac.id = av.code_id
        WHERE av.was_successful = true
          AND av.attempted_by_id = v_user_id
          AND av.content_type = 'quiz'
          AND av.content_id = p_quiz_id::text
          AND ac.is_active = true
      ) THEN
        RAISE EXCEPTION 'Access code required for this quiz';
      END IF;
    END IF;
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

  -- ---------- Server-side time enforcement ----------
  -- The attempt clock is quiz_attempts.started_at (server timestamp written
  -- when the attempt row was created). Client-supplied p_started_at /
  -- p_finished_at / p_time_taken_seconds are never trusted here.
  -- Grace window: duration + 60s for network latency.
  v_attempt_started := NULL;
  IF v_target_attempt_id IS NOT NULL THEN
    SELECT a.started_at INTO v_attempt_started
    FROM public.quiz_attempts a WHERE a.id = v_target_attempt_id;
  ELSE
    SELECT a.started_at INTO v_attempt_started
    FROM public.quiz_attempts a
    WHERE a.quiz_id = p_quiz_id
      AND a.user_id = v_user_id
      AND a.finished_at IS NULL
    ORDER BY a.created_at DESC
    LIMIT 1;
  END IF;

  v_duration_sec := COALESCE(v_quiz.duration_seconds,
                             v_quiz.duration_minutes * 60, 0);
  IF v_duration_sec > 0
     AND v_attempt_started IS NOT NULL
     AND now() > v_attempt_started
         + make_interval(secs => v_duration_sec + 60) THEN
    RAISE EXCEPTION 'Time limit exceeded for this quiz';
  END IF;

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

GRANT EXECUTE ON FUNCTION public.submit_quiz_attempt(uuid, jsonb, timestamp with time zone, timestamp with time zone, integer, integer, uuid) TO authenticated;

-- ── 2. submit_secret_room_quiz (correct_answer leak fix) ───────
CREATE OR REPLACE FUNCTION public.submit_secret_room_quiz(p_content_id uuid, p_selected_option text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
    v_uid uuid := auth.uid();
    v_email text;
    v_is_admin boolean;
    v_content record;
    v_answer text;
    v_points integer;
    v_academic text;
    v_user_grade text;
    v_opts jsonb;
    v_selected_letter text;
    v_is_correct boolean := false;
    v_already boolean;
    v_new_points integer;
    v_new_level integer;
    v_new_streak integer;
    v_i integer;
BEGIN
    IF v_uid IS NULL THEN
        RETURN jsonb_build_object('success', false, 'error', 'Not authenticated');
    END IF;

    SELECT email INTO v_email FROM auth.users WHERE id = v_uid;
    v_is_admin := public.is_admin(v_uid);

    SELECT id, content_type, is_active, content_data, visible_only_to
      INTO v_content
      FROM public.secret_room_content
     WHERE id = p_content_id;

    IF NOT FOUND OR v_content.content_type <> 'quiz' THEN
        RETURN jsonb_build_object('success', false, 'error', 'Quiz not found');
    END IF;
    IF NOT v_content.is_active THEN
        RETURN jsonb_build_object('success', false, 'error', 'Quiz is not active');
    END IF;

    -- Same visibility rule as the SELECT policy in migration 44.
    IF NOT v_is_admin
       AND v_content.visible_only_to IS NOT NULL
       AND array_length(v_content.visible_only_to, 1) IS NOT NULL
       AND (v_email IS NULL OR NOT (v_email = ANY(v_content.visible_only_to)))
    THEN
        RETURN jsonb_build_object('success', false, 'error', 'Quiz not available for your account');
    END IF;

    -- Grade gate: content_data.academic_year is 'Grade10'|'Grade11'|'Grade12'.
    -- profiles.academic_level values look like '1st Secondary',
    -- 'Azhari 2nd Secondary', '1st Preparatory', etc.
    IF NOT v_is_admin THEN
        SELECT academic_level INTO v_academic
          FROM public.profiles WHERE id = v_uid;
        v_user_grade := CASE
            WHEN v_academic ILIKE '%1st%' THEN 'Grade10'
            WHEN v_academic ILIKE '%2nd%' THEN 'Grade11'
            WHEN v_academic ILIKE '%3rd%' THEN 'Grade12'
            ELSE NULL
        END;
        IF v_content.content_data ->> 'academic_year' IS NOT NULL
           AND v_user_grade IS DISTINCT FROM v_content.content_data ->> 'academic_year'
        THEN
            RETURN jsonb_build_object('success', false, 'error', 'Quiz not available for your grade');
        END IF;
    END IF;

    -- Protected answer first, content_data fallback for unmigrated rows.
    SELECT correct_answer INTO v_answer
      FROM public.secret_room_quiz_answers
     WHERE content_id = p_content_id;
    IF v_answer IS NULL THEN
        v_answer := v_content.content_data ->> 'quiz_correct_answer';
    END IF;
    IF v_answer IS NULL THEN
        RETURN jsonb_build_object('success', false, 'error', 'Quiz answer is not configured');
    END IF;

    -- Normalize the selection: accept 'A'..'D', option text, or 1-based index.
    v_selected_letter := upper(btrim(COALESCE(p_selected_option, '')));
    IF v_selected_letter NOT IN ('A', 'B', 'C', 'D') THEN
        v_opts := v_content.content_data -> 'quiz_options';
        IF v_opts IS NOT NULL AND jsonb_typeof(v_opts) = 'array' THEN
            FOR v_i IN 0 .. jsonb_array_length(v_opts) - 1 LOOP
                IF v_opts ->> v_i = p_selected_option THEN
                    v_selected_letter := chr(65 + v_i);
                    EXIT;
                END IF;
            END LOOP;
        END IF;
    END IF;
    IF v_selected_letter IS NULL OR v_selected_letter NOT IN ('A', 'B', 'C', 'D') THEN
        RETURN jsonb_build_object('success', false, 'error', 'Invalid answer selection');
    END IF;

    v_is_correct := v_selected_letter = upper(btrim(v_answer));

    -- Points come from server-side content only, hard-capped.
    BEGIN
        v_points := LEAST(GREATEST(COALESCE((v_content.content_data ->> 'points_rewarded')::integer, 10), 0), 1000);
    EXCEPTION WHEN OTHERS THEN
        v_points := 10;
    END;

    -- Replay guard: one correct attempt per student per quiz.
    SELECT EXISTS (
        SELECT 1 FROM public.secret_room_quiz_attempts
         WHERE student_id = v_uid AND content_id = p_content_id AND is_correct
    ) INTO v_already;
    IF v_already THEN
        RETURN jsonb_build_object(
            'success', true, 'is_correct', true, 'already_completed', true,
            'points_earned', 0, 'correct_answer', upper(btrim(v_answer))
        );
    END IF;

    -- Record the attempt. The partial unique index makes a concurrent
    -- double-submit fail safely instead of double-awarding.
    BEGIN
        INSERT INTO public.secret_room_quiz_attempts
            (student_id, content_id, selected_option, is_correct, points_earned)
        VALUES (
            v_uid, p_content_id, v_selected_letter, v_is_correct,
            CASE WHEN v_is_correct THEN v_points ELSE 0 END
        );
    EXCEPTION WHEN unique_violation THEN
        RETURN jsonb_build_object(
            'success', true, 'is_correct', true, 'already_completed', true,
            'points_earned', 0, 'correct_answer', upper(btrim(v_answer))
        );
    END;

    IF NOT v_is_correct THEN
        -- Never leak the correct answer on a wrong submission: the student
        -- may retry, and only a correct/already-completed response reveals it.
        RETURN jsonb_build_object(
            'success', true, 'is_correct', false, 'points_earned', 0
        );
    END IF;

    -- Award points atomically with an increment (no lost updates).
    -- NOTE: last_activity_date does NOT exist in the live profiles schema,
    -- so streak_days is left untouched here ��? it keeps its current value.
    UPDATE public.profiles
       SET points = COALESCE(points, 0) + v_points,
           level = GREATEST(1, FLOOR(SQRT(COALESCE(points, 0) + v_points) / 10) + 1),
           updated_at = now()
     WHERE id = v_uid
    RETURNING points, level, streak_days
         INTO v_new_points, v_new_level, v_new_streak;

    -- Audit row (best-effort; table may not exist in every environment).
    BEGIN
        INSERT INTO public.gamification_activity
            (student_id, activity_type, description, points_change)
        VALUES (v_uid, 'points_earned', 'Completed Secret Room Quiz', v_points);
    EXCEPTION WHEN OTHERS THEN
        NULL;
    END;

    RETURN jsonb_build_object(
        'success', true,
        'is_correct', true,
        'already_completed', false,
        'points_earned', v_points,
        'correct_answer', upper(btrim(v_answer)),
        'points', v_new_points,
        'level', v_new_level,
        'streak_days', v_new_streak
    );
END;
$function$;

GRANT EXECUTE ON FUNCTION public.submit_secret_room_quiz(uuid, text) TO authenticated;

-- ── 3. View security_invoker hardening ─────────────────────────
-- Views that join auth.* are SKIPPED on purpose: PostgREST roles cannot
-- read the auth schema, so flipping them would break admin panels.
-- Those need a view rewrite (tracked as follow-up).
ALTER VIEW public.weekly_leaderboard SET (security_invoker = on);
ALTER VIEW public.monthly_leaderboard SET (security_invoker = on);
ALTER VIEW public.all_time_leaderboard SET (security_invoker = on);
ALTER VIEW public.summaries_with_ratings SET (security_invoker = on);
ALTER VIEW public.student_badges_detail SET (security_invoker = on);
ALTER VIEW public.student_notes_summary SET (security_invoker = on);
ALTER VIEW public.teacher_alerts_summary SET (security_invoker = on);
ALTER VIEW public.active_signed_urls SET (security_invoker = on);
ALTER VIEW public.content_analytics SET (security_invoker = on);
ALTER VIEW public.quiz_performance_stats SET (security_invoker = on);
ALTER VIEW public.suspicious_video_activity SET (security_invoker = on);
ALTER VIEW public.teacher_recommendations_stats SET (security_invoker = on);
ALTER VIEW public.top_bandwidth_consumers SET (security_invoker = on);
ALTER VIEW public.video_completion_stats SET (security_invoker = on);
ALTER VIEW public.video_notes_with_reactions SET (security_invoker = on);

COMMIT;
