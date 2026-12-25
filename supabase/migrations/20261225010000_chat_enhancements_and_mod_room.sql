-- ============================================================================
-- Chat Enhancements & Moderation Team Room
-- ----------------------------------------------------------------------------
-- 1) community_user_is_staff() helper (admin OR student-moderator OR instructor)
-- 2) Private "staff room" community group (kind = 'staff'), role-driven access
-- 3) Reactions: community_message_reactions + toggle_community_reaction RPC
-- 4) Mentions: send_community_message gains p_mention_usernames / p_mention_all
--    (@all is server-side restricted to platform admins)
-- 5) Realtime publication for reactions
-- ============================================================================

-- ---------------------------------------------------------------------------
-- 1) Staff helper
-- ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.community_user_is_staff(p_user_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $$
    SELECT p_user_id IS NOT NULL AND (
        public.community_user_is_admin(p_user_id)
        OR public.user_is_student_moderator(p_user_id)
        OR EXISTS (
            SELECT 1 FROM public.courses c WHERE c.instructor_id = p_user_id
        )
    );
$$;

REVOKE ALL ON FUNCTION public.community_user_is_staff(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.community_user_is_staff(uuid) TO authenticated, service_role;

-- ---------------------------------------------------------------------------
-- 2) Staff room group seed
-- ---------------------------------------------------------------------------
ALTER TABLE public.community_groups
    DROP CONSTRAINT IF EXISTS community_groups_kind_check;
ALTER TABLE public.community_groups
    ADD CONSTRAINT community_groups_kind_check
    CHECK (kind IN ('platform', 'batch', 'staff'));

INSERT INTO public.community_groups (
    slug, kind, name_ar, name_en, description_ar, description_en,
    avatar_url, is_verified
) VALUES (
    'staff-room', 'staff',
    'فريق الإشراف', 'Staff Room',
    'غرفة خاصة بفريق الإشراف: الأدمن، المدرسين، والمشرفين.',
    'Private room for the moderation team: admins, teachers and moderators.',
    '/brand-logo.png', true
)
ON CONFLICT DO NOTHING;

-- ---------------------------------------------------------------------------
-- 3) Membership / visibility functions — staff-kind aware
-- ---------------------------------------------------------------------------

-- ensure_community_membership: staff group is role-driven. Access is granted
-- on the fly for current staff and revoked (row deleted) for anyone whose
-- staff role was removed.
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
    v_request_status text;
    v_join_status text := 'none';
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

    SELECT * INTO v_member
    FROM public.community_group_members
    WHERE group_id = v_group.id AND user_id = v_uid;

    IF v_group.kind = 'staff' THEN
        -- Role-driven room: re-check the staff role on every call so revoked
        -- roles lose access immediately (stale rows are cleaned up).
        IF NOT public.community_user_is_staff(v_uid) THEN
            DELETE FROM public.community_group_members
            WHERE group_id = v_group.id AND user_id = v_uid;
            RETURN jsonb_build_object('success', false, 'error', 'not_member');
        END IF;
        IF v_member.user_id IS NULL THEN
            v_member := public.community_member_row(v_group.id, v_uid);
        END IF;
        v_join_status := 'member';
    ELSIF FOUND THEN
        v_join_status := 'member';
    ELSE
        SELECT r.status INTO v_request_status
        FROM public.community_join_requests r
        WHERE r.group_id = v_group.id AND r.user_id = v_uid;

        IF v_request_status = 'pending' THEN
            v_join_status := 'pending';
        ELSIF v_request_status = 'rejected' THEN
            v_join_status := 'rejected';
        ELSIF public.community_user_is_admin(v_uid) THEN
            -- Platform admins join groups on demand.
            v_member := public.community_member_row(v_group.id, v_uid);
            v_join_status := 'member';
        END IF;
    END IF;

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
        'membership', CASE
            WHEN v_member.user_id IS NULL THEN NULL
            ELSE public.community_membership_jsonb(v_group, v_member, v_uid)
        END,
        'join_status', v_join_status,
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

