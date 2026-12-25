-- =====================================================================
-- Migration 123: Community/username feature — fix regressions + harden
-- (result of a 10-reviewer audit of migrations 120/121/122)
--
-- 1) get_user_initial_data: RESTORE ban detection from student_bans.
--    120/122 hard-coded is_banned=false, so banned students could log
--    in without the ban screen. Also RESTORE the user_roles /
--    profiles.role fallback that 120 dropped (legacy roles, e.g.
--    'viewer', would have silently lost their platform role).
-- 2) handle_new_user: RESTORE writes that 120/122 dropped:
--    profiles.email, profiles.academic_level from metadata, the
--    ON CONFLICT DO UPDATE backfill for pre-existing rows, and the
--    conditional student_profiles insert (registration migration 45
--    behaviour) — while keeping username_candidate and the
--    last_username_changed_at stamp from 120/122.
-- 3) send_community_message: validate attachments (must be a public
--    storage URL of the community-files bucket, whitelisted mime,
--    bounded size/name). Blocks javascript:/data: URLs from being
--    stored in media_url and later rendered as <a href>/<img src>.
-- 4) community_join_requests: add an admin-only SELECT policy. The
--    table had RLS with ZERO policies, so Supabase Realtime filtered
--    every subscriber out and the admin tab's live join-request feed
--    never fired. Table privileges stay revoked (RPC-only access).
-- 5) admin_review_community_request: refuse approving a request whose
--    user is currently banned in that group.
-- 6) moderate_community_member: platform admins can no longer be
--    muted/banned by group-level moderators (staff protection).
-- 7) get_community_group_info: batch groups are only visible to
--    admins and to students of that exact batch (was: any slug for
--    any authenticated user).
-- Safe to run multiple times (idempotent).
-- =====================================================================

BEGIN;

-- ------------------------------------------------------------
-- 1. get_user_initial_data: ban status + role fallbacks restored
-- ------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.get_user_initial_data(p_user_id uuid)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public, auth
AS $function$
DECLARE
    v_profile JSONB;
    v_role TEXT;
    v_ban JSONB;
BEGIN
    -- IDOR fix: only self or admin may read another user's bootstrap data.
    IF auth.uid() IS DISTINCT FROM p_user_id
       AND NOT public.is_admin(auth.uid()) THEN
        RETURN jsonb_build_object(
            'profile', NULL,
            'role', NULL,
            'ban_status', jsonb_build_object(
                'is_banned', false, 'ban_type', NULL, 'ban_reason', NULL,
                'ban_expires_at', NULL, 'days_remaining', NULL,
                'requires_admin', false)
        );
    END IF;

    SELECT jsonb_build_object(
        'id', p.id,
        'display_name', COALESCE(p.display_name, p.full_name, au.raw_user_meta_data->>'full_name', au.raw_user_meta_data->>'name'),
        'avatar_url', p.avatar_url,
        'academic_level', COALESCE(p.academic_level, au.raw_user_meta_data->>'academic_level'),
        'academic_system', COALESCE(p.academic_system, au.raw_user_meta_data->>'academic_system'),
        'username', p.username,
        'username_changed_at', p.last_username_changed_at,
        'email', au.email
    ) INTO v_profile
    FROM auth.users au
    LEFT JOIN public.profiles p ON p.id = au.id
    WHERE au.id = p_user_id;

    -- Role: live admins table first (student_admin maps to 'admin' for the
    -- frontend union), then the legacy user_roles / profiles.role fallback
    -- that migration 120 dropped.
    SELECT CASE a.role
               WHEN 'super_admin' THEN 'super_admin'
               WHEN 'admin' THEN 'admin'
               WHEN 'doctor' THEN 'doctor'
               WHEN 'student_admin' THEN 'admin'
               ELSE NULL
           END
      INTO v_role
    FROM public.admins a
    WHERE a.user_id = p_user_id
    ORDER BY CASE a.role
                 WHEN 'super_admin' THEN 0
                 WHEN 'admin' THEN 1
                 WHEN 'doctor' THEN 2
                 ELSE 3
             END
    LIMIT 1;

    IF v_role IS NULL THEN
        SELECT role INTO v_role FROM public.user_roles WHERE user_id = p_user_id;
        IF v_role IS NULL THEN
            SELECT role INTO v_role FROM public.profiles WHERE id = p_user_id;
        END IF;
    END IF;

    -- RESTORED (was hard-coded to is_banned=false in 120/122): read the
    -- active ban from student_bans so the login flow can show the ban screen.
    BEGIN
        SELECT jsonb_build_object(
            'is_banned', true,
            'ban_type', ban_type,
            'ban_reason', ban_reason,
            'ban_expires_at', ban_expires_at,
            'days_remaining', GREATEST(0, EXTRACT(DAY FROM (ban_expires_at - NOW()))::INTEGER),
            'requires_admin', COALESCE(requires_admin, false)
        ) INTO v_ban
        FROM public.student_bans
        WHERE user_id = p_user_id
          AND is_active = true
          AND (ban_expires_at IS NULL OR ban_expires_at > NOW())
        LIMIT 1;
    EXCEPTION WHEN OTHERS THEN
        v_ban := NULL;
    END;

    RETURN jsonb_build_object(
        'profile', v_profile,
        'role', v_role,
        'ban_status', COALESCE(v_ban, jsonb_build_object(
            'is_banned', false, 'ban_type', NULL, 'ban_reason', NULL,
            'ban_expires_at', NULL, 'days_remaining', NULL,
            'requires_admin', false
        ))
    );
