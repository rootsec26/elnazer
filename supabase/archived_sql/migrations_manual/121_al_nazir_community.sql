-- =====================================================================
-- Migration 121: Al-Nazir official community group (WhatsApp-like chat)
-- - community_groups / community_group_members / community_messages
-- - SECURITY DEFINER RPCs for membership, messaging, realtime-safe reads,
--   pin/delete, announcement mode, mute/ban moderation.
-- - Storage bucket for images/PDFs shared inside the group.
-- Safe to run multiple times (idempotent).
-- =====================================================================

BEGIN;

-- ------------------------------------------------------------
-- 1. Tables
-- ------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.community_groups (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    slug TEXT NOT NULL UNIQUE,
    name_ar TEXT NOT NULL,
    name_en TEXT NOT NULL,
    description_ar TEXT,
    description_en TEXT,
    avatar_url TEXT,
    is_verified BOOLEAN NOT NULL DEFAULT true,
    announcement_mode BOOLEAN NOT NULL DEFAULT false,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.community_group_members (
    group_id UUID NOT NULL REFERENCES public.community_groups(id) ON DELETE CASCADE,
    user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    role TEXT NOT NULL DEFAULT 'member' CHECK (role IN ('member', 'admin', 'owner')),
    muted_until TIMESTAMPTZ,
    banned_at TIMESTAMPTZ,
    banned_until TIMESTAMPTZ,
    banned_reason TEXT,
    joined_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    PRIMARY KEY (group_id, user_id)
);

CREATE TABLE IF NOT EXISTS public.community_messages (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    group_id UUID NOT NULL REFERENCES public.community_groups(id) ON DELETE CASCADE,
    sender_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    content TEXT NOT NULL DEFAULT '',
    message_type TEXT NOT NULL DEFAULT 'text' CHECK (message_type IN ('text', 'image', 'file')),
    media_url TEXT,
    file_name TEXT,
    file_size INTEGER,
    mime_type TEXT,
    reply_to_id UUID REFERENCES public.community_messages(id) ON DELETE SET NULL,
    reply_to_content TEXT,
    reply_to_sender_username TEXT,
    is_pinned BOOLEAN NOT NULL DEFAULT false,
    pinned_at TIMESTAMPTZ,
    pinned_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
    is_deleted BOOLEAN NOT NULL DEFAULT false,
    deleted_at TIMESTAMPTZ,
    deleted_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
    status TEXT NOT NULL DEFAULT 'sent' CHECK (status IN ('sent', 'delivered', 'read')),
    sender_display_name TEXT,
    sender_username TEXT,
    sender_avatar_url TEXT,
    sender_is_admin BOOLEAN NOT NULL DEFAULT false,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS community_messages_group_created_idx
    ON public.community_messages (group_id, created_at DESC);
CREATE INDEX IF NOT EXISTS community_messages_group_pinned_idx
    ON public.community_messages (group_id)
    WHERE is_pinned = true AND is_deleted = false;
CREATE INDEX IF NOT EXISTS community_messages_sender_idx
    ON public.community_messages (sender_id);
CREATE INDEX IF NOT EXISTS community_group_members_user_idx
    ON public.community_group_members (user_id);

-- Seed the official group.
INSERT INTO public.community_groups (
    slug, name_ar, name_en, description_ar, description_en, avatar_url, is_verified
) VALUES (
    'al-nazir',
    'الناظر',
    'Al-Nazir',
    'المجتمع الرسمي لطلاب منصة الناظر',
    'The official community for Al-Nazir students',
    '/brand-logo.png',
    true
)
ON CONFLICT (slug) DO NOTHING;

-- ------------------------------------------------------------
-- 2. RLS
-- ------------------------------------------------------------
ALTER TABLE public.community_groups ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.community_group_members ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.community_messages ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS community_groups_select_authenticated ON public.community_groups;
CREATE POLICY community_groups_select_authenticated
    ON public.community_groups
    FOR SELECT TO authenticated
    USING (true);

DROP POLICY IF EXISTS community_members_select_own_or_admin ON public.community_group_members;
CREATE POLICY community_members_select_own_or_admin
    ON public.community_group_members
    FOR SELECT TO authenticated
    USING (
        user_id = auth.uid()
        OR EXISTS (
            SELECT 1
            FROM public.admins a
            WHERE a.user_id = auth.uid()
        )
    );

DROP POLICY IF EXISTS community_messages_select_members ON public.community_messages;
CREATE POLICY community_messages_select_members
    ON public.community_messages
    FOR SELECT TO authenticated
    USING (
        EXISTS (
            SELECT 1
            FROM public.community_group_members m
            WHERE m.group_id = community_messages.group_id
              AND m.user_id = auth.uid()
        )
    );

-- No direct INSERT/UPDATE/DELETE policies: all writes go through
-- SECURITY DEFINER RPCs so sender identity, moderation and announcement
-- mode are enforced server-side.

GRANT SELECT ON public.community_groups TO authenticated;
GRANT SELECT ON public.community_group_members TO authenticated;
GRANT SELECT ON public.community_messages TO authenticated;

-- ------------------------------------------------------------
-- 3. Helpers
-- ------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.community_user_is_admin(p_user_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $$
    SELECT EXISTS (
        SELECT 1
        FROM public.admins a
        WHERE a.user_id = p_user_id
    );
$$;

CREATE OR REPLACE FUNCTION public.community_member_row(p_group_id uuid, p_user_id uuid)
RETURNS public.community_group_members
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $$
DECLARE
    v_member public.community_group_members;
    v_role text := 'member';
BEGIN
    IF public.community_user_is_admin(p_user_id) THEN
        v_role := 'admin';
    END IF;

    INSERT INTO public.community_group_members (group_id, user_id, role)
    VALUES (p_group_id, p_user_id, v_role)
    ON CONFLICT (group_id, user_id) DO UPDATE
    SET role = CASE
        WHEN EXCLUDED.role = 'admin' THEN 'admin'
        ELSE community_group_members.role
    END
    RETURNING * INTO v_member;

    RETURN v_member;
END;
$$;

CREATE OR REPLACE FUNCTION public.community_member_is_banned(p_member public.community_group_members)
RETURNS boolean
LANGUAGE sql
STABLE
AS $$
    SELECT p_member.banned_at IS NOT NULL
       AND (p_member.banned_until IS NULL OR p_member.banned_until > now());
$$;

CREATE OR REPLACE FUNCTION public.community_member_is_muted(p_member public.community_group_members)
RETURNS boolean
LANGUAGE sql
STABLE
AS $$
    SELECT p_member.muted_until IS NOT NULL AND p_member.muted_until > now();
$$;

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
        'can_send', v_can_send,
        'send_block_reason', v_reason
    );
END;
$$;

CREATE OR REPLACE FUNCTION public.community_group_jsonb(p_group public.community_groups)
RETURNS jsonb
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $$
    SELECT jsonb_build_object(
        'id', p_group.id,
        'slug', p_group.slug,
        'name_ar', p_group.name_ar,
        'name_en', p_group.name_en,
        'description_ar', p_group.description_ar,
        'description_en', p_group.description_en,
        'avatar_url', p_group.avatar_url,
        'is_verified', p_group.is_verified,
        'announcement_mode', p_group.announcement_mode,
        'member_count', (
            SELECT count(*)
            FROM public.community_group_members m
            WHERE m.group_id = p_group.id
              AND NOT public.community_member_is_banned(m)
        )
    );
$$;

CREATE OR REPLACE FUNCTION public.community_can_moderate(p_group_id uuid, p_user_id uuid)
RETURNS boolean
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $$
DECLARE
    v_role text;
BEGIN
    IF public.community_user_is_admin(p_user_id) THEN
        RETURN true;
    END IF;
    SELECT role INTO v_role
    FROM public.community_group_members
    WHERE group_id = p_group_id AND user_id = p_user_id;
    RETURN v_role IN ('admin', 'owner');
END;
$$;

REVOKE ALL ON FUNCTION public.community_user_is_admin(uuid) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.community_member_row(uuid, uuid) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.community_member_is_banned(public.community_group_members) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.community_member_is_muted(public.community_group_members) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.community_membership_jsonb(public.community_groups, public.community_group_members, uuid) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.community_group_jsonb(public.community_groups) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.community_can_moderate(uuid, uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.community_user_is_admin(uuid) TO service_role;
GRANT EXECUTE ON FUNCTION public.community_member_row(uuid, uuid) TO service_role;
GRANT EXECUTE ON FUNCTION public.community_member_is_banned(public.community_group_members) TO service_role;
GRANT EXECUTE ON FUNCTION public.community_member_is_muted(public.community_group_members) TO service_role;
GRANT EXECUTE ON FUNCTION public.community_membership_jsonb(public.community_groups, public.community_group_members, uuid) TO service_role;
GRANT EXECUTE ON FUNCTION public.community_group_jsonb(public.community_groups) TO service_role;
GRANT EXECUTE ON FUNCTION public.community_can_moderate(uuid, uuid) TO service_role;

-- ------------------------------------------------------------
-- 4. Group info / membership RPCs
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

    RETURN jsonb_build_object(
        'success', true,
        'group', public.community_group_jsonb(v_group)
    );
END;
$$;

CREATE OR REPLACE FUNCTION public.ensure_community_membership(p_slug text)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $$
DECLARE
    v_uid uuid := auth.uid();
    v_group public.community_groups;
    v_member public.community_group_members;
    v_pinned public.community_messages;
BEGIN
    IF v_uid IS NULL THEN
        RETURN jsonb_build_object('success', false, 'error', 'unauthorized');
    END IF;

    SELECT * INTO v_group
    FROM public.community_groups
    WHERE slug = p_slug;

    IF NOT FOUND THEN
        RETURN jsonb_build_object('success', false, 'error', 'not_member');
    END IF;

    v_member := public.community_member_row(v_group.id, v_uid);

    SELECT * INTO v_pinned
    FROM public.community_messages
    WHERE group_id = v_group.id
      AND is_pinned = true
      AND is_deleted = false
    ORDER BY pinned_at DESC NULLS LAST, created_at DESC
    LIMIT 1;

    RETURN jsonb_build_object(
        'success', true,
        'group', public.community_group_jsonb(v_group),
        'membership', public.community_membership_jsonb(v_group, v_member, v_uid),
        'pinned_message', CASE
            WHEN v_pinned.id IS NULL THEN NULL
            ELSE jsonb_build_object(
                'id', v_pinned.id,
                'content', v_pinned.content,
                'sender_username', v_pinned.sender_username,
                'sender_display_name', v_pinned.sender_display_name,
                'created_at', v_pinned.created_at
            )
        END
    );
END;
$$;

REVOKE ALL ON FUNCTION public.get_community_group_info(text) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.ensure_community_membership(text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.get_community_group_info(text) TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.ensure_community_membership(text) TO authenticated, service_role;

-- ------------------------------------------------------------
-- 5. Messages
-- ------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.get_community_messages(
    p_group_id uuid,
    p_limit integer DEFAULT 50,
    p_before timestamptz DEFAULT NULL
)
RETURNS SETOF public.community_messages
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $$
BEGIN
    IF auth.uid() IS NULL THEN
        RETURN;
    END IF;

    IF NOT EXISTS (
        SELECT 1
        FROM public.community_group_members m
        WHERE m.group_id = p_group_id
          AND m.user_id = auth.uid()
    ) THEN
        RETURN;
    END IF;

    RETURN QUERY
    SELECT *
    FROM public.community_messages
    WHERE group_id = p_group_id
      AND is_deleted = false
      AND (p_before IS NULL OR created_at < p_before)
    ORDER BY created_at DESC
    LIMIT LEAST(GREATEST(COALESCE(p_limit, 50), 1), 200);
END;
$$;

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

    v_member := public.community_member_row(p_group_id, v_uid);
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
    ELSIF p_media_url IS NULL OR btrim(p_media_url) = '' THEN
        RETURN jsonb_build_object('success', false, 'error', 'invalid_message');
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

    IF NOT public.community_can_moderate(v_msg.group_id, v_uid) THEN
        RETURN jsonb_build_object('success', false, 'error', 'forbidden');
    END IF;

    UPDATE public.community_messages
    SET is_deleted = true,
        deleted_at = now(),
        deleted_by = v_uid,
        content = '',
        media_url = NULL,
        file_name = NULL,
        updated_at = now()
    WHERE id = p_message_id;

    RETURN jsonb_build_object('success', true);
END;
$$;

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

    IF NOT public.community_can_moderate(v_msg.group_id, v_uid) THEN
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

CREATE OR REPLACE FUNCTION public.set_community_announcement_mode(p_group_id uuid, p_enabled boolean)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $$
DECLARE
    v_uid uuid := auth.uid();
BEGIN
    IF v_uid IS NULL THEN
        RETURN jsonb_build_object('success', false, 'error', 'unauthorized');
    END IF;
    IF NOT public.community_can_moderate(p_group_id, v_uid) THEN
        RETURN jsonb_build_object('success', false, 'error', 'forbidden');
    END IF;

    UPDATE public.community_groups
    SET announcement_mode = COALESCE(p_enabled, false),
        updated_at = now()
    WHERE id = p_group_id;

    IF NOT FOUND THEN
        RETURN jsonb_build_object('success', false, 'error', 'not_member');
    END IF;

    RETURN jsonb_build_object('success', true);
END;
$$;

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

CREATE OR REPLACE FUNCTION public.get_community_members(p_group_id uuid)
RETURNS jsonb
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $$
DECLARE
    v_uid uuid := auth.uid();
BEGIN
    IF v_uid IS NULL THEN
        RETURN jsonb_build_object('success', false, 'error', 'unauthorized');
    END IF;
    IF NOT public.community_can_moderate(p_group_id, v_uid) THEN
        RETURN jsonb_build_object('success', false, 'error', 'forbidden');
    END IF;

    RETURN jsonb_build_object(
        'success', true,
        'members', COALESCE((
            SELECT jsonb_agg(
                jsonb_build_object(
                    'user_id', m.user_id,
                    'role', m.role,
                    'display_name', COALESCE(p.display_name, p.full_name),
                    'username', p.username,
                    'avatar_url', p.avatar_url,
                    'muted_until', m.muted_until,
                    'banned_at', m.banned_at,
                    'banned_until', m.banned_until,
                    'banned_reason', m.banned_reason,
                    'joined_at', m.joined_at
                )
                ORDER BY m.joined_at DESC
            )
            FROM public.community_group_members m
            LEFT JOIN public.profiles p ON p.id = m.user_id
            WHERE m.group_id = p_group_id
        ), '[]'::jsonb)
    );
END;
$$;

CREATE OR REPLACE FUNCTION public.mark_community_messages_read(p_group_id uuid)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $$
DECLARE
    v_uid uuid := auth.uid();
    v_count integer := 0;
BEGIN
    IF v_uid IS NULL THEN
        RETURN jsonb_build_object('success', false, 'error', 'unauthorized');
    END IF;

    UPDATE public.community_messages
    SET status = 'read',
        updated_at = now()
    WHERE group_id = p_group_id
      AND sender_id <> v_uid
      AND status <> 'read'
      AND is_deleted = false
      AND created_at > now() - interval '30 days';

    GET DIAGNOSTICS v_count = ROW_COUNT;
    RETURN jsonb_build_object('success', true, 'updated', v_count);
END;
$$;

REVOKE ALL ON FUNCTION public.get_community_messages(uuid, integer, timestamptz) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.send_community_message(uuid, text, text, text, text, integer, text, uuid) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.delete_community_message(uuid) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.toggle_community_message_pin(uuid) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.set_community_announcement_mode(uuid, boolean) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.moderate_community_member(uuid, uuid, text, text, integer) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.get_community_members(uuid) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.mark_community_messages_read(uuid) FROM PUBLIC, anon;

GRANT EXECUTE ON FUNCTION public.get_community_messages(uuid, integer, timestamptz) TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.send_community_message(uuid, text, text, text, text, integer, text, uuid) TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.delete_community_message(uuid) TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.toggle_community_message_pin(uuid) TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.set_community_announcement_mode(uuid, boolean) TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.moderate_community_member(uuid, uuid, text, text, integer) TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.get_community_members(uuid) TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.mark_community_messages_read(uuid) TO authenticated, service_role;

-- ------------------------------------------------------------
-- 6. Storage bucket for group images/PDFs
-- ------------------------------------------------------------
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
    'community-files',
    'community-files',
    true,
    10485760,
    ARRAY['image/png', 'image/jpeg', 'image/webp', 'image/gif', 'application/pdf']::text[]
)
ON CONFLICT (id) DO NOTHING;

DROP POLICY IF EXISTS community_files_read ON storage.objects;
CREATE POLICY community_files_read
    ON storage.objects
    FOR SELECT TO authenticated
    USING (bucket_id = 'community-files');

DROP POLICY IF EXISTS community_files_insert_own ON storage.objects;
CREATE POLICY community_files_insert_own
    ON storage.objects
    FOR INSERT TO authenticated
    WITH CHECK (
        bucket_id = 'community-files'
        AND (storage.foldername(name))[1] = auth.uid()::text
    );

DROP POLICY IF EXISTS community_files_update_own ON storage.objects;
CREATE POLICY community_files_update_own
    ON storage.objects
    FOR UPDATE TO authenticated
    USING (
        bucket_id = 'community-files'
        AND (storage.foldername(name))[1] = auth.uid()::text
    )
    WITH CHECK (
        bucket_id = 'community-files'
        AND (storage.foldername(name))[1] = auth.uid()::text
    );

DROP POLICY IF EXISTS community_files_delete_own ON storage.objects;
CREATE POLICY community_files_delete_own
    ON storage.objects
    FOR DELETE TO authenticated
    USING (
        bucket_id = 'community-files'
        AND (storage.foldername(name))[1] = auth.uid()::text
    );

-- ------------------------------------------------------------
-- 7. Realtime publication
-- ------------------------------------------------------------
DO $$
BEGIN
    IF EXISTS (SELECT 1 FROM pg_publication WHERE pubname = 'supabase_realtime') THEN
        IF NOT EXISTS (
            SELECT 1 FROM pg_publication_tables
            WHERE pubname = 'supabase_realtime' AND schemaname = 'public' AND tablename = 'community_groups'
        ) THEN
            ALTER PUBLICATION supabase_realtime ADD TABLE public.community_groups;
        END IF;
        IF NOT EXISTS (
            SELECT 1 FROM pg_publication_tables
            WHERE pubname = 'supabase_realtime' AND schemaname = 'public' AND tablename = 'community_group_members'
        ) THEN
            ALTER PUBLICATION supabase_realtime ADD TABLE public.community_group_members;
        END IF;
        IF NOT EXISTS (
            SELECT 1 FROM pg_publication_tables
            WHERE pubname = 'supabase_realtime' AND schemaname = 'public' AND tablename = 'community_messages'
        ) THEN
            ALTER PUBLICATION supabase_realtime ADD TABLE public.community_messages;
        END IF;
    END IF;
END $$;

COMMIT;

-- =====================================================================
-- Manual verification:
--   SELECT ensure_community_membership('al-nazir');
--   SELECT get_community_messages('<group-id>', 50, NULL);
--   SELECT send_community_message('<group-id>', 'hello', 'text');
-- =====================================================================