REVOKE ALL ON FUNCTION public.ensure_community_membership(text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.ensure_community_membership(text) TO authenticated, service_role;

-- get_community_group_info: staff groups only resolve for staff.
CREATE OR REPLACE FUNCTION public.get_community_group_info(p_slug text)
RETURNS jsonb
LANGUAGE plpgsql
STABLE SECURITY DEFINER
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

    IF v_group.kind = 'staff' THEN
        IF NOT public.community_user_is_staff(auth.uid()) THEN
            RETURN jsonb_build_object('success', false, 'error', 'not_member');
        END IF;
    ELSIF v_group.kind = 'batch'
       AND v_group.batch_key IS NOT NULL
       AND NOT public.community_user_is_admin(auth.uid()) THEN
        -- Batch groups are only visible to admins and to students of that
        -- exact batch. Same error shape as "not found" so existence is not
        -- leaked either way.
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

-- get_community_groups: include the staff room (auto-membership) for staff.
CREATE OR REPLACE FUNCTION public.get_community_groups()
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $$
DECLARE
    v_uid uuid := auth.uid();
    v_level text;
    v_system text;
    v_batch_slug text;
    v_group public.community_groups;
    v_member public.community_group_members;
    v_req_status text;
    v_status text;
    v_result jsonb := '[]'::jsonb;
    v_entry jsonb;
    v_is_staff boolean;
BEGIN
    IF v_uid IS NULL THEN
        RETURN jsonb_build_object('success', false, 'error', 'unauthorized');
    END IF;

    SELECT p.academic_level, p.academic_system
      INTO v_level, v_system
      FROM public.profiles p
     WHERE p.id = v_uid;

    v_is_staff := public.community_user_is_staff(v_uid);

    -- Ensure the caller's batch group exists (created lazily).
    IF v_level IS NOT NULL AND btrim(v_level) <> '' THEN
        v_batch_slug := public.community_batch_slug(v_level);
        INSERT INTO public.community_groups (
            slug, kind, batch_key, name_ar, name_en,
            description_ar, description_en, avatar_url, is_verified
        ) VALUES (
            v_batch_slug, 'batch', v_level,
            'مجموعة ' || v_level, 'Group ' || v_level,
            'مجموعة طلاب ' || v_level || ' على منصة الناظر',
            'Group for ' || v_level || ' students on Al-Nazir',
            '/brand-logo.png', true
        )
        ON CONFLICT DO NOTHING;
    END IF;

    FOR v_group IN
        SELECT *
        FROM public.community_groups g
        WHERE g.kind = 'platform'
           OR (g.kind = 'batch' AND g.batch_key IS NOT NULL AND g.batch_key = v_level)
           OR (g.kind = 'staff' AND v_is_staff)
        ORDER BY CASE g.kind WHEN 'staff' THEN 0 WHEN 'platform' THEN 1 ELSE 2 END,
                 CASE WHEN g.kind = 'platform' THEN 0 ELSE 1 END,
                 g.created_at
    LOOP
        SELECT * INTO v_member
        FROM public.community_group_members m
        WHERE m.group_id = v_group.id AND m.user_id = v_uid;

        -- Staff room: provision membership lazily for current staff.
        IF v_group.kind = 'staff' AND v_is_staff AND v_member.user_id IS NULL THEN
            v_member := public.community_member_row(v_group.id, v_uid);
        END IF;

        SELECT r.status INTO v_req_status
        FROM public.community_join_requests r
        WHERE r.group_id = v_group.id AND r.user_id = v_uid;

        v_status := CASE
            WHEN v_member.user_id IS NOT NULL
                 AND NOT public.community_member_is_banned(v_member) THEN 'member'
            WHEN v_member.user_id IS NOT NULL THEN 'banned'
            WHEN v_req_status = 'pending' THEN 'pending'
            WHEN v_req_status = 'rejected' THEN 'rejected'
            ELSE 'none'
        END;

        v_entry := jsonb_build_object(
            'group', public.community_group_jsonb(v_group),
            'status', v_status,
            'membership', CASE
                WHEN v_member.user_id IS NULL THEN NULL
                ELSE public.community_membership_jsonb(v_group, v_member, v_uid)
            END
        );
        v_result := v_result || jsonb_build_array(v_entry);
    END LOOP;

    RETURN jsonb_build_object('success', true, 'groups', v_result);
END;
$$;

REVOKE ALL ON FUNCTION public.get_community_groups() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.get_community_groups() TO authenticated, service_role;

-- get_community_messages: staff group requires a live staff role.
CREATE OR REPLACE FUNCTION public.get_community_messages(p_group_id uuid, p_limit integer DEFAULT 50, p_before timestamp with time zone DEFAULT NULL::timestamp with time zone)
RETURNS SETOF community_messages
LANGUAGE plpgsql
STABLE SECURITY DEFINER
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

    IF EXISTS (
        SELECT 1 FROM public.community_groups g
        WHERE g.id = p_group_id AND g.kind = 'staff'
    ) AND NOT public.community_user_is_staff(auth.uid()) THEN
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

REVOKE ALL ON FUNCTION public.get_community_messages(uuid, integer, timestamp with time zone) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.get_community_messages(uuid, integer, timestamp with time zone) TO authenticated, service_role;

-- RLS: staff-kind groups require a live staff role even for direct table reads
-- (covers realtime postgres_changes payloads).
DROP POLICY IF EXISTS community_messages_select_members ON public.community_messages;
CREATE POLICY community_messages_select_members
ON public.community_messages
FOR SELECT TO authenticated
USING (
    EXISTS (
        SELECT 1
        FROM public.community_group_members m
        JOIN public.community_groups g ON g.id = m.group_id
        WHERE m.group_id = community_messages.group_id
          AND m.user_id = auth.uid()
          AND (g.kind IS DISTINCT FROM 'staff' OR public.community_user_is_staff(auth.uid()))
    )
);

-- ---------------------------------------------------------------------------
-- 4) Reactions
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.community_message_reactions (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    message_id uuid NOT NULL REFERENCES public.community_messages(id) ON DELETE CASCADE,
    group_id uuid NOT NULL REFERENCES public.community_groups(id) ON DELETE CASCADE,
    user_id uuid NOT NULL,
    emoji text NOT NULL CHECK (emoji IN ('👍', '❤️', '✅', '💡')),
    created_at timestamptz NOT NULL DEFAULT now(),
    UNIQUE (message_id, user_id, emoji)
);

