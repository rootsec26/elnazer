-- =====================================================================
-- Migration 128: Student Moderator (student_mod) role
--
-- A student promoted by an admin gets profiles.is_moderator = true.
-- They remain NORMAL students everywhere (not in public.admins), so
-- every existing admin-only RPC/RLS check keeps them out of payments,
-- activation codes, courses, exams, quizzes management and other
-- students' private data. The flag grants exactly two extra powers:
--
--   1) Group-chat message moderation (pin/unpin + soft delete) inside
--      community groups they belong to — enforced by
--      community_can_student_moderate(). They CANNOT mute/ban members,
--      remove members, or toggle announcement mode: those RPCs still
--      require community_can_moderate() (platform/group admin only).
--   2) Nothing extra is needed for summary uploads: /add already
--      creates pending summaries. The new summaries policies below
--      HARDEN that path — non-admins can only ever INSERT their own
--      row with status='pending', and can never flip a summary to
--      approved/rejected themselves.
--
-- is_moderator is a privileged profile column: the existing
-- protect_profile_privileged_columns trigger is extended so students
-- cannot self-promote; only the admin RPC below (SECURITY DEFINER,
-- owned by postgres) can change it.
--
-- Safe to run multiple times (idempotent).
-- =====================================================================

BEGIN;

-- ------------------------------------------------------------
-- 1. Flag column + privileged-column protection
-- ------------------------------------------------------------
ALTER TABLE public.profiles
    ADD COLUMN IF NOT EXISTS is_moderator boolean NOT NULL DEFAULT false;

-- Same protection as migration 104, extended with is_moderator so a
-- student cannot UPDATE their own row to self-promote.
CREATE OR REPLACE FUNCTION public.protect_profile_privileged_columns()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = pg_catalog, public
AS $$
DECLARE
    v_privileged BOOLEAN := current_user IN ('postgres', 'service_role', 'supabase_admin')
                         OR public.is_admin(auth.uid());
BEGIN
    IF v_privileged THEN
        RETURN NEW;
    END IF;

    IF TG_OP = 'INSERT' THEN
        NEW.role              := COALESCE(NEW.role, 'student');
        NEW.is_banned         := COALESCE(NEW.is_banned, false);
        NEW.is_moderator      := false;
        NEW.points            := 0;
        NEW.level             := COALESCE(NEW.level, 1);
        NEW.streak_days       := 0;
        NEW.device_count      := 0;
        NEW.active_device_id  := NULL;
        NEW.certificates      := '[]'::jsonb;
        RETURN NEW;
    END IF;

    IF NEW.role             IS DISTINCT FROM OLD.role
    OR NEW.is_banned        IS DISTINCT FROM OLD.is_banned
    OR NEW.is_moderator     IS DISTINCT FROM OLD.is_moderator
    OR NEW.points           IS DISTINCT FROM OLD.points
    OR NEW.level            IS DISTINCT FROM OLD.level
    OR NEW.streak_days      IS DISTINCT FROM OLD.streak_days
    OR NEW.device_count     IS DISTINCT FROM OLD.device_count
    OR NEW.active_device_id IS DISTINCT FROM OLD.active_device_id
    OR NEW.certificates     IS DISTINCT FROM OLD.certificates THEN
        RAISE EXCEPTION 'Privileged profile fields can only be changed by the server';
    END IF;
    RETURN NEW;
END;
$$;

