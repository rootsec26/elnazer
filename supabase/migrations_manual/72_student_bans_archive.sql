-- =====================================================================
-- Migration 72: Archive (soft-hide) lifted/expired student bans
--
-- Adds archived_at / archived_by to public.student_bans and two admin
-- RPCs so the admin UI can hide closed ban records from the list
-- without deleting them:
--
--   * admin_archive_student_bans(uuid[]) -> integer
--       Archives the given ban ids. Raises if ANY id is an active ban.
--
--   * admin_archive_all_lifted_bans() -> integer
--       Archives every non-active, not-yet-archived ban.
--
-- Both are SECURITY DEFINER, require is_admin(auth.uid()), refuse to
-- run for non-admins, and log the operation via log_admin_action()
-- (admin_audit_trail + security_events).
--
-- Archived rows keep is_active = false, so is_user_banned(),
-- check_student_ban_status(), ban_student()/lift_ban() and the
-- restrictive RLS policies are unaffected. get_student_violations_summary()
-- still counts archived rows as violations (intended: the violation
-- happened; only the list view hides them).
--
-- NOT APPLIED — apply manually.
-- =====================================================================

-- 1. Columns -------------------------------------------------------------

ALTER TABLE public.student_bans
    ADD COLUMN IF NOT EXISTS archived_at timestamptz,
    ADD COLUMN IF NOT EXISTS archived_by uuid;

COMMENT ON COLUMN public.student_bans.archived_at IS 'When an admin hid this closed ban record from the default list. NULL = visible.';
COMMENT ON COLUMN public.student_bans.archived_by IS 'Admin who archived the record.';

CREATE INDEX IF NOT EXISTS idx_student_bans_archived_at
    ON public.student_bans (archived_at)
    WHERE archived_at IS NOT NULL;

-- 2. admin_archive_student_bans -----------------------------------------

CREATE OR REPLACE FUNCTION public.admin_archive_student_bans(p_ban_ids uuid[])
RETURNS integer
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public', 'pg_temp'
AS $function$
DECLARE
    v_admin_id uuid := auth.uid();
    v_admin_email text;
    v_active_count integer;
    v_archived_count integer;
    v_archived_ids uuid[];
BEGIN
    IF v_admin_id IS NULL OR NOT public.is_admin(v_admin_id) THEN
        RAISE EXCEPTION 'Only admins can archive ban records';
    END IF;

    IF p_ban_ids IS NULL OR array_length(p_ban_ids, 1) IS NULL THEN
        RETURN 0;
    END IF;

    -- Refuse if any requested id is an ACTIVE ban
    SELECT COUNT(*) INTO v_active_count
    FROM public.student_bans sb
    WHERE sb.id = ANY(p_ban_ids)
      AND sb.is_active = true
      AND (COALESCE(sb.expires_at, sb.ban_expires_at) IS NULL
           OR COALESCE(sb.expires_at, sb.ban_expires_at) > now());

    IF v_active_count > 0 THEN
        RAISE EXCEPTION 'Cannot archive active bans: lift the ban first (% active record(s) requested)', v_active_count;
    END IF;

    WITH updated AS (
        UPDATE public.student_bans sb
        SET archived_at = now(),
            archived_by = v_admin_id,
            updated_at = now()
        WHERE sb.id = ANY(p_ban_ids)
          AND sb.archived_at IS NULL
        RETURNING sb.id
    )
    SELECT COUNT(*), COALESCE(array_agg(updated.id), '{}'::uuid[])
      INTO v_archived_count, v_archived_ids
      FROM updated;

    IF v_archived_count > 0 THEN
        SELECT au.email INTO v_admin_email
        FROM auth.users au WHERE au.id = v_admin_id;

        PERFORM public.log_admin_action(
            p_admin_id => v_admin_id,
            p_admin_email => v_admin_email,
            p_action_type => 'archive_student_bans',
            p_action_description => format('Archived %s student ban record(s)', v_archived_count),
            p_target_type => 'student_ban',
            p_target_id => NULL,
            p_target_identifier => NULL,
            p_previous_state => NULL,
            p_new_state => jsonb_build_object('archived_ban_ids', to_jsonb(v_archived_ids)),
            p_changes_summary => format('%s ban record(s) hidden from the admin list', v_archived_count),
            p_ip_address => NULL,
            p_user_agent => NULL,
            p_session_id => NULL,
            p_confirmation_text => NULL
        );
    END IF;

    RETURN v_archived_count;
END;
$function$;

REVOKE EXECUTE ON FUNCTION public.admin_archive_student_bans(uuid[]) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.admin_archive_student_bans(uuid[]) TO authenticated;

-- 3. admin_archive_all_lifted_bans ---------------------------------------

CREATE OR REPLACE FUNCTION public.admin_archive_all_lifted_bans()
RETURNS integer
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public', 'pg_temp'
AS $function$
DECLARE
    v_admin_id uuid := auth.uid();
    v_admin_email text;
    v_archived_count integer;
    v_archived_ids uuid[];
BEGIN
    IF v_admin_id IS NULL OR NOT public.is_admin(v_admin_id) THEN
        RAISE EXCEPTION 'Only admins can archive ban records';
    END IF;

    WITH updated AS (
        UPDATE public.student_bans sb
        SET archived_at = now(),
            archived_by = v_admin_id,
            updated_at = now()
        WHERE sb.archived_at IS NULL
          AND NOT (sb.is_active = true
                   AND (COALESCE(sb.expires_at, sb.ban_expires_at) IS NULL
                        OR COALESCE(sb.expires_at, sb.ban_expires_at) > now()))
        RETURNING sb.id
    )
    SELECT COUNT(*), COALESCE(array_agg(updated.id), '{}'::uuid[])
      INTO v_archived_count, v_archived_ids
      FROM updated;

    IF v_archived_count > 0 THEN
        SELECT au.email INTO v_admin_email
        FROM auth.users au WHERE au.id = v_admin_id;

        PERFORM public.log_admin_action(
            p_admin_id => v_admin_id,
            p_admin_email => v_admin_email,
            p_action_type => 'archive_all_lifted_bans',
            p_action_description => format('Archived all closed student ban records (%s)', v_archived_count),
            p_target_type => 'student_ban',
            p_target_id => NULL,
            p_target_identifier => NULL,
            p_previous_state => NULL,
            p_new_state => jsonb_build_object('archived_ban_ids', to_jsonb(v_archived_ids)),
            p_changes_summary => format('%s closed ban record(s) hidden from the admin list', v_archived_count),
            p_ip_address => NULL,
            p_user_agent => NULL,
            p_session_id => NULL,
            p_confirmation_text => NULL
        );
    END IF;

    RETURN v_archived_count;
END;
$function$;

REVOKE EXECUTE ON FUNCTION public.admin_archive_all_lifted_bans() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.admin_archive_all_lifted_bans() TO authenticated;

-- 4. Rollback --------------------------------------------------------------
-- Run manually to undo:
--
-- DROP FUNCTION IF EXISTS public.admin_archive_all_lifted_bans();
-- DROP FUNCTION IF EXISTS public.admin_archive_student_bans(uuid[]);
-- DROP INDEX IF EXISTS public.idx_student_bans_archived_at;
-- ALTER TABLE public.student_bans
--     DROP COLUMN IF EXISTS archived_at,
--     DROP COLUMN IF EXISTS archived_by;