CREATE INDEX IF NOT EXISTS community_message_reactions_message_idx
    ON public.community_message_reactions (message_id);
CREATE INDEX IF NOT EXISTS community_message_reactions_group_idx
    ON public.community_message_reactions (group_id);

ALTER TABLE public.community_message_reactions ENABLE ROW LEVEL SECURITY;

-- Read: same membership rule as messages (staff-kind requires live staff role).
DROP POLICY IF EXISTS community_reactions_select ON public.community_message_reactions;
CREATE POLICY community_reactions_select
ON public.community_message_reactions
FOR SELECT TO authenticated
USING (
    public.community_user_is_admin(auth.uid())
    OR EXISTS (
        SELECT 1
        FROM public.community_group_members m
        JOIN public.community_groups g ON g.id = m.group_id
        WHERE m.group_id = community_message_reactions.group_id
          AND m.user_id = auth.uid()
          AND (g.kind IS DISTINCT FROM 'staff' OR public.community_user_is_staff(auth.uid()))
    )
);

-- Write: own rows only, and only while still an eligible member.
DROP POLICY IF EXISTS community_reactions_insert ON public.community_message_reactions;
CREATE POLICY community_reactions_insert
ON public.community_message_reactions
FOR INSERT TO authenticated
WITH CHECK (
    user_id = auth.uid()
    AND (
        public.community_user_is_admin(auth.uid())
        OR EXISTS (
            SELECT 1
            FROM public.community_group_members m
            JOIN public.community_groups g ON g.id = m.group_id
            WHERE m.group_id = community_message_reactions.group_id
              AND m.user_id = auth.uid()
              AND (g.kind IS DISTINCT FROM 'staff' OR public.community_user_is_staff(auth.uid()))
        )
    )
);

DROP POLICY IF EXISTS community_reactions_delete ON public.community_message_reactions;
CREATE POLICY community_reactions_delete
ON public.community_message_reactions
FOR DELETE TO authenticated
USING (user_id = auth.uid());

-- Toggle RPC: validates membership + staff role server-side, returns the
-- aggregated reaction summary for the message.
CREATE OR REPLACE FUNCTION public.toggle_community_reaction(p_message_id uuid, p_emoji text)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $$
DECLARE
    v_uid uuid := auth.uid();
    v_msg public.community_messages;
    v_removed boolean := false;
    v_reactions jsonb;
