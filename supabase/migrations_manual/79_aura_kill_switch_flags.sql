-- =====================================================================
-- Migration 79: AuraAI kill switch + abuse flags + review gate + analytics
--
-- ADDITIVE on our own aura_* tables + ONE new column set on
-- aura_lesson_specs (our table). Does NOT touch existing platform tables.
--
-- Rollback (in footer).
-- =====================================================================

-- 1) Kill switch / global settings (single row, id must be true) -------
CREATE TABLE IF NOT EXISTS public.aura_settings (
    id boolean PRIMARY KEY DEFAULT true CHECK (id),
    enabled boolean NOT NULL DEFAULT true,
    global_daily_ai_calls_cap integer NOT NULL DEFAULT 1500,
    voice_enabled boolean NOT NULL DEFAULT true,
    updated_by uuid,
    updated_at timestamptz NOT NULL DEFAULT now()
);

INSERT INTO public.aura_settings (id, enabled, global_daily_ai_calls_cap, voice_enabled)
VALUES (true, true, 1500, true)
ON CONFLICT (id) DO NOTHING;

ALTER TABLE public.aura_settings ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.aura_settings FROM PUBLIC, anon, authenticated;
-- No client access at all: edge function uses service role; admins use RPCs.

-- 2) AI call counter (one row per Gemini attempt, for the global cap) ---
CREATE TABLE IF NOT EXISTS public.aura_ai_calls (
    id uuid PRIMARY KEY DEFAULT uuid_generate_v4(),
    user_id uuid,
    kind text NOT NULL DEFAULT 'chat',   -- chat | verdict | transcribe | generate
    created_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.aura_ai_calls ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.aura_ai_calls FROM PUBLIC, anon, authenticated;
CREATE INDEX IF NOT EXISTS aura_ai_calls_created_idx ON public.aura_ai_calls (created_at);

-- 3) Abuse flags --------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.aura_flags (
    id uuid PRIMARY KEY DEFAULT uuid_generate_v4(),
    session_id uuid REFERENCES public.aura_sessions(id) ON DELETE SET NULL,
    user_id uuid,
    flag_type text NOT NULL CHECK (flag_type IN
        ('spec_leak','copy_paste','injection_attempt','gibberish','rate_abuse')),
    details jsonb NOT NULL DEFAULT '{}'::jsonb,
    reviewed_by uuid,
    reviewed_at timestamptz,
    created_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.aura_flags ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.aura_flags FROM PUBLIC, anon, authenticated;
CREATE INDEX IF NOT EXISTS aura_flags_user_created_idx ON public.aura_flags (user_id, created_at);

-- 4) Auto-pause (5+ abuse flags/24h -> 24h pause; admin can lift) --------
CREATE TABLE IF NOT EXISTS public.aura_user_pauses (
    user_id uuid PRIMARY KEY,
    paused_until timestamptz NOT NULL,
    reason text NOT NULL DEFAULT 'auto_abuse',
    created_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.aura_user_pauses ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.aura_user_pauses FROM PUBLIC, anon, authenticated;

-- 5) Lesson spec review columns (our table only) -------------------------
ALTER TABLE public.aura_lesson_specs
    ADD COLUMN IF NOT EXISTS source text NOT NULL DEFAULT 'manual'
        CHECK (source IN ('manual','manual_seed','ai_generated')),
    ADD COLUMN IF NOT EXISTS reviewed_by uuid,
    ADD COLUMN IF NOT EXISTS reviewed_at timestamptz,
    ADD COLUMN IF NOT EXISTS review_notes text;

-- Backfill: the Conditionals seed predates 'source' -> mark manual_seed
UPDATE public.aura_lesson_specs SET source = 'manual_seed' WHERE source = 'manual';

-- 6) Approve RPC v2: ai_generated lessons REQUIRE a teacher-review tick --
DROP FUNCTION IF EXISTS public.aura_admin_set_lesson_approved(uuid, boolean);

CREATE FUNCTION public.aura_admin_set_lesson_approved(
    p_lesson_id uuid,
    p_approved boolean,
    p_teacher_reviewed boolean DEFAULT false
)
RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER
SET search_path TO 'public', 'pg_temp'
AS $function$
DECLARE
    v_lesson public.aura_lesson_specs%ROWTYPE;
