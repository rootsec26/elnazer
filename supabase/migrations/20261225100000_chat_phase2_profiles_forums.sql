-- Phase 2: chat profiles (bio / avatar preset / status chip) +
-- announcements & forum group kinds + Q&A threads.

-- ============================================================
-- 1) Profile identity fields (no personal photos — presets only)
-- ============================================================
ALTER TABLE public.profiles
    ADD COLUMN IF NOT EXISTS bio text,
    ADD COLUMN IF NOT EXISTS avatar_preset text,
    ADD COLUMN IF NOT EXISTS status_chip text;

-- Server-side validated profile update. Bio rejects URLs, social handles
-- and phone numbers; preset/chip are whitelisted keys (labels live in UI).
CREATE OR REPLACE FUNCTION public.update_my_chat_profile(
    p_bio text DEFAULT NULL,
    p_avatar_preset text DEFAULT NULL,
    p_status_chip text DEFAULT NULL
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $$
DECLARE
    v_uid uuid := auth.uid();
    v_bio text := NULLIF(btrim(COALESCE(p_bio, '')), '');
    v_presets text[] := ARRAY['sunset','ocean','forest','grape','midnight','peach','mint','rose'];
    v_chips text[] := ARRAY['studying','open_to_questions','final_review'];
BEGIN
    IF v_uid IS NULL THEN
        RETURN jsonb_build_object('success', false, 'error', 'unauthorized');
    END IF;

    IF v_bio IS NOT NULL THEN
        IF char_length(v_bio) > 120 THEN
            RETURN jsonb_build_object('success', false, 'error', 'bio_too_long');
        END IF;
        -- No links / social handles / phone numbers in bios.
        IF v_bio ~* '(https?://|www\.|t\.me/|wa\.me|whatsapp|telegram|instagram|insta)' THEN
            RETURN jsonb_build_object('success', false, 'error', 'bio_links_not_allowed');
        END IF;
        IF v_bio ~ '([0-9][0-9 +\-]{6,}[0-9])' THEN
            RETURN jsonb_build_object('success', false, 'error', 'bio_phone_not_allowed');
        END IF;
    END IF;

    IF p_avatar_preset IS NOT NULL AND NOT (p_avatar_preset = ANY(v_presets)) THEN
        RETURN jsonb_build_object('success', false, 'error', 'invalid_preset');
    END IF;
    IF p_status_chip IS NOT NULL AND NOT (p_status_chip = ANY(v_chips)) THEN
        RETURN jsonb_build_object('success', false, 'error', 'invalid_chip');
    END IF;

    UPDATE public.profiles
    SET bio = v_bio,
        avatar_preset = NULLIF(p_avatar_preset, ''),
        status_chip = NULLIF(p_status_chip, ''),
        updated_at = now()
    WHERE id = v_uid;

    RETURN jsonb_build_object('success', true);
END;
$$;

REVOKE ALL ON FUNCTION public.update_my_chat_profile(text, text, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.update_my_chat_profile(text, text, text) TO authenticated, service_role;

-- Lightweight profile card for tapping a classmate's name inside chat.
-- Requires the caller to share at least one group with the target (or be
-- staff/admin) so profiles can't be enumerated.
CREATE OR REPLACE FUNCTION public.get_chat_profile_card(p_user_id uuid)
RETURNS jsonb
LANGUAGE plpgsql
STABLE SECURITY DEFINER
SET search_path = pg_catalog, public
AS $$
DECLARE
    v_uid uuid := auth.uid();
    v_p public.profiles;
    v_badges jsonb := '[]'::jsonb;
    v_admin_role text;
BEGIN
    IF v_uid IS NULL OR p_user_id IS NULL THEN
        RETURN jsonb_build_object('success', false, 'error', 'unauthorized');
    END IF;

    IF NOT public.community_user_is_staff(v_uid)
       AND NOT EXISTS (
           SELECT 1
           FROM public.community_group_members a
           JOIN public.community_group_members b
             ON b.group_id = a.group_id AND b.user_id = p_user_id
           WHERE a.user_id = v_uid
       ) THEN
        RETURN jsonb_build_object('success', false, 'error', 'forbidden');
    END IF;

    SELECT * INTO v_p FROM public.profiles WHERE id = p_user_id;
    IF NOT FOUND THEN
        RETURN jsonb_build_object('success', false, 'error', 'not_found');
    END IF;

    SELECT a.role INTO v_admin_role FROM public.admins a WHERE a.user_id = p_user_id AND a.is_active;

    IF v_admin_role = 'super_admin' THEN
        v_badges := v_badges || '"founder"'::jsonb;
    ELSIF v_admin_role IS NOT NULL OR v_p.role IN ('admin', 'owner', 'super_admin') THEN
        v_badges := v_badges || '"master"'::jsonb;
    END IF;
    IF public.community_user_is_staff(p_user_id) AND v_admin_role IS NULL THEN
        v_badges := v_badges || '"staff"'::jsonb;
    END IF;
    IF COALESCE(v_p.is_moderator, false) THEN
        v_badges := v_badges || '"student_mod"'::jsonb;
    END IF;

    RETURN jsonb_build_object(
        'success', true,
        'user_id', v_p.id,
        'display_name', COALESCE(v_p.display_name, v_p.full_name),
        'username', v_p.username,
        'avatar_url', v_p.avatar_url,
        'avatar_preset', v_p.avatar_preset,
        'bio', v_p.bio,
        'status_chip', v_p.status_chip,
        'academic_level', v_p.academic_level,
        'badges', v_badges
    );
END;
$$;

REVOKE ALL ON FUNCTION public.get_chat_profile_card(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.get_chat_profile_card(uuid) TO authenticated, service_role;

-- ============================================================
-- 2) New group kinds: announcements (staff-only posting) + forum (Q&A)
-- ============================================================
ALTER TABLE public.community_groups
    DROP CONSTRAINT IF EXISTS community_groups_kind_check;
ALTER TABLE public.community_groups
    ADD CONSTRAINT community_groups_kind_check
    CHECK (kind IN ('platform', 'batch', 'staff', 'announcements', 'forum'));

-- Seed the two built-in spaces (idempotent).
INSERT INTO public.community_groups (
    slug, kind, name_ar, name_en, description_ar, description_en,
    avatar_url, is_verified, announcement_mode
) VALUES
    ('official-announcements', 'announcements',
     'القنوات الرسمية', 'Official Channels',
     'مواعيد المراجعات وبنك الملخصات وملفات الـ PDF — قراءة للجميع، النشر للفريق فقط',
     'Review schedules, summary bank and PDFs — read for everyone, posted by staff only',
     '/brand-logo.png', true, true),
    ('qa-forum', 'forum',
     'منتدى الأسئلة', 'Q&A Forum',
     'اسأل أي سؤال كـ Thread مستقل والردود تتجمع جواه — فريق الإشراف بيعلّم الحلول المعتمدة',
     'Ask any question as its own thread — staff marks accepted answers',
     '/brand-logo.png', true, false)
ON CONFLICT (slug) DO NOTHING;

-- membership_jsonb: announcements groups are read-only for non-staff.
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
    ELSIF p_group.kind = 'announcements' AND NOT public.community_user_is_staff(p_user_id) THEN
        v_reason := 'announcement';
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

-- ensure_community_membership: announcements/forum are open to every
-- signed-in user (auto-membership, like the staff room is for staff).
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
        IF NOT public.community_user_is_staff(v_uid) THEN
            DELETE FROM public.community_group_members
            WHERE group_id = v_group.id AND user_id = v_uid;
            RETURN jsonb_build_object('success', false, 'error', 'not_member');
        END IF;
        IF v_member.user_id IS NULL THEN
            v_member := public.community_member_row(v_group.id, v_uid);
        END IF;
        v_join_status := 'member';
    ELSIF v_group.kind IN ('announcements', 'forum') THEN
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
            v_member := public.community_member_row(v_group.id, v_uid);
            v_join_status := 'member';
        END IF;
    END IF;

    SELECT * INTO v_pinned
    FROM public.community_messages
    WHERE group_id = v_group.id
      AND is_pinned = true
      AND is_deleted = false
      AND thread_id IS NULL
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

-- get_community_group_info: announcements/forum visible to all members.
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

-- get_community_groups: include announcements/forum for everyone, ordered
-- official channels -> batch -> forum -> staff.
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
        WHERE g.kind IN ('platform', 'announcements', 'forum')
           OR (g.kind = 'batch' AND g.batch_key IS NOT NULL AND g.batch_key = v_level)
           OR (g.kind = 'staff' AND v_is_staff)
        ORDER BY CASE g.kind
                     WHEN 'announcements' THEN 0
                     WHEN 'platform' THEN 1
                     WHEN 'batch' THEN 2
                     WHEN 'forum' THEN 3
                     ELSE 4 END,
                 CASE WHEN g.kind = 'platform' THEN 0 ELSE 1 END,
                 g.created_at
    LOOP
        SELECT * INTO v_member
        FROM public.community_group_members m
        WHERE m.group_id = v_group.id AND m.user_id = v_uid;

        IF v_group.kind = 'staff' AND v_is_staff AND v_member.user_id IS NULL THEN
            v_member := public.community_member_row(v_group.id, v_uid);
        END IF;
        IF v_group.kind IN ('announcements', 'forum') AND v_member.user_id IS NULL THEN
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

-- ============================================================
-- 3) Forum threads
-- ============================================================
ALTER TABLE public.community_messages
    ADD COLUMN IF NOT EXISTS thread_id uuid;

CREATE INDEX IF NOT EXISTS community_messages_thread_idx
    ON public.community_messages (thread_id, created_at DESC)
    WHERE thread_id IS NOT NULL;

CREATE TABLE IF NOT EXISTS public.community_threads (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    group_id uuid NOT NULL REFERENCES public.community_groups(id) ON DELETE CASCADE,
    author_id uuid NOT NULL,
    title text NOT NULL,
    is_solved boolean NOT NULL DEFAULT false,
    solved_by uuid,
    solved_at timestamptz,
    created_at timestamptz NOT NULL DEFAULT now(),
    updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS community_threads_group_idx
    ON public.community_threads (group_id, created_at DESC);

ALTER TABLE public.community_threads ENABLE ROW LEVEL SECURITY;

-- Read: group members only (same rule as messages, incl. staff-kind guard).
DROP POLICY IF EXISTS community_threads_select_members ON public.community_threads;
CREATE POLICY community_threads_select_members
ON public.community_threads
FOR SELECT TO authenticated
USING (
    EXISTS (
        SELECT 1
        FROM public.community_group_members m
        JOIN public.community_groups g ON g.id = m.group_id
        WHERE m.group_id = community_threads.group_id
          AND m.user_id = auth.uid()
          AND (g.kind IS DISTINCT FROM 'staff' OR public.community_user_is_staff(auth.uid()))
    )
);
-- No INSERT/UPDATE/DELETE policies: writes go through SECURITY DEFINER RPCs.

-- get_community_messages: top-level feed excludes thread replies.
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
      AND thread_id IS NULL
      AND (p_before IS NULL OR created_at < p_before)
    ORDER BY created_at DESC
    LIMIT LEAST(GREATEST(COALESCE(p_limit, 50), 1), 200);
END;
$$;

REVOKE ALL ON FUNCTION public.get_community_messages(uuid, integer, timestamp with time zone) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.get_community_messages(uuid, integer, timestamp with time zone) TO authenticated, service_role;

-- Create a thread (title arrives as an encrypted envelope from the gateway).
CREATE OR REPLACE FUNCTION public.community_create_thread(p_group_id uuid, p_title text)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $$
DECLARE
    v_uid uuid := auth.uid();
    v_group public.community_groups;
    v_member public.community_group_members;
    v_title text := btrim(COALESCE(p_title, ''));
    v_thread public.community_threads;
BEGIN
    IF v_uid IS NULL THEN
        RETURN jsonb_build_object('success', false, 'error', 'unauthorized');
    END IF;

    SELECT * INTO v_group FROM public.community_groups WHERE id = p_group_id;
    IF NOT FOUND OR v_group.kind <> 'forum' THEN
        RETURN jsonb_build_object('success', false, 'error', 'not_member');
    END IF;

    SELECT * INTO v_member
    FROM public.community_group_members
    WHERE group_id = p_group_id AND user_id = v_uid;
    IF NOT FOUND THEN
        RETURN jsonb_build_object('success', false, 'error', 'join_required');
    END IF;
    IF public.community_member_is_banned(v_member) THEN
        RETURN jsonb_build_object('success', false, 'error', 'banned');
    END IF;
    IF public.community_member_is_muted(v_member) THEN
        RETURN jsonb_build_object('success', false, 'error', 'muted');
    END IF;

    IF char_length(v_title) < 3 OR char_length(v_title) > 400 THEN
        RETURN jsonb_build_object('success', false, 'error', 'invalid_message');
    END IF;
    IF NOT public.community_is_valid_envelope(v_title) THEN
        RETURN jsonb_build_object('success', false, 'error', 'invalid_message');
    END IF;

    INSERT INTO public.community_threads (group_id, author_id, title)
    VALUES (p_group_id, v_uid, v_title)
    RETURNING * INTO v_thread;

    RETURN jsonb_build_object('success', true, 'thread', to_jsonb(v_thread));
END;
$$;

REVOKE ALL ON FUNCTION public.community_create_thread(uuid, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.community_create_thread(uuid, text) TO authenticated, service_role;

-- List threads for a forum group (member-gated).
CREATE OR REPLACE FUNCTION public.community_list_threads(p_group_id uuid, p_limit integer DEFAULT 50, p_before timestamp with time zone DEFAULT NULL::timestamp with time zone)
RETURNS jsonb
LANGUAGE plpgsql
STABLE SECURITY DEFINER
SET search_path = pg_catalog, public
AS $$
DECLARE
    v_uid uuid := auth.uid();
BEGIN
    IF v_uid IS NULL THEN
        RETURN jsonb_build_object('success', false, 'error', 'unauthorized');
    END IF;
    IF NOT EXISTS (
        SELECT 1 FROM public.community_group_members m
        WHERE m.group_id = p_group_id AND m.user_id = v_uid
    ) THEN
        RETURN jsonb_build_object('success', false, 'error', 'not_member');
    END IF;

    RETURN jsonb_build_object(
        'success', true,
        'threads', COALESCE((
            SELECT jsonb_agg(row_data ORDER BY row_data->>'created_at' DESC)
            FROM (
                SELECT jsonb_build_object(
                    'id', t.id,
                    'group_id', t.group_id,
                    'author_id', t.author_id,
                    'title', t.title,
                    'is_solved', t.is_solved,
                    'solved_by', t.solved_by,
                    'solved_at', t.solved_at,
                    'created_at', t.created_at,
                    'updated_at', t.updated_at,
                    'author_name', COALESCE(ap.display_name, ap.full_name),
                    'author_username', ap.username,
                    'reply_count', COALESCE(rc.cnt, 0),
                    'last_reply_at', rc.last_at
                ) AS row_data
                FROM public.community_threads t
                LEFT JOIN public.profiles ap ON ap.id = t.author_id
                LEFT JOIN LATERAL (
                    SELECT count(*) AS cnt, max(m.created_at) AS last_at
                    FROM public.community_messages m
                    WHERE m.thread_id = t.id AND m.is_deleted = false
                ) rc ON true
                WHERE t.group_id = p_group_id
                  AND (p_before IS NULL OR t.created_at < p_before)
                ORDER BY t.created_at DESC
                LIMIT LEAST(GREATEST(COALESCE(p_limit, 50), 1), 100)
            ) sub
        ), '[]'::jsonb)
    );
END;
$$;

REVOKE ALL ON FUNCTION public.community_list_threads(uuid, integer, timestamp with time zone) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.community_list_threads(uuid, integer, timestamp with time zone) TO authenticated, service_role;

-- Single thread row (member-gated).
CREATE OR REPLACE FUNCTION public.community_get_thread(p_thread_id uuid)
RETURNS jsonb
LANGUAGE plpgsql
STABLE SECURITY DEFINER
SET search_path = pg_catalog, public
AS $$
DECLARE
    v_uid uuid := auth.uid();
    v_thread public.community_threads;
BEGIN
    IF v_uid IS NULL THEN
        RETURN jsonb_build_object('success', false, 'error', 'unauthorized');
    END IF;
    SELECT * INTO v_thread FROM public.community_threads WHERE id = p_thread_id;
    IF NOT FOUND THEN
        RETURN jsonb_build_object('success', false, 'error', 'not_found');
    END IF;
    IF NOT EXISTS (
        SELECT 1 FROM public.community_group_members m
        WHERE m.group_id = v_thread.group_id AND m.user_id = v_uid
    ) THEN
        RETURN jsonb_build_object('success', false, 'error', 'not_member');
    END IF;
    RETURN jsonb_build_object('success', true, 'thread', to_jsonb(v_thread));
END;
$$;

REVOKE ALL ON FUNCTION public.community_get_thread(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.community_get_thread(uuid) TO authenticated, service_role;

-- Replies inside a thread (member of the thread's group).
CREATE OR REPLACE FUNCTION public.community_get_thread_messages(p_thread_id uuid, p_limit integer DEFAULT 80, p_before timestamp with time zone DEFAULT NULL::timestamp with time zone)
RETURNS SETOF community_messages
LANGUAGE plpgsql
STABLE SECURITY DEFINER
SET search_path = pg_catalog, public
AS $$
DECLARE
    v_group_id uuid;
BEGIN
    IF auth.uid() IS NULL THEN
        RETURN;
    END IF;
    SELECT group_id INTO v_group_id FROM public.community_threads WHERE id = p_thread_id;
    IF v_group_id IS NULL THEN
        RETURN;
    END IF;
    IF NOT EXISTS (
        SELECT 1 FROM public.community_group_members m
        WHERE m.group_id = v_group_id AND m.user_id = auth.uid()
    ) THEN
        RETURN;
    END IF;

    RETURN QUERY
    SELECT *
    FROM public.community_messages
    WHERE thread_id = p_thread_id
      AND is_deleted = false
      AND (p_before IS NULL OR created_at < p_before)
    ORDER BY created_at DESC
    LIMIT LEAST(GREATEST(COALESCE(p_limit, 80), 1), 200);
END;
$$;

REVOKE ALL ON FUNCTION public.community_get_thread_messages(uuid, integer, timestamp with time zone) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.community_get_thread_messages(uuid, integer, timestamp with time zone) TO authenticated, service_role;

-- Mark a thread solved/unsolved — author or staff only.
CREATE OR REPLACE FUNCTION public.community_solve_thread(p_thread_id uuid, p_solved boolean DEFAULT true)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $$
DECLARE
    v_uid uuid := auth.uid();
    v_thread public.community_threads;
BEGIN
    IF v_uid IS NULL THEN
        RETURN jsonb_build_object('success', false, 'error', 'unauthorized');
    END IF;
    SELECT * INTO v_thread FROM public.community_threads WHERE id = p_thread_id;
    IF NOT FOUND THEN
        RETURN jsonb_build_object('success', false, 'error', 'not_found');
    END IF;
    IF v_thread.author_id <> v_uid AND NOT public.community_user_is_staff(v_uid) THEN
        RETURN jsonb_build_object('success', false, 'error', 'forbidden');
    END IF;

    UPDATE public.community_threads
    SET is_solved = COALESCE(p_solved, true),
        solved_by = CASE WHEN COALESCE(p_solved, true) THEN v_uid ELSE NULL END,
        solved_at = CASE WHEN COALESCE(p_solved, true) THEN now() ELSE NULL END,
        updated_at = now()
    WHERE id = p_thread_id
    RETURNING * INTO v_thread;

    RETURN jsonb_build_object('success', true, 'thread', to_jsonb(v_thread));
END;
$$;

REVOKE ALL ON FUNCTION public.community_solve_thread(uuid, boolean) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.community_solve_thread(uuid, boolean) TO authenticated, service_role;

-- ============================================================
-- 4) send_community_message: +p_thread_id, announcements & forum rules
-- ============================================================
DROP FUNCTION IF EXISTS public.send_community_message(uuid, text, text, text, text, integer, text, uuid, text, text[], boolean);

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
    p_mention_all boolean DEFAULT false,
    p_thread_id uuid DEFAULT NULL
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
    v_thread public.community_threads;
BEGIN
    IF v_uid IS NULL THEN
        RETURN jsonb_build_object('success', false, 'error', 'unauthorized');
    END IF;

    SELECT * INTO v_group FROM public.community_groups WHERE id = p_group_id;
    IF NOT FOUND THEN
        RETURN jsonb_build_object('success', false, 'error', 'not_member');
    END IF;

    v_is_staff_room := v_group.kind = 'staff';

    IF v_is_staff_room AND NOT public.community_user_is_staff(v_uid) THEN
        DELETE FROM public.community_group_members
        WHERE group_id = p_group_id AND user_id = v_uid;
        RETURN jsonb_build_object('success', false, 'error', 'not_member');
    END IF;

    -- Announcements channels: only staff (incl. platform admins) may post.
    IF v_group.kind = 'announcements' AND NOT public.community_user_is_staff(v_uid) THEN
        RETURN jsonb_build_object('success', false, 'error', 'announcement_mode');
    END IF;

    -- Forum groups only accept replies inside threads.
    IF v_group.kind = 'forum' AND p_thread_id IS NULL THEN
        RETURN jsonb_build_object('success', false, 'error', 'forum_use_threads');
    END IF;

    SELECT * INTO v_member
    FROM public.community_group_members
    WHERE group_id = p_group_id AND user_id = v_uid;

    IF NOT FOUND THEN
        IF public.community_user_is_admin(v_uid)
           OR (v_group.kind IN ('staff', 'announcements', 'forum') AND public.community_user_is_staff(v_uid))
           OR v_group.kind IN ('announcements', 'forum') THEN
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
    IF v_group.announcement_mode AND NOT v_is_admin
       AND v_group.kind <> 'announcements' THEN
        RETURN jsonb_build_object('success', false, 'error', 'announcement_mode');
    END IF;

    IF p_message_type NOT IN ('text', 'image', 'file') THEN
        RETURN jsonb_build_object('success', false, 'error', 'invalid_message');
    END IF;

    IF COALESCE(p_mention_all, false) AND NOT public.community_user_is_admin(v_uid) THEN
        RETURN jsonb_build_object('success', false, 'error', 'forbidden');
    END IF;

    -- Thread replies must point at a live thread in the same group.
    IF p_thread_id IS NOT NULL THEN
        SELECT * INTO v_thread
        FROM public.community_threads
        WHERE id = p_thread_id AND group_id = p_group_id;
        IF NOT FOUND THEN
            RETURN jsonb_build_object('success', false, 'error', 'not_found');
        END IF;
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
        sender_is_admin, sender_is_moderator, thread_id
    ) VALUES (
        p_group_id, v_uid, v_content, p_message_type,
        p_media_url, p_file_name, p_file_size, p_mime_type,
        p_reply_to_id, v_reply_content, v_reply_username,
        v_display_name, v_username, v_avatar,
        v_is_admin, COALESCE(v_is_mod, false), p_thread_id
    )
    RETURNING * INTO v_msg;

    -- Bump thread activity for forum replies.
    IF p_thread_id IS NOT NULL THEN
        UPDATE public.community_threads
        SET updated_at = now()
        WHERE id = p_thread_id;
    END IF;

    -- Mention notifications. Message content is an encrypted envelope, so the
    -- notification carries a generic text + deep link (no plaintext leak).
    IF COALESCE(p_mention_all, false) THEN
        INSERT INTO public.notifications (
            user_id, user_email, title, message, type, priority,
            action_url, action_type, related_content_type, related_content_id,
            sender_id, sender_name, icon_type
        )
        SELECT m.user_id, u.email,
               'إشارة عامة في مجتمع الناظر',
               COALESCE(v_display_name, 'أحد الأعضاء') || ' أشار إليك بـ @الكل',
               'mention', 'high',
               '/community?group=' || v_group.slug, 'navigate',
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
               'إشارة في مجتمع الناظر',
               COALESCE(v_display_name, 'أحد الأعضاء') || ' أشار إليك في رسالة',
               'mention', 'normal',
               '/community?group=' || v_group.slug, 'navigate',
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

REVOKE ALL ON FUNCTION public.send_community_message(uuid, text, text, text, text, integer, text, uuid, text, text[], boolean, uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.send_community_message(uuid, text, text, text, text, integer, text, uuid, text, text[], boolean, uuid) TO authenticated, service_role;