BEGIN
    IF v_uid IS NULL THEN
        RETURN jsonb_build_object('success', false, 'error', 'unauthorized');
    END IF;

    IF p_emoji IS NULL OR p_emoji NOT IN ('👍', '❤️', '✅', '💡') THEN
        RETURN jsonb_build_object('success', false, 'error', 'invalid_reaction');
    END IF;

    SELECT * INTO v_msg
    FROM public.community_messages
    WHERE id = p_message_id AND is_deleted = false;

    IF NOT FOUND THEN
        RETURN jsonb_build_object('success', false, 'error', 'not_found');
    END IF;

    -- Membership (+ live staff role for the staff room) required.
    IF NOT EXISTS (
        SELECT 1
        FROM public.community_group_members m
        JOIN public.community_groups g ON g.id = m.group_id
        WHERE m.group_id = v_msg.group_id
          AND m.user_id = v_uid
          AND (g.kind IS DISTINCT FROM 'staff' OR public.community_user_is_staff(v_uid))
    ) AND NOT public.community_user_is_admin(v_uid) THEN
        RETURN jsonb_build_object('success', false, 'error', 'not_member');
    END IF;

    DELETE FROM public.community_message_reactions
    WHERE message_id = p_message_id
      AND user_id = v_uid
      AND emoji = p_emoji;
    GET DIAGNOSTICS v_removed = ROW_COUNT;
    v_removed := v_removed > 0;

    IF NOT v_removed THEN
        INSERT INTO public.community_message_reactions (message_id, group_id, user_id, emoji)
        VALUES (p_message_id, v_msg.group_id, v_uid, p_emoji)
        ON CONFLICT (message_id, user_id, emoji) DO NOTHING;
    END IF;

    SELECT COALESCE(jsonb_agg(jsonb_build_object(
               'emoji', emoji,
               'count', cnt,
               'user_ids', uids
           )), '[]'::jsonb)
    INTO v_reactions
    FROM (
        SELECT r.emoji,
               count(*) AS cnt,
               jsonb_agg(r.user_id) AS uids
        FROM public.community_message_reactions r
        WHERE r.message_id = p_message_id
        GROUP BY r.emoji
    ) agg;

    RETURN jsonb_build_object(
        'success', true,
        'reacted', NOT v_removed,
        'reactions', v_reactions
    );
END;
$$;

REVOKE ALL ON FUNCTION public.toggle_community_reaction(uuid, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.toggle_community_reaction(uuid, text) TO authenticated, service_role;

-- Realtime: reaction changes stream to group members (RLS still applies).
DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM pg_publication_tables
        WHERE pubname = 'supabase_realtime'
          AND schemaname = 'public'
          AND tablename = 'community_message_reactions'
    ) THEN
        ALTER PUBLICATION supabase_realtime ADD TABLE public.community_message_reactions;
    END IF;
END $$;

-- ---------------------------------------------------------------------------
-- 5) send_community_message: staff guard + mention notifications
--    (p_mention_usernames: client-parsed @username list — content itself is an
--     encrypted envelope so mentions cannot be extracted server-side;
--     p_mention_all is restricted to platform admins.)
-- ---------------------------------------------------------------------------
-- Drop the previous 9-arg overload so the staff-room guard and mention
-- handling cannot be bypassed through the legacy signature.
DROP FUNCTION IF EXISTS public.send_community_message(uuid, text, text, text, text, integer, text, uuid, text);

