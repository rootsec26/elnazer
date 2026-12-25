-- ============================================================
-- Migration 134: Security Phase 2
-- 1) Lock down views that read auth.users (all_users_view,
--    admin_list_view, student_recommendations_enriched) and
--    replace direct SELECT with admin/owner-scoped RPCs.
-- 2) Hide quiz_questions answer columns (correct_answer,
--    correct_option, explanation) from direct SELECT; expose
--    them only through gated SECURITY DEFINER RPCs.
-- ============================================================

-- ------------------------------------------------------------
-- PART A: auth.users-backed views
-- ------------------------------------------------------------

REVOKE SELECT ON public.all_users_view FROM authenticated;
REVOKE SELECT ON public.all_users_view FROM anon;
REVOKE SELECT ON public.admin_list_view FROM authenticated;
REVOKE SELECT ON public.admin_list_view FROM anon;
REVOKE SELECT ON public.student_recommendations_enriched FROM authenticated;
REVOKE SELECT ON public.student_recommendations_enriched FROM anon;

-- Admin-only: full user directory (emails, device metadata, roles).
CREATE OR REPLACE FUNCTION public.admin_all_users()
RETURNS SETOF public.all_users_view
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF auth.uid() IS NULL OR NOT public.is_admin(auth.uid()) THEN
    RAISE EXCEPTION 'Forbidden' USING ERRCODE = '42501';
  END IF;
  RETURN QUERY SELECT * FROM public.all_users_view;
END;
$$;

-- Admin-only: staff/admin directory.
CREATE OR REPLACE FUNCTION public.admin_list_staff()
RETURNS SETOF public.admin_list_view
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF auth.uid() IS NULL OR NOT public.is_admin(auth.uid()) THEN
    RAISE EXCEPTION 'Forbidden' USING ERRCODE = '42501';
  END IF;
  RETURN QUERY SELECT * FROM public.admin_list_view;
END;
$$;

-- Student/teacher/admin-scoped recommendations (the view's own
-- WHERE clause enforces student_id = auth.uid() OR teacher_id =
-- auth.uid() OR is_admin(auth.uid())).
CREATE OR REPLACE FUNCTION public.get_student_recommendations()
RETURNS SETOF public.student_recommendations_enriched
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'Forbidden' USING ERRCODE = '42501';
  END IF;
  RETURN QUERY SELECT * FROM public.student_recommendations_enriched;
END;
$$;

-- Self-service email -> auth user ids lookup. Used by the OAuth
-- callback to detect duplicate accounts. Non-admin callers may only
-- probe their OWN email (from the JWT); anything else returns empty.
CREATE OR REPLACE FUNCTION public.find_user_ids_by_email(p_email text)
RETURNS TABLE(user_id uuid)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_email text := lower(coalesce(p_email, ''));
  v_jwt_email text := lower(coalesce(auth.jwt() ->> 'email', ''));
BEGIN
  IF auth.uid() IS NULL OR v_email = '' THEN
    RETURN;
  END IF;
  IF NOT (public.is_admin(auth.uid()) OR (v_jwt_email <> '' AND v_jwt_email = v_email)) THEN
    RETURN;
  END IF;
  RETURN QUERY
    SELECT u.id FROM auth.users u WHERE lower(u.email) = v_email;
END;
$$;

-- ------------------------------------------------------------
-- PART B: quiz_questions answer-column lockdown
-- ------------------------------------------------------------

-- Students (and anon) keep SELECT on safe columns only.
-- correct_answer, correct_option and explanation are excluded.
REVOKE SELECT ON public.quiz_questions FROM authenticated;
REVOKE SELECT ON public.quiz_questions FROM anon;

GRANT SELECT (id, quiz_id, question_text, image_url, options, points,
              order_index, created_at, updated_at)
  ON public.quiz_questions TO authenticated;

GRANT SELECT (id, quiz_id, question_text, image_url, options, points,
              order_index, created_at, updated_at)
  ON public.quiz_questions TO anon;