BEGIN
    IF NOT public.aura_admin_is_editor() THEN
        RAISE EXCEPTION 'forbidden';
    END IF;

    SELECT * INTO v_lesson FROM public.aura_lesson_specs WHERE id = p_lesson_id;
    IF NOT FOUND THEN
        RETURN jsonb_build_object('error', 'not_found');
    END IF;

    -- AI-generated drafts may only be approved after a qualified teacher
    -- ticks the review checkbox; the tick records reviewer + timestamp.
    IF p_approved AND v_lesson.source = 'ai_generated' THEN
        IF NOT p_teacher_reviewed THEN
            RETURN jsonb_build_object('error', 'teacher_review_required');
        END IF;
        UPDATE public.aura_lesson_specs
        SET reviewed_by = auth.uid(), reviewed_at = now(), updated_at = now()
        WHERE id = p_lesson_id;
    END IF;

    UPDATE public.aura_lesson_specs
    SET is_approved = p_approved, updated_at = now()
    WHERE id = p_lesson_id;

    IF v_lesson.badge_id IS NOT NULL THEN
        UPDATE public.badges SET is_active = p_approved WHERE id = v_lesson.badge_id;
    END IF;

    RETURN jsonb_build_object('ok', true, 'is_approved', p_approved,
        'badge_synced', v_lesson.badge_id IS NOT NULL);
END;
$function$;

REVOKE ALL ON FUNCTION public.aura_admin_set_lesson_approved(uuid, boolean, boolean) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.aura_admin_set_lesson_approved(uuid, boolean, boolean) TO authenticated;

-- 7) Settings RPCs --------------------------------------------------------
CREATE OR REPLACE FUNCTION public.aura_admin_get_settings()
RETURNS jsonb
LANGUAGE plpgsql STABLE SECURITY DEFINER
SET search_path TO 'public', 'pg_temp'
AS $function$
DECLARE v_row public.aura_settings%ROWTYPE;
BEGIN
    IF NOT public.aura_admin_is_editor() THEN RAISE EXCEPTION 'forbidden'; END IF;
    SELECT * INTO v_row FROM public.aura_settings WHERE id = true;
    RETURN to_jsonb(v_row);
END;
$function$;

REVOKE ALL ON FUNCTION public.aura_admin_get_settings() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.aura_admin_get_settings() TO authenticated;

CREATE OR REPLACE FUNCTION public.aura_admin_set_settings(
    p_enabled boolean,
    p_global_daily_ai_calls_cap integer,
    p_voice_enabled boolean
)
RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER
SET search_path TO 'public', 'pg_temp'
AS $function$
BEGIN
    IF NOT public.aura_admin_is_editor() THEN RAISE EXCEPTION 'forbidden'; END IF;
    IF p_global_daily_ai_calls_cap IS NULL OR p_global_daily_ai_calls_cap < 1 OR p_global_daily_ai_calls_cap > 100000 THEN
        RETURN jsonb_build_object('error', 'invalid_cap');
    END IF;
    UPDATE public.aura_settings
    SET enabled = p_enabled,
        global_daily_ai_calls_cap = p_global_daily_ai_calls_cap,
        voice_enabled = p_voice_enabled,
        updated_by = auth.uid(),
        updated_at = now()
    WHERE id = true;
    RETURN jsonb_build_object('ok', true);
END;
$function$;

REVOKE ALL ON FUNCTION public.aura_admin_set_settings(boolean, integer, boolean) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.aura_admin_set_settings(boolean, integer, boolean) TO authenticated;

-- 8) Flags list + review + pause lift ------------------------------------
CREATE OR REPLACE FUNCTION public.aura_admin_list_flags(
    p_type text DEFAULT NULL,
    p_limit int DEFAULT 100
)
RETURNS TABLE(
    id uuid, flag_type text, user_short text, session_id uuid,
    details jsonb, reviewed boolean, created_at timestamptz
)
LANGUAGE plpgsql STABLE SECURITY DEFINER
SET search_path TO 'public', 'pg_temp'
AS $function$
BEGIN
    IF NOT public.aura_admin_is_editor() THEN RAISE EXCEPTION 'forbidden'; END IF;
    RETURN QUERY
    SELECT f.id, f.flag_type, left(f.user_id::text, 8), f.session_id,
           f.details, (f.reviewed_at IS NOT NULL), f.created_at
    FROM public.aura_flags f
    WHERE p_type IS NULL OR f.flag_type = p_type
    ORDER BY f.created_at DESC
    LIMIT LEAST(GREATEST(COALESCE(p_limit, 100), 1), 500);