CREATE OR REPLACE FUNCTION public.send_community_message(
    p_group_id uuid,
    p_content text,
    p_message_type text DEFAULT 'text',
    p_media_url text DEFAULT NULL,
    p_file_name text DEFAULT NULL,
    p_file_size integer DEFAULT NULL,
    p_mime_type text DEFAULT NULL,
    p_reply_to_id uuid DEFAULT NULL,
    p_reply_to_content text DEFAULT NULL,
    p_mention_usernames text[] DEFAULT NULL,
    p_mention_all boolean DEFAULT false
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
    v_is_staff_room boolean;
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

    v_is_staff_room := v_group.kind = 'staff';

    -- Staff room: live staff role required on every send (revocation is
    -- immediate); stale membership rows are cleaned up.
    IF v_is_staff_room AND NOT public.community_user_is_staff(v_uid) THEN
        DELETE FROM public.community_group_members
        WHERE group_id = p_group_id AND user_id = v_uid;
        RETURN jsonb_build_object('success', false, 'error', 'not_member');
    END IF;

    SELECT * INTO v_member
    FROM public.community_group_members
    WHERE group_id = p_group_id AND user_id = v_uid;

    IF NOT FOUND THEN
        IF public.community_user_is_admin(v_uid)
           OR (v_is_staff_room AND public.community_user_is_staff(v_uid)) THEN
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

    -- @الكل is restricted to platform admins (server-side enforcement).
    IF COALESCE(p_mention_all, false) AND NOT public.community_user_is_admin(v_uid) THEN
        RETURN jsonb_build_object('success', false, 'error', 'forbidden');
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

    -- Mention notifications. Message content is an encrypted envelope, so the
    -- notification carries a generic text + deep link (no plaintext leak).
    IF COALESCE(p_mention_all, false) THEN
        INSERT INTO public.notifications (
            user_id, user_email, title, message, type, priority,
            action_url, action_type, related_content_type, related_content_id,
            sender_id, sender_name, icon_type
        )
        SELECT m.user_id, u.email,
               'إشارة عامة في فريق الإشراف',
               COALESCE(v_display_name, 'أحد الأعضاء') || ' أشار إليك في رسالة بفريق الإشراف (@الكل)',
               'mention', 'high',
               '/community?group=staff-room', 'navigate',
               'community_group', p_group_id,
               v_uid, v_display_name, 'mention'
        FROM public.community_group_members m
        JOIN auth.users u ON u.id = m.user_id
        WHERE m.group_id = p_group_id
          AND m.user_id <> v_uid;
    ELSIF p_mention_usernames IS NOT NULL AND array_length(p_mention_usernames, 1) > 0 THEN
        INSERT INTO public.notifications (
            user_id, user_email, title, message, type, priority,
            action_url, action_type, related_content_type, related_content_id,
            sender_id, sender_name, icon_type
        )
        SELECT p.id, u.email,
               'إشارة في فريق الإشراف',
               COALESCE(v_display_name, 'أحد الأعضاء') || ' أشار إليك في رسالة بفريق الإشراف',
               'mention', 'normal',
               '/community?group=staff-room', 'navigate',
               'community_group', p_group_id,
               v_uid, v_display_name, 'mention'
        FROM public.profiles p
        JOIN auth.users u ON u.id = p.id
        WHERE lower(p.username) IN (
                SELECT lower(btrim(x))
                FROM unnest(p_mention_usernames) AS x
                WHERE btrim(x) <> ''
              )
          AND p.id <> v_uid
          AND EXISTS (
              SELECT 1 FROM public.community_group_members m
              WHERE m.group_id = p_group_id AND m.user_id = p.id
          );
    END IF;

    RETURN jsonb_build_object('success', true, 'message', to_jsonb(v_msg));
END;
$$;

REVOKE ALL ON FUNCTION public.send_community_message(uuid, text, text, text, text, integer, text, uuid, text, text[], boolean) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.send_community_message(uuid, text, text, text, text, integer, text, uuid, text, text[], boolean) TO authenticated, service_role;

-- get_community_messages_by_ids: same live-staff-role guard for the staff room
-- (used by the realtime fetch path).
CREATE OR REPLACE FUNCTION public.get_community_messages_by_ids(p_ids uuid[])
RETURNS SETOF community_messages
LANGUAGE plpgsql
STABLE SECURITY DEFINER
SET search_path = pg_catalog, public
AS $$
BEGIN
    IF auth.uid() IS NULL THEN
        RETURN;
    END IF;
    IF p_ids IS NULL OR cardinality(p_ids) = 0 THEN
        RETURN;
    END IF;

    RETURN QUERY
    SELECT *
    FROM public.community_messages cm
    WHERE cm.id = ANY (p_ids)
      AND cm.is_deleted = false
      AND EXISTS (
          SELECT 1
          FROM public.community_group_members m
          WHERE m.group_id = cm.group_id
            AND m.user_id = auth.uid()
      )
      AND (
          NOT EXISTS (
              SELECT 1 FROM public.community_groups g
              WHERE g.id = cm.group_id AND g.kind = 'staff'
          )
          OR public.community_user_is_staff(auth.uid())
      )
      AND cardinality(p_ids) <= 200;
END;
$$;

REVOKE ALL ON FUNCTION public.get_community_messages_by_ids(uuid[]) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.get_community_messages_by_ids(uuid[]) TO authenticated, service_role;
