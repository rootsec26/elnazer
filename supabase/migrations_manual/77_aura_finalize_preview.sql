-- =====================================================================
-- Migration 77: aura_finalize_verdict v2 (preview-safe award)
--
-- Changes vs migration 75 version:
--   a) badge name + points_reward are READ from public.badges (no
--      hardcoded 'Conditionals Master' in the activity description)
--   b) badge/points are awarded ONLY when the lesson is_approved=true.
--      For draft lessons (admin preview) the verdict is still saved and
--      the session completed, but badge_newly_awarded=false and the
--      return jsonb includes "preview": true.
--   c) everything else unchanged.
--
-- CREATE OR REPLACE — no table/column changes. Applied after 75+76.
-- =====================================================================

CREATE OR REPLACE FUNCTION public.aura_finalize_verdict(
    p_session_id uuid,
    p_user_id uuid,
    p_scores jsonb,
    p_overall numeric,
    p_badge_awarded boolean,
    p_feedback jsonb,
    p_unresolved_critical jsonb
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public', 'pg_temp'
AS $function$
DECLARE
    v_session public.aura_sessions%ROWTYPE;
    v_existing public.aura_verdicts%ROWTYPE;
    v_verdict_id uuid;
    v_badge_newly boolean := false;
    v_badge_id uuid;
    v_badge_name text;
    v_points int;
    v_lesson_approved boolean;
    v_preview boolean;
BEGIN
    -- Lock the session row for the whole transaction
    SELECT * INTO v_session
    FROM public.aura_sessions
    WHERE id = p_session_id
    FOR UPDATE;

    IF NOT FOUND THEN
        RETURN jsonb_build_object('error', 'session_not_found');
    END IF;
    IF v_session.user_id <> p_user_id THEN
        RETURN jsonb_build_object('error', 'forbidden');
    END IF;

    -- Lesson approval state drives both the award gate and the
    -- "preview" flag returned to the client.
    SELECT s.is_approved INTO v_lesson_approved
    FROM public.aura_lesson_specs s
    WHERE s.id = v_session.lesson_id;
    v_preview := NOT COALESCE(v_lesson_approved, false);

    -- Idempotent: a verdict already exists -> return it, award nothing
    SELECT * INTO v_existing
    FROM public.aura_verdicts
    WHERE session_id = p_session_id;

    IF FOUND THEN
        RETURN jsonb_build_object(
            'verdict_id', v_existing.id,
            'badge_newly_awarded', false,
            'already_existed', true,
            'preview', v_preview
        );
    END IF;

    IF v_session.status <> 'awaiting_verdict' THEN
        RETURN jsonb_build_object('error', 'invalid_status', 'status', v_session.status);
    END IF;

    INSERT INTO public.aura_verdicts (
        session_id, user_id, lesson_id, scores, overall,
        badge_awarded, feedback, unresolved_critical
    ) VALUES (
        p_session_id, p_user_id, v_session.lesson_id, p_scores, p_overall,
        p_badge_awarded, p_feedback, p_unresolved_critical
    )
    RETURNING id INTO v_verdict_id;

    -- Award path: code decided badge_awarded AND the lesson is APPROVED
    -- (draft/preview sessions never award). student_badges
    -- UNIQUE(student_id,badge_id) guarantees once-per-user-ever;
    -- gamification_activity row is only written when the badge insert
    -- actually inserted a row.
    IF p_badge_awarded AND NOT v_preview THEN
        SELECT badge_id INTO v_badge_id
        FROM public.aura_lesson_specs
        WHERE id = v_session.lesson_id;

        IF v_badge_id IS NOT NULL THEN
            INSERT INTO public.student_badges (student_id, badge_id, earned_at, notified)
            VALUES (p_user_id, v_badge_id, now(), false)
            ON CONFLICT (student_id, badge_id) DO NOTHING
            RETURNING badge_id INTO v_badge_id;

            IF FOUND THEN
                SELECT name, points_reward INTO v_badge_name, v_points
                FROM public.badges WHERE id = v_badge_id;

                INSERT INTO public.gamification_activity
                    (student_id, activity_type, description, points_change, metadata)
                VALUES (
                    p_user_id,
                    'badge_earned',
                    'Earned badge: ' || COALESCE(v_badge_name, 'Aura Lesson'),
                    COALESCE(v_points, 0),
                    jsonb_build_object('badge_id', v_badge_id, 'source', 'aura_verdict')
                );
                v_badge_newly := true;
            END IF;
        END IF;
    END IF;

    UPDATE public.aura_sessions
    SET status = 'completed', updated_at = now()
    WHERE id = p_session_id;

    RETURN jsonb_build_object(
        'verdict_id', v_verdict_id,
        'badge_newly_awarded', v_badge_newly,
        'already_existed', false,
        'preview', v_preview
    );
END;
$function$;

-- Grants unchanged: service_role only
REVOKE ALL ON FUNCTION public.aura_finalize_verdict(uuid, uuid, jsonb, numeric, boolean, jsonb, jsonb)
    FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.aura_finalize_verdict(uuid, uuid, jsonb, numeric, boolean, jsonb, jsonb)
    TO service_role;