-- ------------------------------------------------------------
-- 2. Helpers
-- ------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.user_is_student_moderator(p_user_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $$
    SELECT EXISTS (
        SELECT 1
        FROM public.profiles p
        WHERE p.id = p_user_id
          AND p.is_moderator = true
    );
$$;

-- student_mod powers: approved membership in the group + not banned.
-- Deliberately narrower than community_can_moderate(): no mute/ban,
-- no member removal, no announcement mode.
CREATE OR REPLACE FUNCTION public.community_can_student_moderate(p_group_id uuid, p_user_id uuid)
RETURNS boolean
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $$
DECLARE
    v_member public.community_group_members;
BEGIN
    IF NOT public.user_is_student_moderator(p_user_id) THEN
        RETURN false;
    END IF;

    SELECT * INTO v_member
    FROM public.community_group_members
    WHERE group_id = p_group_id AND user_id = p_user_id;

    IF NOT FOUND OR public.community_member_is_banned(v_member) THEN
        RETURN false;
    END IF;

    RETURN true;
END;
$$;

REVOKE ALL ON FUNCTION public.user_is_student_moderator(uuid) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.community_can_student_moderate(uuid, uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.user_is_student_moderator(uuid) TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.community_can_student_moderate(uuid, uuid) TO authenticated, service_role;

-- ------------------------------------------------------------
-- 3. Membership JSON: expose the flag + effective message-moderation
--    power so the chat UI can show the right controls.
-- ------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.community_membership_jsonb(
    p_group public.community_groups,
    p_member public.community_group_members,
    p_user_id uuid
)
RETURNS jsonb
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $$
DECLARE
    v_is_admin boolean := public.community_user_is_admin(p_user_id)
                       OR p_member.role IN ('admin', 'owner');
    v_is_mod boolean := public.user_is_student_moderator(p_user_id);
    v_banned boolean := public.community_member_is_banned(p_member);
    v_muted boolean := public.community_member_is_muted(p_member);
    v_reason text := 'none';
    v_can_send boolean := true;
BEGIN
    IF v_banned THEN
        v_reason := 'banned';
        v_can_send := false;
    ELSIF v_muted THEN
        v_reason := 'muted';
        v_can_send := false;
    ELSIF p_group.announcement_mode AND NOT v_is_admin THEN
        v_reason := 'announcement';
        v_can_send := false;
    END IF;

    RETURN jsonb_build_object(
        'group_id', p_member.group_id,
        'user_id', p_member.user_id,
        'role', p_member.role,
        'muted_until', p_member.muted_until,
        'banned_at', p_member.banned_at,
        'banned_until', p_member.banned_until,
        'banned_reason', p_member.banned_reason,
        'is_admin', v_is_admin,
        'is_moderator', v_is_mod,
        'can_moderate_messages', public.community_can_student_moderate(p_member.group_id, p_user_id),
        'can_send', v_can_send,
        'send_block_reason', v_reason
    );
END;
$$;

REVOKE ALL ON FUNCTION public.community_membership_jsonb(public.community_groups, public.community_group_members, uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.community_membership_jsonb(public.community_groups, public.community_group_members, uuid) TO service_role;

-- ------------------------------------------------------------
-- 4. Message sender badge: sender_is_moderator column + backfill
-- ------------------------------------------------------------
ALTER TABLE public.community_messages
    ADD COLUMN IF NOT EXISTS sender_is_moderator boolean NOT NULL DEFAULT false;

UPDATE public.community_messages m
SET sender_is_moderator = true
FROM public.profiles p
WHERE p.id = m.sender_id
  AND p.is_moderator = true
  AND m.sender_is_moderator = false;

-- ------------------------------------------------------------
-- 5. send_community_message: stamp sender_is_moderator
--    (identical to migration 126 + the new column)
-- ------------------------------------------------------------
DROP FUNCTION IF EXISTS public.send_community_message(
    uuid, text, text, text, text, integer, text, uuid, text
);

CREATE OR REPLACE FUNCTION public.send_community_message(
    p_group_id uuid,
    p_content text,
    p_message_type text DEFAULT 'text',
    p_media_url text DEFAULT NULL,
    p_file_name text DEFAULT NULL,
    p_file_size integer DEFAULT NULL,
    p_mime_type text DEFAULT NULL,
    p_reply_to_id uuid DEFAULT NULL,
    p_reply_to_content text DEFAULT NULL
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
    v_is_mod boolean;
    v_content text := COALESCE(p_content, '');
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
        IF NOT public.community_is_valid_envelope(v_content) THEN
            RETURN jsonb_build_object('success', false, 'error', 'invalid_message');
        END IF;
    ELSE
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
        v_reply_content := COALESCE(p_reply_to_content, v_reply_content);
        IF v_reply_content IS NOT NULL
           AND NOT public.community_is_valid_envelope(v_reply_content) THEN
            RETURN jsonb_build_object('success', false, 'error', 'invalid_message');
        END IF;
    END IF;

    SELECT COALESCE(p.display_name, p.full_name), p.username, p.avatar_url,
           COALESCE(p.is_moderator, false)
    INTO v_display_name, v_username, v_avatar, v_is_mod
    FROM public.profiles p
    WHERE p.id = v_uid;

    INSERT INTO public.community_messages (
        group_id, sender_id, content, message_type,
        media_url, file_name, file_size, mime_type,
        reply_to_id, reply_to_content, reply_to_sender_username,
        sender_display_name, sender_username, sender_avatar_url,
        sender_is_admin, sender_is_moderator
    ) VALUES (
        p_group_id, v_uid, v_content, p_message_type,
        p_media_url, p_file_name, p_file_size, p_mime_type,
        p_reply_to_id, v_reply_content, v_reply_username,
        v_display_name, v_username, v_avatar,
        v_is_admin, COALESCE(v_is_mod, false)
    )
    RETURNING * INTO v_msg;

    RETURN jsonb_build_object('success', true, 'message', to_jsonb(v_msg));
END;
$$;

REVOKE ALL ON FUNCTION public.send_community_message(uuid, text, text, text, text, integer, text, uuid, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.send_community_message(uuid, text, text, text, text, integer, text, uuid, text) TO authenticated, service_role;

-- ------------------------------------------------------------
-- 6. delete_community_message: student_mod may soft-delete others'
--    messages in groups they moderate (content preserved for admin
--    audit — same soft delete as migration 127).
-- ------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.delete_community_message(p_message_id uuid)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $$
DECLARE
    v_uid uuid := auth.uid();
    v_msg public.community_messages;
BEGIN
    IF v_uid IS NULL THEN
        RETURN jsonb_build_object('success', false, 'error', 'unauthorized');
    END IF;

    SELECT * INTO v_msg FROM public.community_messages WHERE id = p_message_id;
    IF NOT FOUND OR v_msg.is_deleted THEN
        RETURN jsonb_build_object('success', false, 'error', 'not_member');
    END IF;

    -- Senders may remove their own message; group/platform moderators and
    -- student moderators may remove any message in groups they moderate.
    IF v_msg.sender_id <> v_uid
       AND NOT public.community_can_moderate(v_msg.group_id, v_uid)
       AND NOT public.community_can_student_moderate(v_msg.group_id, v_uid) THEN
        RETURN jsonb_build_object('success', false, 'error', 'forbidden');
    END IF;

    UPDATE public.community_messages
    SET is_deleted = true,
        deleted_at = now(),
        deleted_by = v_uid,
        updated_at = now()
    WHERE id = p_message_id
      AND is_deleted = false;

    RETURN jsonb_build_object('success', true);
END;
$$;

REVOKE ALL ON FUNCTION public.delete_community_message(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.delete_community_message(uuid) TO authenticated, service_role;

-- ------------------------------------------------------------
-- 7. toggle_community_message_pin: student_mod may pin/unpin in
--    groups they moderate.
-- ------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.toggle_community_message_pin(p_message_id uuid)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $$
DECLARE
    v_uid uuid := auth.uid();
    v_msg public.community_messages;
    v_pinned boolean;
BEGIN
    IF v_uid IS NULL THEN
        RETURN jsonb_build_object('success', false, 'error', 'unauthorized');
    END IF;

    SELECT * INTO v_msg FROM public.community_messages WHERE id = p_message_id;
    IF NOT FOUND OR v_msg.is_deleted THEN
        RETURN jsonb_build_object('success', false, 'error', 'not_member');
    END IF;

    IF NOT public.community_can_moderate(v_msg.group_id, v_uid)
       AND NOT public.community_can_student_moderate(v_msg.group_id, v_uid) THEN
        RETURN jsonb_build_object('success', false, 'error', 'forbidden');
    END IF;

    v_pinned := NOT v_msg.is_pinned;

    UPDATE public.community_messages
    SET is_pinned = false,
        pinned_at = NULL,
        pinned_by = NULL,
        updated_at = now()
    WHERE group_id = v_msg.group_id
      AND is_pinned = true
      AND id <> p_message_id;

    UPDATE public.community_messages
    SET is_pinned = v_pinned,
        pinned_at = CASE WHEN v_pinned THEN now() ELSE NULL END,
        pinned_by = CASE WHEN v_pinned THEN v_uid ELSE NULL END,
        updated_at = now()
    WHERE id = p_message_id;

    RETURN jsonb_build_object('success', true, 'pinned', v_pinned);
END;
$$;

REVOKE ALL ON FUNCTION public.toggle_community_message_pin(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.toggle_community_message_pin(uuid) TO authenticated, service_role;

-- ------------------------------------------------------------
-- 8. get_community_members: per-member is_moderator badge flag
--    (124 version + one jsonb key).
-- ------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.get_community_members(p_group_id uuid)
RETURNS jsonb
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $$
DECLARE
    v_uid uuid := auth.uid();
    v_is_moderator boolean;
BEGIN
    IF v_uid IS NULL THEN
        RETURN jsonb_build_object('success', false, 'error', 'unauthorized');
    END IF;

    v_is_moderator := public.community_can_moderate(p_group_id, v_uid);
    IF NOT v_is_moderator AND NOT EXISTS (
        SELECT 1
        FROM public.community_group_members m
        WHERE m.group_id = p_group_id
          AND m.user_id = v_uid
          AND NOT public.community_member_is_banned(m)
    ) THEN
        RETURN jsonb_build_object('success', false, 'error', 'not_member');
    END IF;

    RETURN jsonb_build_object(
        'success', true,
        'is_moderator', v_is_moderator,
        'members', COALESCE((
            SELECT jsonb_agg(
                jsonb_build_object(
                    'user_id', m.user_id,
                    'role', m.role,
                    'display_name', COALESCE(p.display_name, p.full_name),
                    'username', p.username,
                    'avatar_url', p.avatar_url,
                    'is_moderator', COALESCE(p.is_moderator, false),
                    'muted_until', CASE WHEN v_is_moderator THEN m.muted_until ELSE NULL END,
                    'banned_at', CASE WHEN v_is_moderator THEN m.banned_at ELSE NULL END,
                    'banned_until', CASE WHEN v_is_moderator THEN m.banned_until ELSE NULL END,
                    'banned_reason', CASE WHEN v_is_moderator THEN m.banned_reason ELSE NULL END,
                    'joined_at', m.joined_at
                )
                ORDER BY m.joined_at DESC
            )
            FROM public.community_group_members m
            LEFT JOIN public.profiles p ON p.id = m.user_id
            WHERE m.group_id = p_group_id
              AND (v_is_moderator OR NOT public.community_member_is_banned(m))
        ), '[]'::jsonb)
    );
END;
$$;

REVOKE ALL ON FUNCTION public.get_community_members(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.get_community_members(uuid) TO authenticated, service_role;

-- ------------------------------------------------------------
-- 9. admin_get_community_messages: moderator flags so the admin
--    dashboard can tag who moderated / who was moderated.
--    (127 version + two jsonb keys)
-- ------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.admin_get_community_messages(
    p_group_id uuid DEFAULT NULL,
    p_limit integer DEFAULT 100
)
RETURNS jsonb
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $$
DECLARE
    v_uid uuid := auth.uid();
BEGIN
    IF v_uid IS NULL OR NOT public.community_user_is_admin(v_uid) THEN
        RETURN jsonb_build_object('success', false, 'error', 'forbidden');
    END IF;

    RETURN jsonb_build_object(
        'success', true,
        'messages', COALESCE((
            SELECT jsonb_agg(row_data ORDER BY row_data->>'created_at' DESC)
            FROM (
                SELECT jsonb_build_object(
                    'id', m.id,
                    'group_id', m.group_id,
                    'group_slug', g.slug,
                    'group_name_ar', g.name_ar,
                    'group_name_en', g.name_en,
                    'sender_id', m.sender_id,
                    'content', m.content,
                    'message_type', m.message_type,
                    'media_url', m.media_url,
                    'file_name', m.file_name,
                    'is_deleted', m.is_deleted,
                    'deleted_at', m.deleted_at,
                    'deleted_by', m.deleted_by,
                    'deleted_by_display_name', COALESCE(dp.display_name, dp.full_name),
                    'deleted_by_username', dp.username,
                    'deleted_by_is_moderator', COALESCE(dp.is_moderator, false),
                    'sender_role', sm.role,
                    'sender_is_platform_admin', EXISTS (
                        SELECT 1
                        FROM public.admins sa
                        WHERE sa.user_id = m.sender_id
                    ),
                    'sender_is_moderator', COALESCE(sp.is_moderator, false),
                    'sender_muted_until', sm.muted_until,
                    'sender_banned_at', sm.banned_at,
                    'sender_banned_until', sm.banned_until,
                    'sender_banned_reason', sm.banned_reason,
                    'created_at', m.created_at,
                    'sender_display_name', COALESCE(sp.display_name, sp.full_name, m.sender_display_name),
                    'sender_username', COALESCE(sp.username, m.sender_username),
                    'sender_email', sp.email,
                    'sender_avatar_url', COALESCE(sp.avatar_url, m.sender_avatar_url)
                ) AS row_data
                FROM public.community_messages m
                JOIN public.community_groups g ON g.id = m.group_id
                LEFT JOIN public.community_group_members sm
                    ON sm.group_id = m.group_id
                   AND sm.user_id = m.sender_id
                LEFT JOIN public.profiles sp ON sp.id = m.sender_id
                LEFT JOIN public.profiles dp ON dp.id = m.deleted_by
                WHERE (p_group_id IS NULL OR m.group_id = p_group_id)
                ORDER BY m.created_at DESC
                LIMIT LEAST(GREATEST(COALESCE(p_limit, 100), 1), 300)
            ) sub
        ), '[]'::jsonb)
    );
END;
$$;

REVOKE ALL ON FUNCTION public.admin_get_community_messages(uuid, integer) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.admin_get_community_messages(uuid, integer) TO authenticated, service_role;

-- ------------------------------------------------------------
-- 10. Admin promote/demote RPC. student_mod is NOT an admins-table
--     role — every admin RPC keeps rejecting them.
-- ------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.admin_set_student_moderator(
    p_user_id uuid,
    p_enabled boolean
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $$
DECLARE
    v_uid uuid := auth.uid();
    v_enabled boolean := COALESCE(p_enabled, false);
BEGIN
    IF v_uid IS NULL OR NOT public.is_admin(v_uid) THEN
        RETURN jsonb_build_object('success', false, 'error', 'forbidden');
    END IF;

    IF NOT EXISTS (SELECT 1 FROM public.profiles WHERE id = p_user_id) THEN
        RETURN jsonb_build_object('success', false, 'error', 'not_found');
    END IF;

    UPDATE public.profiles
    SET is_moderator = v_enabled
    WHERE id = p_user_id;

    RETURN jsonb_build_object(
        'success', true,
        'user_id', p_user_id,
        'is_moderator', v_enabled
    );
END;
$$;

REVOKE ALL ON FUNCTION public.admin_set_student_moderator(uuid, boolean) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.admin_set_student_moderator(uuid, boolean) TO authenticated, service_role;

-- ------------------------------------------------------------
-- 11. get_user_initial_data: expose is_moderator in the profile
--     payload so AuthContext can light up the student_mod UI.
--     (123 version + one jsonb key)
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
        'is_moderator', COALESCE(p.is_moderator, false),
        'email', au.email
    ) INTO v_profile
    FROM auth.users au
    LEFT JOIN public.profiles p ON p.id = au.id
    WHERE au.id = p_user_id;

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
-- 12. Summaries: harden the student upload path.
--     - Permissive INSERT: any signed-in user may submit THEIR OWN
--       summary, and only with status='pending' (no self-approval).
--     - RESTRICTIVE guards: even if a legacy permissive policy allows
--       more, non-admins can never insert non-pending rows nor move a
--       summary to approved/rejected. Teachers keep full control via
--       the is_admin() escape. student_mod gets no special treatment —
--       they are students here.
-- ------------------------------------------------------------
DROP POLICY IF EXISTS "summaries_insert_own_pending" ON public.summaries;
CREATE POLICY "summaries_insert_own_pending" ON public.summaries
    FOR INSERT TO authenticated
    WITH CHECK (user_id = auth.uid() AND status = 'pending');

DROP POLICY IF EXISTS "summaries_insert_status_guard" ON public.summaries;
CREATE POLICY "summaries_insert_status_guard" ON public.summaries
    AS RESTRICTIVE FOR INSERT TO authenticated
    WITH CHECK (
        public.is_admin(auth.uid())
        OR (user_id = auth.uid() AND status = 'pending')
    );

DROP POLICY IF EXISTS "summaries_update_status_guard" ON public.summaries;
CREATE POLICY "summaries_update_status_guard" ON public.summaries
    AS RESTRICTIVE FOR UPDATE TO authenticated
    USING (
        public.is_admin(auth.uid())
        OR status IN ('pending', 'rejected')
    )
    WITH CHECK (
        public.is_admin(auth.uid())
        OR status = 'pending'
    );

-- ------------------------------------------------------------
-- 13. Storage: students (incl. student_mod) may upload summary
--     attachments into the summaries/ prefix of summaries-pdfs.
--     The client writes `summaries/<ts>_<name>` (same as the admin
--     add/edit flows). Reads rely on the bucket's public setting.
-- ------------------------------------------------------------
DROP POLICY IF EXISTS "summaries_pdfs_insert_authenticated" ON storage.objects;
CREATE POLICY "summaries_pdfs_insert_authenticated"
    ON storage.objects
    FOR INSERT TO authenticated
    WITH CHECK (
        bucket_id = 'summaries-pdfs'
        AND (storage.foldername(name))[1] = 'summaries'
    );

NOTIFY pgrst, 'reload schema';

COMMIT;

-- =====================================================================
-- Manual verification:
--   -- as admin:
--   SELECT admin_set_student_moderator('<student-uuid>', true);
--   -- as the promoted student (community group they belong to):
--   SELECT toggle_community_message_pin('<message-id>');   -- ok
--   SELECT delete_community_message('<message-id>');       -- soft delete ok
--   SELECT moderate_community_member('<group>','<uid>','ban');  -- forbidden
--   SELECT set_community_announcement_mode('<group>', true);    -- forbidden
--   -- summaries: student INSERT with status='approved' -> blocked;
--   -- student UPDATE own summary SET status='approved' -> blocked.
-- =====================================================================
