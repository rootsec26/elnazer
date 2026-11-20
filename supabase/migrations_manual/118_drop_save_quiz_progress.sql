-- 118: drop unused/broken save_quiz_progress functions
-- Both are unreferenced (src, edge functions, other functions, triggers, views).
-- save_quiz_progress__internal references nonexistent column quiz_attempts.updated_at
-- and is only called by the public wrapper save_quiz_progress, which is also unused.
--
-- Verified before drop:
--   * supabase/functions/: no references
--   * pg_proc callers (prosrc): none besides each other
--   * pg_trigger: none
--   * pg_views: none
--   * pg_cron: not enabled on this project
--
-- ROLLBACK: full original definitions are preserved in the comment block below.

BEGIN;

DROP FUNCTION IF EXISTS public.save_quiz_progress__internal(uuid, uuid, jsonb, integer, integer[]);
DROP FUNCTION IF EXISTS public.save_quiz_progress(uuid, uuid, jsonb, integer, integer[]);

COMMIT;

NOTIFY pgrst, 'reload schema';

-- ============================================================
-- FULL ORIGINAL DEFINITIONS (for rollback)
-- ============================================================

-- CREATE OR REPLACE FUNCTION public.save_quiz_progress(p_quiz_id uuid, p_user_id uuid, p_answers jsonb, p_current_question integer, p_marked_questions integer[])
--  RETURNS uuid
--  LANGUAGE plpgsql
--  SECURITY DEFINER
--  SET search_path TO 'pg_catalog', 'public'
-- AS $function$
-- BEGIN
--     IF auth.role() IS DISTINCT FROM 'service_role'
--        AND p_user_id IS DISTINCT FROM auth.uid()
--        AND NOT public.is_admin(auth.uid()) THEN
--         RAISE EXCEPTION 'forbidden' USING ERRCODE = '42501';
--     END IF;
--     RETURN public.save_quiz_progress__internal(p_quiz_id, p_user_id, p_answers, p_current_question, p_marked_questions);
-- END $function$
--

-- CREATE OR REPLACE FUNCTION public.save_quiz_progress__internal(p_quiz_id uuid, p_user_id uuid, p_answers jsonb, p_current_question integer, p_marked_questions integer[])
--  RETURNS uuid
--  LANGUAGE plpgsql
--  SECURITY DEFINER
--  SET search_path TO 'pg_catalog', 'public'
-- AS $function$
-- DECLARE
--     v_attempt_id UUID;
-- BEGIN
--     -- Try to find an existing in-progress attempt
--     SELECT id INTO v_attempt_id
--     FROM public.quiz_attempts
--     WHERE quiz_id = p_quiz_id
--     AND user_id = p_user_id
--     AND finished_at IS NULL
--     ORDER BY created_at DESC
--     LIMIT 1;
--
--     -- Create new attempt if none exists
--     IF v_attempt_id IS NULL THEN
--         INSERT INTO public.quiz_attempts (quiz_id, user_id, answers, started_at)
--         VALUES (p_quiz_id, p_user_id, p_answers, now())
--         RETURNING id INTO v_attempt_id;
--     ELSE
--         -- Update existing attempt
--         UPDATE public.quiz_attempts
--         SET answers = p_answers,
--             updated_at = now()
--         WHERE id = v_attempt_id;
--     END IF;
--
--     RETURN v_attempt_id;
-- END;
-- $function$
--
-- NOTE: the internal version's UPDATE references quiz_attempts.updated_at,
-- which does not exist in the live schema — it would fail at runtime.
-- Grants before drop (verified via information_schema.routine_privileges;
-- restore if rolling back):
--   save_quiz_progress:           authenticated, service_role, postgres
--   save_quiz_progress__internal: service_role, postgres