END;
$function$;

REVOKE EXECUTE ON FUNCTION public.get_user_initial_data(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.get_user_initial_data(uuid) TO authenticated, service_role;

-- ------------------------------------------------------------
-- 2. handle_new_user: restore the registration writes dropped in 120
-- ------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public, auth
AS $$
DECLARE
    v_username text;
BEGIN
    -- Only store a username when auth metadata already contains a valid,
    -- non-reserved, non-duplicate candidate. Otherwise the student picks
    -- one later from Profile or the community page (username is optional).
    v_username := public.username_candidate(NEW.raw_user_meta_data->>'username');
    IF v_username IS NOT NULL AND EXISTS (
        SELECT 1 FROM public.profiles p WHERE p.username = v_username
    ) THEN
        v_username := NULL;
    END IF;

    INSERT INTO public.profiles (
        id, username, last_username_changed_at,
        full_name, email, academic_level, avatar_url,
        semester, semester_manually_set
    )
    VALUES (
        NEW.id,
        v_username,
        CASE WHEN v_username IS NOT NULL THEN now() ELSE NULL END,
        COALESCE(
            NEW.raw_user_meta_data->>'full_name',
            NEW.raw_user_meta_data->>'name',
            CASE
                WHEN NEW.raw_user_meta_data ? 'first_name' AND NEW.raw_user_meta_data ? 'last_name'
                THEN (NEW.raw_user_meta_data->>'first_name') || ' ' || (NEW.raw_user_meta_data->>'last_name')
                ELSE NULL
            END,
            SPLIT_PART(NEW.email, '@', 1)
        ),
        NEW.email,
        NEW.raw_user_meta_data->>'academic_level',
        NEW.raw_user_meta_data->>'avatar_url',
        COALESCE((
            SELECT (value->>'semester')::int
            FROM public.platform_settings
            WHERE key = 'default_semester'
        ), 1),
        false
    )
    -- RESTORED (120 changed this to DO NOTHING): backfill metadata onto a
    -- pre-existing profile row without overwriting anything already set.
    ON CONFLICT (id) DO UPDATE SET
        full_name      = COALESCE(EXCLUDED.full_name,      profiles.full_name),
        email          = COALESCE(EXCLUDED.email,          profiles.email),
        academic_level = COALESCE(EXCLUDED.academic_level, profiles.academic_level),
        avatar_url     = COALESCE(EXCLUDED.avatar_url,     profiles.avatar_url),
        updated_at     = NOW();

    -- RESTORED (120 dropped it): create the student_profiles row for
    -- students who sign up with registration metadata. All four NOT NULL
    -- columns are required before attempting the insert so a partial
    -- metadata payload can never fail the auth signup transaction.
    IF NEW.raw_user_meta_data ? 'first_name'
       AND NEW.raw_user_meta_data ? 'last_name'
       AND NEW.raw_user_meta_data ? 'student_phone'
       AND NEW.raw_user_meta_data ? 'parent_phone' THEN
        INSERT INTO public.student_profiles (
            user_id, first_name, last_name, student_phone,
            parent_phone, academic_level, secondary_level
        ) VALUES (
            NEW.id,
            NEW.raw_user_meta_data->>'first_name',
            NEW.raw_user_meta_data->>'last_name',
            NEW.raw_user_meta_data->>'student_phone',
            NEW.raw_user_meta_data->>'parent_phone',
            NEW.raw_user_meta_data->>'academic_level',
            NEW.raw_user_meta_data->>'secondary_level'
        )
        ON CONFLICT (user_id) DO UPDATE SET
            first_name      = EXCLUDED.first_name,
            last_name       = EXCLUDED.last_name,
            student_phone   = EXCLUDED.student_phone,
            parent_phone    = EXCLUDED.parent_phone,
            academic_level  = COALESCE(EXCLUDED.academic_level,  student_profiles.academic_level),
            secondary_level = COALESCE(EXCLUDED.secondary_level, student_profiles.secondary_level),
            updated_at      = NOW();
    END IF;

    RETURN NEW;
END;
$$;

-- ------------------------------------------------------------
-- 3. send_community_message: attachment validation (anti-XSS)
-- ------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.send_community_message(
    p_group_id uuid,
    p_content text,
    p_message_type text DEFAULT 'text',
    p_media_url text DEFAULT NULL,
    p_file_name text DEFAULT NULL,
    p_file_size integer DEFAULT NULL,
    p_mime_type text DEFAULT NULL,
    p_reply_to_id uuid DEFAULT NULL
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public, auth
AS $$
DECLARE
    v_uid uuid := auth.uid();
    v_group public.community_groups;
    v_member public.community_group_members;
    v_is_admin boolean;
    v_content text := btrim(COALESCE(p_content, ''));
    v_reply_content text;
    v_reply_username text;
    v_msg public.community_messages;
    v_display_name text;
    v_username text;
    v_avatar text;
BEGIN
    IF v_uid IS NULL THEN
        RETURN jsonb_build_object('success', false, 'error', 'unauthorized');
    END IF;

    SELECT * INTO v_group FROM public.community_groups WHERE id = p_group_id;
    IF NOT FOUND THEN
        RETURN jsonb_build_object('success', false, 'error', 'not_member');
    END IF;

    -- Approved membership required. Platform admins may join on demand.
    SELECT * INTO v_member
    FROM public.community_group_members
    WHERE group_id = p_group_id AND user_id = v_uid;

    IF NOT FOUND THEN
        IF public.community_user_is_admin(v_uid) THEN
            v_member := public.community_member_row(p_group_id, v_uid);
        ELSE
            RETURN jsonb_build_object('success', false, 'error', 'join_required');
        END IF;
    END IF;

    v_is_admin := public.community_user_is_admin(v_uid) OR v_member.role IN ('admin', 'owner');

    IF public.community_member_is_banned(v_member) THEN
        RETURN jsonb_build_object('success', false, 'error', 'banned');
    END IF;
    IF public.community_member_is_muted(v_member) THEN
        RETURN jsonb_build_object('success', false, 'error', 'muted');
    END IF;
    IF v_group.announcement_mode AND NOT v_is_admin THEN
        RETURN jsonb_build_object('success', false, 'error', 'announcement_mode');
    END IF;

    IF p_message_type NOT IN ('text', 'image', 'file') THEN
        RETURN jsonb_build_object('success', false, 'error', 'invalid_message');
    END IF;

    IF p_message_type = 'text' THEN
        IF char_length(v_content) = 0 OR char_length(v_content) > 2000 THEN
            RETURN jsonb_build_object('success', false, 'error', 'invalid_message');
        END IF;
    ELSE
        -- Attachments must be a public URL inside the community-files
        -- bucket (the frontend renders media_url as href/src — anything
        -- else, e.g. javascript:/data:, would be an XSS vector). Size,
        -- mime and name must match the storage bucket limits.
        IF p_media_url IS NULL
           OR p_media_url !~ '^https://[^/\s]+/storage/v1/object/public/community-files/[A-Za-z0-9/._-]+$' THEN
            RETURN jsonb_build_object('success', false, 'error', 'invalid_message');
        END IF;
        IF p_file_size IS NOT NULL AND (p_file_size < 1 OR p_file_size > 10485760) THEN
            RETURN jsonb_build_object('success', false, 'error', 'invalid_message');
        END IF;
        IF p_mime_type IS NOT NULL AND p_mime_type NOT IN
            ('image/png', 'image/jpeg', 'image/webp', 'image/gif', 'application/pdf') THEN
            RETURN jsonb_build_object('success', false, 'error', 'invalid_message');
        END IF;
        IF p_file_name IS NOT NULL AND char_length(p_file_name) > 200 THEN
            RETURN jsonb_build_object('success', false, 'error', 'invalid_message');
        END IF;
    END IF;

    IF p_reply_to_id IS NOT NULL THEN
        SELECT content, sender_username
        INTO v_reply_content, v_reply_username
        FROM public.community_messages
        WHERE id = p_reply_to_id
          AND group_id = p_group_id
          AND is_deleted = false;
        IF NOT FOUND THEN
            RETURN jsonb_build_object('success', false, 'error', 'reply_not_found');
        END IF;
    END IF;

    SELECT COALESCE(p.display_name, p.full_name), p.username, p.avatar_url
    INTO v_display_name, v_username, v_avatar
    FROM public.profiles p
    WHERE p.id = v_uid;

    INSERT INTO public.community_messages (
        group_id, sender_id, content, message_type,
        media_url, file_name, file_size, mime_type,
        reply_to_id, reply_to_content, reply_to_sender_username,
        sender_display_name, sender_username, sender_avatar_url, sender_is_admin
    ) VALUES (
        p_group_id, v_uid, v_content, p_message_type,
        p_media_url, p_file_name, p_file_size, p_mime_type,
        p_reply_to_id, v_reply_content, v_reply_username,
        v_display_name, v_username, v_avatar, v_is_admin
    )
    RETURNING * INTO v_msg;

    RETURN jsonb_build_object('success', true, 'message', to_jsonb(v_msg));
END;
$$;

REVOKE ALL ON FUNCTION public.send_community_message(uuid, text, text, text, text, integer, text, uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.send_community_message(uuid, text, text, text, text, integer, text, uuid) TO authenticated, service_role;

-- ------------------------------------------------------------
-- 4. community_join_requests: admin-only SELECT policy (realtime feed)
--    RLS with zero policies made Supabase Realtime filter out every
--    subscriber, so the admin tab never received live events. Table
--    privileges stay revoked — PostgREST access remains RPC-only.
-- ------------------------------------------------------------
DROP POLICY IF EXISTS community_join_requests_admin_select ON public.community_join_requests;
CREATE POLICY community_join_requests_admin_select
    ON public.community_join_requests
    FOR SELECT TO authenticated
    USING (public.community_user_is_admin(auth.uid()));

-- ------------------------------------------------------------
-- 5. admin_review_community_request: do not approve banned users
-- ------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.admin_review_community_request(
    p_group_id uuid,
    p_user_id uuid,
    p_approve boolean
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $$
DECLARE
    v_uid uuid := auth.uid();
    v_group public.community_groups;
    v_request public.community_join_requests;
    v_member public.community_group_members;
    v_role text;
BEGIN
    IF v_uid IS NULL OR NOT public.community_user_is_admin(v_uid) THEN
        RETURN jsonb_build_object('success', false, 'error', 'forbidden');
    END IF;

    SELECT * INTO v_group FROM public.community_groups WHERE id = p_group_id;
    IF NOT FOUND THEN
        RETURN jsonb_build_object('success', false, 'error', 'not_member');
    END IF;

    SELECT * INTO v_request
    FROM public.community_join_requests
    WHERE group_id = p_group_id AND user_id = p_user_id;

    IF NOT FOUND THEN
        RETURN jsonb_build_object('success', false, 'error', 'not_found');
    END IF;
    IF v_request.status <> 'pending' THEN
        RETURN jsonb_build_object('success', false, 'error', 'already_reviewed');
    END IF;

    IF COALESCE(p_approve, false) THEN
        -- A user who is currently banned in this group keeps the ban; their
        -- request is rejected instead of silently approving a banned member.
        SELECT * INTO v_member
        FROM public.community_group_members
        WHERE group_id = p_group_id AND user_id = p_user_id;
        IF FOUND AND public.community_member_is_banned(v_member) THEN
            UPDATE public.community_join_requests
            SET status = 'rejected', reviewed_by = v_uid, reviewed_at = now()
            WHERE group_id = p_group_id AND user_id = p_user_id;
            RETURN jsonb_build_object('success', true, 'status', 'rejected');
        END IF;

        v_role := CASE WHEN public.community_user_is_admin(p_user_id) THEN 'admin' ELSE 'member' END;
        INSERT INTO public.community_group_members (group_id, user_id, role)
        VALUES (p_group_id, p_user_id, v_role)
        ON CONFLICT (group_id, user_id) DO NOTHING;

        UPDATE public.community_join_requests
        SET status = 'approved', reviewed_by = v_uid, reviewed_at = now()
        WHERE group_id = p_group_id AND user_id = p_user_id;

        SELECT * INTO v_member
        FROM public.community_group_members
        WHERE group_id = p_group_id AND user_id = p_user_id;

        RETURN jsonb_build_object(
            'success', true,
            'status', 'approved',
            'membership', public.community_membership_jsonb(v_group, v_member, p_user_id)
        );
    ELSE
        UPDATE public.community_join_requests
        SET status = 'rejected', reviewed_by = v_uid, reviewed_at = now()
        WHERE group_id = p_group_id AND user_id = p_user_id;

        RETURN jsonb_build_object('success', true, 'status', 'rejected');
    END IF;
END;
$$;

REVOKE ALL ON FUNCTION public.admin_review_community_request(uuid, uuid, boolean) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.admin_review_community_request(uuid, uuid, boolean) TO authenticated, service_role;

-- ------------------------------------------------------------
-- 6. moderate_community_member: platform admins cannot be moderated
--    by group-level moderators (mute/ban).
-- ------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.moderate_community_member(
    p_group_id uuid,
    p_user_id uuid,
    p_action text,
    p_reason text DEFAULT NULL,
    p_duration_hours integer DEFAULT NULL
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $$
DECLARE
    v_uid uuid := auth.uid();
    v_group public.community_groups;
    v_member public.community_group_members;
    v_muted_until timestamptz;
    v_banned_until timestamptz;
BEGIN
    IF v_uid IS NULL THEN
        RETURN jsonb_build_object('success', false, 'error', 'unauthorized');
    END IF;
    IF p_action NOT IN ('mute', 'unmute', 'ban', 'unban') THEN
        RETURN jsonb_build_object('success', false, 'error', 'invalid_message');
    END IF;
    IF NOT public.community_can_moderate(p_group_id, v_uid) THEN
        RETURN jsonb_build_object('success', false, 'error', 'forbidden');
    END IF;

    -- Staff protection: platform admins cannot be muted or banned through
    -- group moderation (not even by other admins).
    IF p_action IN ('mute', 'ban')
       AND p_user_id <> v_uid
       AND public.community_user_is_admin(p_user_id) THEN
        RETURN jsonb_build_object('success', false, 'error', 'forbidden');
    END IF;

    SELECT * INTO v_group FROM public.community_groups WHERE id = p_group_id;
    IF NOT FOUND THEN
        RETURN jsonb_build_object('success', false, 'error', 'not_member');
    END IF;

    v_member := public.community_member_row(p_group_id, p_user_id);

    v_muted_until := CASE
        WHEN p_action = 'mute' THEN now() + make_interval(hours => COALESCE(p_duration_hours, 24))
        WHEN p_action = 'unmute' THEN NULL
        ELSE v_member.muted_until
    END;

    v_banned_until := CASE
        WHEN p_action = 'ban' AND p_duration_hours IS NULL THEN NULL
        WHEN p_action = 'ban' THEN now() + make_interval(hours => p_duration_hours)
        WHEN p_action = 'unban' THEN NULL
        ELSE v_member.banned_until
    END;

    UPDATE public.community_group_members
    SET muted_until = v_muted_until,
        banned_at = CASE
            WHEN p_action = 'ban' THEN now()
            WHEN p_action = 'unban' THEN NULL
            ELSE banned_at
        END,
        banned_until = v_banned_until,
        banned_reason = CASE
            WHEN p_action = 'ban' THEN p_reason
            WHEN p_action = 'unban' THEN NULL
            ELSE banned_reason
        END
    WHERE group_id = p_group_id AND user_id = p_user_id
    RETURNING * INTO v_member;

    RETURN jsonb_build_object(
        'success', true,
        'membership', public.community_membership_jsonb(v_group, v_member, p_user_id)
    );
END;
$$;

REVOKE ALL ON FUNCTION public.moderate_community_member(uuid, uuid, text, text, integer) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.moderate_community_member(uuid, uuid, text, text, integer) TO authenticated, service_role;

-- ------------------------------------------------------------
-- 7. get_community_group_info: hide batch groups from non-members
--    (was: any authenticated user could read any group by slug).
--    The platform group stays visible to everyone (home card uses it).
-- ------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.get_community_group_info(p_slug text)
RETURNS jsonb
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $$
DECLARE
    v_group public.community_groups;
    v_level text;
BEGIN
    IF auth.uid() IS NULL THEN
        RETURN jsonb_build_object('success', false, 'error', 'unauthorized');
    END IF;

    SELECT * INTO v_group
    FROM public.community_groups
    WHERE slug = p_slug;

    IF NOT FOUND THEN
        RETURN jsonb_build_object('success', false, 'error', 'not_member');
    END IF;

    -- Batch groups are only visible to admins and to students of that
    -- exact batch. Same error shape as "not found" so existence is not
    -- leaked either way.
    IF v_group.kind = 'batch'
       AND v_group.batch_key IS NOT NULL
       AND NOT public.community_user_is_admin(auth.uid()) THEN
        SELECT p.academic_level INTO v_level
        FROM public.profiles p
        WHERE p.id = auth.uid();
        IF v_level IS NULL OR v_level IS DISTINCT FROM v_group.batch_key THEN
            RETURN jsonb_build_object('success', false, 'error', 'not_member');
        END IF;
    END IF;

    RETURN jsonb_build_object(
        'success', true,
        'group', public.community_group_jsonb(v_group)
    );
END;
$$;

REVOKE ALL ON FUNCTION public.get_community_group_info(text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.get_community_group_info(text) TO authenticated, service_role;

COMMIT;

-- =====================================================================
-- Verification:
--   -- Ban detection restored (run as a banned user):
--   SELECT get_user_initial_data('<banned-user-uuid>');
--   -- Attachment validation:
--   SELECT send_community_message('<group-id>', '', 'image', 'javascript:alert(1)');
--   --   -> {"success": false, "error": "invalid_message"}
--   -- Admin realtime policy:
--   SELECT * FROM pg_policies WHERE tablename = 'community_join_requests';
-- =====================================================================