-- Full question rows for the quiz owner / admins (question builder).
CREATE OR REPLACE FUNCTION public.get_quiz_questions_editor(p_quiz_id uuid)
RETURNS SETOF public.quiz_questions
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_uid uuid := auth.uid();
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'Forbidden' USING ERRCODE = '42501';
  END IF;
  IF NOT (public.is_admin(v_uid) OR EXISTS (
    SELECT 1 FROM public.quizzes q
    WHERE q.id = p_quiz_id AND (q.user_id = v_uid OR q.created_by = v_uid)
  )) THEN
    RAISE EXCEPTION 'Forbidden' USING ERRCODE = '42501';
  END IF;
  RETURN QUERY
    SELECT * FROM public.quiz_questions
    WHERE quiz_id = p_quiz_id
    ORDER BY order_index;
END;
$$;

-- Full question rows (incl. answer keys) for post-submission review.
-- Allowed for: quiz owner, admins, or a student who has a FINISHED
-- attempt AND the quiz actually exposes answers to students.
CREATE OR REPLACE FUNCTION public.get_quiz_questions_with_answers(p_quiz_id uuid)
RETURNS SETOF public.quiz_questions
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_uid uuid := auth.uid();
  v_ok boolean;
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'Forbidden' USING ERRCODE = '42501';
  END IF;

  SELECT (
    q.user_id = v_uid
    OR q.created_by = v_uid
    OR public.is_admin(v_uid)
    OR (
      EXISTS (
        SELECT 1 FROM public.quiz_attempts a
        WHERE a.quiz_id = q.id AND a.user_id = v_uid AND a.finished_at IS NOT NULL
      )
      AND (
        COALESCE(q.show_answers, false)
        OR COALESCE(q.results_released, false)
        OR COALESCE(q.show_full_answers, false)
      )
    )
  ) INTO v_ok
  FROM public.quizzes q
  WHERE q.id = p_quiz_id;

  IF v_ok IS NOT TRUE THEN
    RAISE EXCEPTION 'Forbidden' USING ERRCODE = '42501';
  END IF;

  RETURN QUERY
    SELECT * FROM public.quiz_questions
    WHERE quiz_id = p_quiz_id
    ORDER BY order_index;
END;
$$;

-- Any authenticated user may notify ADMINS ONLY (appeal/summary
-- submissions etc.). Recipients are fixed server-side to the admins
-- table - callers cannot target arbitrary users.
CREATE OR REPLACE FUNCTION public.notify_admins(
  p_title text,
  p_message text,
  p_type text DEFAULT 'system',
  p_related_content_type text DEFAULT NULL,
  p_related_content_id text DEFAULT NULL,
  p_sender_id uuid DEFAULT NULL,
  p_sender_name text DEFAULT NULL
)
RETURNS integer
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_admin_id uuid;
  v_email text;
  v_count integer := 0;
BEGIN
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'Forbidden' USING ERRCODE = '42501';
  END IF;

  FOR v_admin_id IN SELECT a.user_id FROM public.admins a LOOP
    SELECT email INTO v_email FROM auth.users u WHERE u.id = v_admin_id;
    IF v_email IS NOT NULL THEN
      INSERT INTO public.notifications (
        user_id, user_email, title, message, type, priority,
        related_content_type, related_content_id,
        sender_id, sender_name
      ) VALUES (
        v_admin_id, v_email, p_title, p_message, p_type, 'normal',
        p_related_content_type, p_related_content_id,
        COALESCE(p_sender_id, auth.uid()), p_sender_name
      );
      v_count := v_count + 1;
    END IF;
  END LOOP;

  RETURN v_count;
END;
$$;

-- Answer review for the student's own recorded mistakes.
-- Each returned question must map to a student_mistakes row owned
-- by the caller (admins bypass).
CREATE OR REPLACE FUNCTION public.get_mistake_review_questions(p_question_ids uuid[])
RETURNS SETOF public.quiz_questions
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'Forbidden' USING ERRCODE = '42501';
  END IF;
  RETURN QUERY
    SELECT qq.*
    FROM public.quiz_questions qq
    WHERE qq.id = ANY (p_question_ids)
      AND (
        public.is_admin(auth.uid())
        OR EXISTS (
          SELECT 1 FROM public.student_mistakes sm
          WHERE sm.question_id = qq.id AND sm.user_id = auth.uid()
        )
      )
    ORDER BY qq.order_index;
END;
$$;
