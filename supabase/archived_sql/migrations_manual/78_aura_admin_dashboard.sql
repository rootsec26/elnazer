-- =====================================================================
-- Migration 78: AuraAI admin dashboard RPCs (Phase 3a)
--
-- Admin-only (ACTIVE super_admin/admin) SECURITY DEFINER read/approve
-- functions for the AdminDashboard "AuraAI" tab. Students get 'forbidden'.
-- aura_admin_set_lesson_approved also syncs the linked badge's is_active
-- in the SAME transaction.
-- =====================================================================

-- Shared editor check (active super_admin/admin only)
CREATE OR REPLACE FUNCTION public.aura_admin_is_editor()
RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER
SET search_path TO 'public', 'pg_temp'
AS $function$
    SELECT EXISTS (
        SELECT 1 FROM public.admins a
        WHERE a.user_id = auth.uid()
          AND a.role IN ('super_admin', 'admin')
          AND a.is_active = true
    )
$function$;

REVOKE ALL ON FUNCTION public.aura_admin_is_editor() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.aura_admin_is_editor() TO authenticated;

-- 1) Lessons overview: spec + badge + usage counts ----------------------
CREATE OR REPLACE FUNCTION public.aura_admin_list_lessons()
RETURNS TABLE(
    id uuid, title text, level text, is_approved boolean,
    badge_id uuid, badge_name text,
    sessions_count bigint, verdicts_count bigint
)
LANGUAGE plpgsql STABLE SECURITY DEFINER
SET search_path TO 'public', 'pg_temp'
AS $function$
BEGIN
    IF NOT public.aura_admin_is_editor() THEN
        RAISE EXCEPTION 'forbidden';
    END IF;
    RETURN QUERY
    SELECT s.id, s.title, s.level, s.is_approved,
           s.badge_id, b.name,
           (SELECT count(*) FROM public.aura_sessions se WHERE se.lesson_id = s.id),
           (SELECT count(*) FROM public.aura_verdicts v WHERE v.lesson_id = s.id)
    FROM public.aura_lesson_specs s
    LEFT JOIN public.badges b ON b.id = s.badge_id
    ORDER BY s.created_at;
END;
$function$;

REVOKE ALL ON FUNCTION public.aura_admin_list_lessons() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.aura_admin_list_lessons() TO authenticated;

-- 2) Full spec row for the editor --------------------------------------
CREATE OR REPLACE FUNCTION public.aura_admin_get_lesson(p_lesson_id uuid)
RETURNS jsonb
LANGUAGE plpgsql STABLE SECURITY DEFINER
SET search_path TO 'public', 'pg_temp'
AS $function$
DECLARE v_row public.aura_lesson_specs%ROWTYPE;
BEGIN
    IF NOT public.aura_admin_is_editor() THEN
        RAISE EXCEPTION 'forbidden';
    END IF;
    SELECT * INTO v_row FROM public.aura_lesson_specs WHERE id = p_lesson_id;
    IF NOT FOUND THEN RETURN jsonb_build_object('error', 'not_found'); END IF;
    RETURN to_jsonb(v_row);
END;
$function$;

REVOKE ALL ON FUNCTION public.aura_admin_get_lesson(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.aura_admin_get_lesson(uuid) TO authenticated;

-- 3) Approve / unapprove + badge sync, atomically -----------------------
CREATE OR REPLACE FUNCTION public.aura_admin_set_lesson_approved(
    p_lesson_id uuid,
    p_approved boolean
)
RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER
SET search_path TO 'public', 'pg_temp'
AS $function$
DECLARE
    v_approved boolean;
    v_badge uuid;
