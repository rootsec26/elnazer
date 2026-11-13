-- ============================================
-- 71: SERVER-SIDE SECRET ROOM QUIZ GRADING + POINTS
--
-- Replaces the client-side flow where the browser:
--   * read quiz_correct_answer + points_rewarded from content_data
--   * graded the answer locally
--   * computed points/level and UPDATEd profiles directly
--   * could replay by refreshing (completedQuizzes was React state only)
--
-- This migration:
--   1. Creates secret_room_quiz_attempts (durable, replay-proof).
--   2. Creates secret_room_quiz_answers — the protected answer store that
--      students CANNOT read (RLS: admin-only, no grants to authenticated).
--   3. Backfills answers from content_data, then strips
--      quiz_correct_answer out of the client-readable JSON.
--   4. Creates submit_secret_room_quiz() — SECURITY DEFINER, grades
--      server-side, awards points atomically, idempotent per student+quiz.
--   5. Creates admin_publish_secret_room_quiz() — atomic admin publish that
--      writes the answer ONLY to the protected table.
--
-- *** DO NOT APPLY until the matching frontend is deployed ***
-- (localhost and production share one Supabase project).
-- ============================================

BEGIN;

-- ── 1. Attempts table (durable completion record) ──────────────
CREATE TABLE IF NOT EXISTS public.secret_room_quiz_attempts (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    student_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    content_id uuid NOT NULL REFERENCES public.secret_room_content(id) ON DELETE CASCADE,
    selected_option text NOT NULL,
    is_correct boolean NOT NULL,
    points_earned integer NOT NULL DEFAULT 0,
    created_at timestamptz NOT NULL DEFAULT now()
);

-- One correct attempt per student per quiz — the replay guard.
CREATE UNIQUE INDEX IF NOT EXISTS uq_secret_room_quiz_correct_attempt
    ON public.secret_room_quiz_attempts (student_id, content_id)
    WHERE is_correct;

CREATE INDEX IF NOT EXISTS idx_secret_room_quiz_attempts_student
    ON public.secret_room_quiz_attempts (student_id);

ALTER TABLE public.secret_room_quiz_attempts ENABLE ROW LEVEL SECURITY;

-- Students may READ their own attempts (for "completed" badges).
-- INSERT/UPDATE/DELETE are intentionally NOT granted — writes happen
-- only inside submit_secret_room_quiz() (SECURITY DEFINER).
DROP POLICY IF EXISTS "Students read own quiz attempts" ON public.secret_room_quiz_attempts;
CREATE POLICY "Students read own quiz attempts"
    ON public.secret_room_quiz_attempts FOR SELECT TO authenticated
    USING (student_id = auth.uid());

DROP POLICY IF EXISTS "Admins manage quiz attempts" ON public.secret_room_quiz_attempts;
CREATE POLICY "Admins manage quiz attempts"
    ON public.secret_room_quiz_attempts FOR ALL TO authenticated
    USING (public.is_admin(auth.uid()))
    WITH CHECK (public.is_admin(auth.uid()));

GRANT SELECT ON public.secret_room_quiz_attempts TO authenticated;