END;
$function$;

REVOKE ALL ON FUNCTION public.aura_admin_list_flags(text, int) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.aura_admin_list_flags(text, int) TO authenticated;

CREATE OR REPLACE FUNCTION public.aura_admin_review_flag(p_flag_id uuid)
RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER
SET search_path TO 'public', 'pg_temp'
AS $function$
BEGIN
    IF NOT public.aura_admin_is_editor() THEN RAISE EXCEPTION 'forbidden'; END IF;
    UPDATE public.aura_flags
    SET reviewed_by = auth.uid(), reviewed_at = now()
    WHERE id = p_flag_id;
    IF NOT FOUND THEN RETURN jsonb_build_object('error', 'not_found'); END IF;
    RETURN jsonb_build_object('ok', true);
END;
$function$;

REVOKE ALL ON FUNCTION public.aura_admin_review_flag(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.aura_admin_review_flag(uuid) TO authenticated;

CREATE OR REPLACE FUNCTION public.aura_admin_list_pauses()
RETURNS TABLE(user_short text, paused_until timestamptz, reason text, created_at timestamptz)
LANGUAGE plpgsql STABLE SECURITY DEFINER
SET search_path TO 'public', 'pg_temp'
AS $function$
BEGIN
    IF NOT public.aura_admin_is_editor() THEN RAISE EXCEPTION 'forbidden'; END IF;
    RETURN QUERY
    SELECT left(p.user_id::text, 8), p.paused_until, p.reason, p.created_at
    FROM public.aura_user_pauses p
    WHERE p.paused_until > now()
    ORDER BY p.paused_until DESC;
END;
$function$;

REVOKE ALL ON FUNCTION public.aura_admin_list_pauses() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.aura_admin_list_pauses() TO authenticated;

CREATE OR REPLACE FUNCTION public.aura_admin_lift_pause(p_user_id uuid)
RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER
SET search_path TO 'public', 'pg_temp'
AS $function$
BEGIN
    IF NOT public.aura_admin_is_editor() THEN RAISE EXCEPTION 'forbidden'; END IF;
    DELETE FROM public.aura_user_pauses WHERE user_id = p_user_id;
    RETURN jsonb_build_object('ok', true);
END;
$function$;

REVOKE ALL ON FUNCTION public.aura_admin_lift_pause(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.aura_admin_lift_pause(uuid) TO authenticated;

-- 9) Admin analytics (aggregates, no emails) ------------------------------
CREATE OR REPLACE FUNCTION public.aura_admin_analytics()
RETURNS jsonb
LANGUAGE plpgsql STABLE SECURITY DEFINER
SET search_path TO 'public', 'pg_temp'
AS $function$
DECLARE v_result jsonb;
BEGIN
    IF NOT public.aura_admin_is_editor() THEN RAISE EXCEPTION 'forbidden'; END IF;

    WITH per_lesson AS (
        SELECT l.id AS lesson_id, l.title,
               count(DISTINCT s.id) AS sessions_started,
               count(v.id) AS verdicts,
               COALESCE(avg(s.round_count), 0)::numeric(10,2) AS avg_rounds,
               COALESCE(avg(v.overall), 0)::numeric(10,2) AS avg_overall,
               count(*) FILTER (WHERE v.badge_awarded) AS badges_awarded
        FROM public.aura_lesson_specs l
        LEFT JOIN public.aura_sessions s ON s.lesson_id = l.id
        LEFT JOIN public.aura_verdicts v ON v.session_id = s.id
        GROUP BY l.id, l.title
    ),
    scores AS (
        SELECT v.lesson_id,
               avg((v.scores->>'accuracy')::numeric) AS accuracy,
               avg((v.scores->>'simplicity')::numeric) AS simplicity,
               avg((v.scores->>'defense')::numeric) AS defense,
               avg((v.scores->>'examples')::numeric) AS examples,
               avg((v.scores->>'language_quality')::numeric) AS language_quality
        FROM public.aura_verdicts v GROUP BY v.lesson_id
    ),
    crit AS (
        SELECT s.lesson_id, t.analysis->'claims' AS claims
        FROM public.aura_turn_analysis t
        JOIN public.aura_sessions s ON s.id = t.session_id
    ),
    claim_rows AS (
        SELECT c.lesson_id, cl->>'related_rule' AS rule_label,
               cl->>'text' AS claim_text, cl->>'severity' AS severity, cl->>'status' AS status
        FROM crit c, jsonb_array_elements(c.claims) cl
        WHERE cl->>'status' = 'wrong' AND cl->>'severity' = 'critical'
    ),
    top_rules AS (
        SELECT lesson_id, rule_label, count(*) AS cnt
        FROM claim_rows GROUP BY lesson_id, rule_label
    )
    SELECT jsonb_build_object(
        'lessons', COALESCE((
            SELECT jsonb_agg(jsonb_build_object(
                'lesson_id', pl.lesson_id, 'title', pl.title,
                'sessions_started', pl.sessions_started, 'verdicts', pl.verdicts,
                'completion_rate', CASE WHEN pl.sessions_started > 0
                    THEN round(pl.verdicts::numeric / pl.sessions_started, 3) ELSE 0 END,
                'avg_rounds', pl.avg_rounds, 'avg_overall', pl.avg_overall,
                'badge_award_rate', CASE WHEN pl.verdicts > 0
                    THEN round(pl.badges_awarded::numeric / pl.verdicts, 3) ELSE 0 END,
                'avg_scores', (SELECT jsonb_build_object(
                    'accuracy', round(sc.accuracy,1), 'simplicity', round(sc.simplicity,1),
                    'defense', round(sc.defense,1), 'examples', round(sc.examples,1),
                    'language_quality', round(sc.language_quality,1))
                    FROM scores sc WHERE sc.lesson_id = pl.lesson_id),
                'top_critical_rules', COALESCE((
                    SELECT jsonb_agg(jsonb_build_object('rule', tr.rule_label, 'count', tr.cnt)
                                     ORDER BY tr.cnt DESC)
                    FROM (SELECT * FROM top_rules x WHERE x.lesson_id = pl.lesson_id
                          ORDER BY x.cnt DESC LIMIT 5) tr), '[]'::jsonb)
            ) ORDER BY pl.title)
            FROM per_lesson pl
        ), '[]'::jsonb)
    ) INTO v_result;
    RETURN v_result;
END;
$function$;

REVOKE ALL ON FUNCTION public.aura_admin_analytics() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.aura_admin_analytics() TO authenticated;

-- Rollback:
--   DROP FUNCTION IF EXISTS public.aura_admin_analytics();
--   DROP FUNCTION IF EXISTS public.aura_admin_lift_pause(uuid);
--   DROP FUNCTION IF EXISTS public.aura_admin_list_pauses();
--   DROP FUNCTION IF EXISTS public.aura_admin_review_flag(uuid);
--   DROP FUNCTION IF EXISTS public.aura_admin_list_flags(text, int);
--   DROP FUNCTION IF EXISTS public.aura_admin_set_settings(boolean, integer, boolean);
--   DROP FUNCTION IF EXISTS public.aura_admin_get_settings();
--   DROP FUNCTION IF EXISTS public.aura_admin_set_lesson_approved(uuid, boolean, boolean);
--   ALTER TABLE public.aura_lesson_specs
--       DROP COLUMN IF EXISTS source, DROP COLUMN IF EXISTS reviewed_by,
--       DROP COLUMN IF EXISTS reviewed_at, DROP COLUMN IF EXISTS review_notes;
--   DROP TABLE IF EXISTS public.aura_user_pauses;
--   DROP TABLE IF EXISTS public.aura_flags;
--   DROP TABLE IF EXISTS public.aura_ai_calls;
--   DROP TABLE IF EXISTS public.aura_settings;
--   -- then re-apply migration 78 to restore the 2-arg approve RPC.