BEGIN
    IF NOT public.aura_admin_is_editor() THEN
        RAISE EXCEPTION 'forbidden';
    END IF;

    UPDATE public.aura_lesson_specs
    SET is_approved = p_approved, updated_at = now()
    WHERE id = p_lesson_id
    RETURNING is_approved, badge_id INTO v_approved, v_badge;

    IF NOT FOUND THEN
        RETURN jsonb_build_object('error', 'not_found');
    END IF;

    -- Approving activates the lesson's badge; unapproving deactivates it.
    IF v_badge IS NOT NULL THEN
        UPDATE public.badges SET is_active = p_approved WHERE id = v_badge;
    END IF;

    RETURN jsonb_build_object(
        'ok', true,
        'is_approved', v_approved,
        'badge_synced', v_badge IS NOT NULL
    );
END;
$function$;

REVOKE ALL ON FUNCTION public.aura_admin_set_lesson_approved(uuid, boolean) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.aura_admin_set_lesson_approved(uuid, boolean) TO authenticated;

-- 4) Recent sessions (read-only, user shown as short id — no email) ------
CREATE OR REPLACE FUNCTION public.aura_admin_list_sessions(p_limit int DEFAULT 50)
RETURNS TABLE(
    session_id uuid, user_short text, lesson_title text,
    status text, round_count int, created_at timestamptz,
    overall numeric, badge_awarded boolean
)
LANGUAGE plpgsql STABLE SECURITY DEFINER
SET search_path TO 'public', 'pg_temp'
AS $function$
BEGIN
    IF NOT public.aura_admin_is_editor() THEN
        RAISE EXCEPTION 'forbidden';
    END IF;
    RETURN QUERY
    SELECT s.id,
           left(s.user_id::text, 8) AS user_short,
           l.title, s.status, s.round_count, s.created_at,
           v.overall, COALESCE(v.badge_awarded, false)
    FROM public.aura_sessions s
    JOIN public.aura_lesson_specs l ON l.id = s.lesson_id
    LEFT JOIN public.aura_verdicts v ON v.session_id = s.id
    ORDER BY s.created_at DESC
    LIMIT LEAST(GREATEST(COALESCE(p_limit, 50), 1), 200);
END;
$function$;

REVOKE ALL ON FUNCTION public.aura_admin_list_sessions(int) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.aura_admin_list_sessions(int) TO authenticated;

-- 5) Usage panel --------------------------------------------------------
CREATE OR REPLACE FUNCTION public.aura_admin_usage()
RETURNS jsonb
LANGUAGE plpgsql STABLE SECURITY DEFINER
SET search_path TO 'public', 'pg_temp'
AS $function$
DECLARE v_result jsonb;
BEGIN
    IF NOT public.aura_admin_is_editor() THEN
        RAISE EXCEPTION 'forbidden';
    END IF;
    SELECT jsonb_build_object(
        'messages_24h', (SELECT count(*) FROM public.aura_messages
                          WHERE created_at >= now() - interval '24 hours'),
        'verdicts_24h',  (SELECT count(*) FROM public.aura_verdicts
                          WHERE created_at >= now() - interval '24 hours'),
        'verdicts_total',(SELECT count(*) FROM public.aura_verdicts),
        'sessions_total',(SELECT count(*) FROM public.aura_sessions),
        'active_sessions',(SELECT count(*) FROM public.aura_sessions
                            WHERE status IN ('active','awaiting_verdict'))
    ) INTO v_result;
    RETURN v_result;
END;
$function$;

REVOKE ALL ON FUNCTION public.aura_admin_usage() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.aura_admin_usage() TO authenticated;

-- Rollback:
--   DROP FUNCTION IF EXISTS public.aura_admin_usage();
--   DROP FUNCTION IF EXISTS public.aura_admin_list_sessions(int);
--   DROP FUNCTION IF EXISTS public.aura_admin_set_lesson_approved(uuid, boolean);
--   DROP FUNCTION IF EXISTS public.aura_admin_get_lesson(uuid);
--   DROP FUNCTION IF EXISTS public.aura_admin_list_lessons();
--   DROP FUNCTION IF EXISTS public.aura_admin_is_editor();