-- ── 2. Protected answers table (students cannot read it) ───────
CREATE TABLE IF NOT EXISTS public.secret_room_quiz_answers (
    content_id uuid PRIMARY KEY REFERENCES public.secret_room_content(id) ON DELETE CASCADE,
    correct_answer text NOT NULL,
    created_at timestamptz NOT NULL DEFAULT now(),
    updated_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.secret_room_quiz_answers ENABLE ROW LEVEL SECURITY;

-- Admin-only. No SELECT policy for students and NO table grants to
-- anon/authenticated — the RPC below is the only read path.
DROP POLICY IF EXISTS "Admins manage quiz answers" ON public.secret_room_quiz_answers;
CREATE POLICY "Admins manage quiz answers"
    ON public.secret_room_quiz_answers FOR ALL TO authenticated
    USING (public.is_admin(auth.uid()))
    WITH CHECK (public.is_admin(auth.uid()));

-- ── 3. Backfill answers, then strip them from client-readable JSON ──
INSERT INTO public.secret_room_quiz_answers (content_id, correct_answer)
SELECT id, content_data ->> 'quiz_correct_answer'
FROM public.secret_room_content
WHERE content_type = 'quiz'
  AND content_data ? 'quiz_correct_answer'
  AND content_data ->> 'quiz_correct_answer' IS NOT NULL
ON CONFLICT (content_id) DO NOTHING;

UPDATE public.secret_room_content
SET content_data = content_data - 'quiz_correct_answer'
WHERE content_type = 'quiz'
  AND content_data ? 'quiz_correct_answer';

-- ── 4. submit_secret_room_quiz ─────────────────────────────────
CREATE OR REPLACE FUNCTION public.submit_secret_room_quiz(
    p_content_id uuid,
    p_selected_option text
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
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
        RETURN jsonb_build_object(
            'success', true, 'is_correct', false, 'points_earned', 0,
            'correct_answer', upper(btrim(v_answer))
        );
    END IF;

    -- Award points atomically with an increment (no lost updates).
    UPDATE public.profiles
       SET points = COALESCE(points, 0) + v_points,
           level = GREATEST(1, FLOOR(SQRT(COALESCE(points, 0) + v_points) / 10) + 1),
           last_activity_date = CURRENT_DATE,
           streak_days = CASE
               WHEN last_activity_date = CURRENT_DATE THEN COALESCE(streak_days, 0)
               WHEN last_activity_date = CURRENT_DATE - 1 THEN COALESCE(streak_days, 0) + 1
               ELSE 1
           END,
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
$$;

GRANT EXECUTE ON FUNCTION public.submit_secret_room_quiz(uuid, text) TO authenticated;

-- ── 5. admin_publish_secret_room_quiz (atomic publish) ─────────
CREATE OR REPLACE FUNCTION public.admin_publish_secret_room_quiz(
    p_grade text,
    p_question text,
    p_options jsonb,
    p_correct_answer text,
    p_points integer,
    p_title text DEFAULT NULL
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
    v_uid uuid := auth.uid();
    v_content_id uuid;
    v_title text;
BEGIN
    IF v_uid IS NULL OR NOT public.is_admin(v_uid) THEN
        RETURN jsonb_build_object('success', false, 'error', 'Only admins can publish quizzes');
    END IF;
    IF p_question IS NULL OR btrim(p_question) = ''
       OR p_correct_answer IS NULL OR upper(btrim(p_correct_answer)) NOT IN ('A','B','C','D')
       OR p_options IS NULL OR jsonb_typeof(p_options) <> 'array'
       OR jsonb_array_length(p_options) < 2
    THEN
        RETURN jsonb_build_object('success', false, 'error', 'Invalid quiz payload');
    END IF;

    v_title := COALESCE(NULLIF(btrim(p_title), ''), 'Challenge Quiz (' || p_grade || ')');

    INSERT INTO public.secret_room_content
        (title, content_type, description, content_data, created_by)
    VALUES (
        v_title,
        'quiz',
        left(p_question, 100),
        jsonb_build_object(
            'academic_year', p_grade,
            'quiz_question', p_question,
            'quiz_options', p_options,
            'points_rewarded', LEAST(GREATEST(COALESCE(p_points, 10), 0), 1000)
        ),
        v_uid
    )
    RETURNING id INTO v_content_id;

    INSERT INTO public.secret_room_quiz_answers (content_id, correct_answer)
    VALUES (v_content_id, upper(btrim(p_correct_answer)));

    RETURN jsonb_build_object('success', true, 'content_id', v_content_id);
END;
$$;

GRANT EXECUTE ON FUNCTION public.admin_publish_secret_room_quiz(text, text, jsonb, text, integer, text) TO authenticated;

COMMIT;

-- ============================================
-- VERIFICATION (after applying, as a student)
-- ============================================
--   await supabase.rpc('submit_secret_room_quiz', {
--     p_content_id: '<quiz uuid>', p_selected_option: 'A' });
--   -> wrong:  { success:true, is_correct:false, points_earned:0, correct_answer:'B' }
--   -> right:  { success:true, is_correct:true, points_earned:10, points, level, streak_days }
--   -> again:  { success:true, already_completed:true, points_earned:0 }
--   await supabase.from('secret_room_quiz_answers').select('*')
--   -> permission denied (no grants / no student policy)
--
-- ============================================
-- ROLLBACK (commented)
-- ============================================
-- DROP FUNCTION IF EXISTS public.submit_secret_room_quiz(uuid, text);
-- DROP FUNCTION IF EXISTS public.admin_publish_secret_room_quiz(text, text, jsonb, text, integer, text);
-- DROP TABLE IF EXISTS public.secret_room_quiz_attempts;
-- DROP TABLE IF EXISTS public.secret_room_quiz_answers;
-- NOTE: the content_data -> 'quiz_correct_answer' strip is NOT reversible
-- unless you restore from the backfill before dropping the answers table.
