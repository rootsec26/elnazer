-- =====================================================================
-- Migration 75: AuraAI verdicts + lesson badge (Phase 2) — REVISED
--
-- ADDITIVE ONLY. Does NOT touch check_and_award_badges or alter any
-- existing table's structure except ONE nullable column on our own
-- aura_lesson_specs (badge_id).
--
-- Award path (atomic, inside aura_finalize_verdict):
--   student_badges INSERT ... ON CONFLICT (student_id,badge_id) DO NOTHING
--   + gamification_activity 'badge_earned' row with badges.points_reward
--   -- exactly mirrors check_and_award_badges. profiles.points is NOT
--   updated by the existing system either, so we don't either.
--
-- NOT APPLIED — show first, apply on approval.
-- =====================================================================

-- 1) Verdicts ---------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.aura_verdicts (
    id uuid PRIMARY KEY DEFAULT uuid_generate_v4(),
    session_id uuid NOT NULL UNIQUE REFERENCES public.aura_sessions(id) ON DELETE CASCADE,
    user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    lesson_id uuid NOT NULL REFERENCES public.aura_lesson_specs(id),
    scores jsonb NOT NULL DEFAULT '{}'::jsonb,
    overall numeric NOT NULL,
    badge_awarded boolean NOT NULL DEFAULT false,
    feedback jsonb NOT NULL DEFAULT '{}'::jsonb,
    unresolved_critical jsonb NOT NULL DEFAULT '[]'::jsonb,
    created_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.aura_verdicts ENABLE ROW LEVEL SECURITY;

-- Student can read ONLY their own verdicts
CREATE POLICY "aura_verdicts_select_own" ON public.aura_verdicts
    FOR SELECT TO authenticated
    USING (user_id = auth.uid());

-- Ban restriction, same pattern as migration 64
CREATE POLICY "ban_restrict_select_aura_verdicts" ON public.aura_verdicts
    AS RESTRICTIVE FOR SELECT TO authenticated
    USING (NOT public.is_user_banned(auth.uid()) OR public.is_admin(auth.uid()));

-- No client writes at all — the edge function uses service role
REVOKE ALL ON public.aura_verdicts FROM PUBLIC, anon, authenticated;
GRANT SELECT ON public.aura_verdicts TO authenticated;

-- 2) Badge linkage on lesson specs (nullable, our own table) ----------
ALTER TABLE public.aura_lesson_specs
    ADD COLUMN IF NOT EXISTS badge_id uuid REFERENCES public.badges(id);

-- 3) The Aura lesson badge — INSERT only.
--    badges.category CHECK allows only: achievement|streak|quiz|
--    participation|special -> 'special' is the closest fit.
--    criteria_type 'aura_verdict' matches NO branch in
--    check_and_award_badges' CASE (no ELSE), so it can never be
--    auto-awarded or double-awarded there.
--    is_active=false until teacher approval of the lesson content.
INSERT INTO public.badges (
    id, name, description, icon, color, rarity, category,
    criteria_type, criteria_value, points_reward, is_active
) VALUES (
    '5f0c2a8e-9b1d-4e7f-a3c6-2d8e9f1b4a5c',
    'Conditionals Master',
    'Earned by completing an AuraAI verdict session on Conditionals: Type 1 vs Type 2 with an overall score of 80+ and no unresolved critical errors.',
    '✨', 'gold', 'rare', 'special',
    'aura_verdict', 1, 500, false
)
ON CONFLICT (name) DO NOTHING;

-- Link the seed lesson to the badge (idempotent)
UPDATE public.aura_lesson_specs
SET badge_id = '5f0c2a8e-9b1d-4e7f-a3c6-2d8e9f1b4a5c', updated_at = now()
WHERE id = '8a937723-b567-4af3-9d37-776d32a7e23d'
  AND badge_id IS NULL;

-- 4) Atomic finalize RPC — called ONLY by the edge function via service
--    role. Locks the session row, enforces awaiting_verdict, inserts the
--    verdict, awards badge+points exactly once, completes the session.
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
    v_points int;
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

    -- Idempotent: a verdict already exists -> return it, award nothing
    SELECT * INTO v_existing
    FROM public.aura_verdicts
    WHERE session_id = p_session_id;

    IF FOUND THEN
        RETURN jsonb_build_object(
            'verdict_id', v_existing.id,
            'badge_newly_awarded', false,
            'already_existed', true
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

    -- Award path: only when code decided badge_awarded AND the lesson
    -- has a linked badge. student_badges UNIQUE(student_id,badge_id)
    -- guarantees once-per-user-ever; gamification_activity row is only
    -- written when the badge insert actually inserted a row.
    IF p_badge_awarded THEN
        SELECT badge_id INTO v_badge_id
        FROM public.aura_lesson_specs
        WHERE id = v_session.lesson_id;

        IF v_badge_id IS NOT NULL THEN
            INSERT INTO public.student_badges (student_id, badge_id, earned_at, notified)
            VALUES (p_user_id, v_badge_id, now(), false)
            ON CONFLICT (student_id, badge_id) DO NOTHING
            RETURNING badge_id INTO v_badge_id;

            IF FOUND THEN
                SELECT points_reward INTO v_points
                FROM public.badges WHERE id = v_badge_id;

                INSERT INTO public.gamification_activity
                    (student_id, activity_type, description, points_change, metadata)
                VALUES (
                    p_user_id,
                    'badge_earned',
                    'Earned badge: Conditionals Master',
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
        'already_existed', false
    );
END;
$function$;

-- Service role only — students must never call this directly
REVOKE ALL ON FUNCTION public.aura_finalize_verdict(uuid, uuid, jsonb, numeric, boolean, jsonb, jsonb)
    FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.aura_finalize_verdict(uuid, uuid, jsonb, numeric, boolean, jsonb, jsonb)
    TO service_role;

-- Rollback:
--   DROP FUNCTION IF EXISTS public.aura_finalize_verdict(uuid, uuid, jsonb, numeric, boolean, jsonb, jsonb);
--   ALTER TABLE public.aura_lesson_specs DROP COLUMN IF EXISTS badge_id;
--   DELETE FROM public.badges WHERE id = '5f0c2a8e-9b1d-4e7f-a3c6-2d8e9f1b4a5c';
--   DROP TABLE IF EXISTS public.aura_verdicts;
--
-- Activation (run ONLY after teacher approves lesson + badge):
--   UPDATE public.badges SET is_active = true
--   WHERE id = '5f0c2a8e-9b1d-4e7f-a3c6-2d8e9f1b4a5c';
--   UPDATE public.aura_lesson_specs SET is_approved = true, updated_at = now()
--   WHERE id = '8a937723-b567-4af3-9d37-776d32a7e23d';
