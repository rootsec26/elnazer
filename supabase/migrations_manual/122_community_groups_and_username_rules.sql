-- =====================================================================
-- Migration 122: Community groups v2 + username change rules
--
-- 1) FIX live bug: public.is_admin() does NOT exist — the live helper is
--    is_admin(uuid). Migration 120 left no-arg calls inside
--    get_user_initial_data() and enforce_profile_username_rules(), which
--    makes get_user_initial_data fail for EVERY caller (admins included).
--
-- 2) Username rules: profiles.last_username_changed_at, 7-day cooldown,
--    and a similarity guard so a new handle cannot drift too far from the
--    old one (prevents impersonation/confusion inside the community).
--
-- 3) Community v2:
--    - community_groups.kind ('platform' | 'batch') + batch_key
--    - community_join_requests (member approval workflow)
--    - ensure_community_membership no longer auto-joins regular users
--    - send_community_message requires an approved membership
--    - get_community_groups() returns platform group + caller's batch group
--    - request_community_membership() / admin review RPCs
--    - admin overview RPC (emails, usernames, messages)
-- Safe to run multiple times (idempotent).
-- =====================================================================

BEGIN;

-- ------------------------------------------------------------
-- 1. profiles.last_username_changed_at
-- ------------------------------------------------------------
ALTER TABLE public.profiles
    ADD COLUMN IF NOT EXISTS last_username_changed_at TIMESTAMPTZ;

-- ------------------------------------------------------------
-- 2. Username similarity helper (positional match ratio)
--    Returns true when the new handle differs TOO MUCH from the old one.
-- ------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.username_too_different(p_old text, p_new text)
RETURNS boolean
LANGUAGE plpgsql
IMMUTABLE
SET search_path = pg_catalog, public
AS $$
DECLARE
    v_old text := lower(coalesce(p_old, ''));
    v_new text := lower(coalesce(p_new, ''));
    v_len integer;
    v_matches integer := 0;
    i integer;
BEGIN
    v_len := greatest(length(v_old), length(v_new));
    IF v_len = 0 THEN
        RETURN false;
    END IF;
    FOR i IN 1..v_len LOOP
        IF substr(v_old, i, 1) <> '' AND substr(v_old, i, 1) = substr(v_new, i, 1) THEN
            v_matches := v_matches + 1;
        END IF;
    END LOOP;
    -- Less than 50% positional similarity => too different.
    RETURN (v_matches::numeric / v_len::numeric) < 0.5;
END;
$$;

REVOKE ALL ON FUNCTION public.username_too_different(text, text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.username_too_different(text, text) TO service_role;

-- ------------------------------------------------------------
-- 3. Trigger: fix is_admin() call + stamp last_username_changed_at
-- ------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.enforce_profile_username_rules()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $$
DECLARE
    v_uid uuid := auth.uid();
BEGIN
    IF NEW.username IS NULL THEN
        RETURN NEW;
    END IF;

    NEW.username := public.normalize_username(NEW.username);

    IF NEW.username IS NULL OR NEW.username !~ '^[a-z0-9_]{3,30}$' THEN
        RAISE EXCEPTION 'invalid username format'
            USING ERRCODE = '22023';
    END IF;

    -- Reserved names are blocked for normal users. Service-role/migration
    -- writes (auth.uid() IS NULL) and admins may still set them if needed.
    -- NOTE: live helper signature is is_admin(uuid), not is_admin().
    IF public.username_is_reserved(NEW.username)
       AND v_uid IS NOT NULL
       AND NOT public.is_admin(v_uid) THEN
        RAISE EXCEPTION 'username is reserved'
            USING ERRCODE = '22023';
    END IF;

    -- Stamp the change timestamp whenever the handle actually changes.
    IF TG_OP = 'UPDATE'
       AND NEW.username IS DISTINCT FROM OLD.username THEN
        NEW.last_username_changed_at := now();
    END IF;

    RETURN NEW;
END;
$$;

-- ------------------------------------------------------------
-- 4. set_my_username: 7-day cooldown + similarity guard
-- ------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.set_my_username(p_username text)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $$
DECLARE
    v_uid uuid := auth.uid();
    v_normalized text;
    v_old_username text;
    v_old_changed_at timestamptz;
    v_days_left integer;
BEGIN
    IF v_uid IS NULL THEN
        RETURN jsonb_build_object('success', false, 'error', 'unauthorized');
    END IF;

    v_normalized := public.normalize_username(p_username);

    IF v_normalized IS NULL OR v_normalized !~ '^[a-z0-9_]{3,30}$' THEN
        RETURN jsonb_build_object('success', false, 'error', 'invalid_username');
    END IF;

    IF public.username_is_reserved(v_normalized) THEN
        RETURN jsonb_build_object('success', false, 'error', 'reserved_username');
    END IF;

    IF EXISTS (
        SELECT 1
        FROM public.profiles p
        WHERE p.username = v_normalized
          AND p.id <> v_uid
    ) THEN
        RETURN jsonb_build_object('success', false, 'error', 'username_taken');
    END IF;

    SELECT p.username, p.last_username_changed_at
      INTO v_old_username, v_old_changed_at
      FROM public.profiles p
     WHERE p.id = v_uid;

    -- No-op: same handle -> success without touching the cooldown.
    IF v_old_username IS NOT NULL AND v_old_username = v_normalized THEN
        RETURN jsonb_build_object('success', true, 'username', v_normalized);
    END IF;

    IF v_old_username IS NOT NULL THEN
        -- 7-day cooldown between handle changes. Legacy rows without a
        -- timestamp are allowed once; the stamp starts the clock.
        IF v_old_changed_at IS NOT NULL
           AND now() - v_old_changed_at < interval '7 days' THEN
            v_days_left := CEIL(EXTRACT(EPOCH FROM (v_old_changed_at + interval '7 days' - now())) / 86400.0)::integer;
            RETURN jsonb_build_object(
                'success', false,
                'error', 'username_cooldown',
                'days_remaining', GREATEST(v_days_left, 1)
            );
        END IF;

        -- The new handle must stay recognizably close to the old one.
        IF public.username_too_different(v_old_username, v_normalized) THEN
            RETURN jsonb_build_object('success', false, 'error', 'username_too_different');
        END IF;
    END IF;

    INSERT INTO public.profiles (id, username, last_username_changed_at)
    VALUES (v_uid, v_normalized,
            CASE WHEN v_old_username IS NULL THEN NULL ELSE now() END)
    ON CONFLICT (id) DO UPDATE
    SET username = EXCLUDED.username,
        last_username_changed_at = CASE
            WHEN profiles.username IS DISTINCT FROM EXCLUDED.username THEN now()
            ELSE profiles.last_username_changed_at
        END,
        updated_at = now();

    RETURN jsonb_build_object('success', true, 'username', v_normalized);
EXCEPTION
    WHEN unique_violation THEN
        RETURN jsonb_build_object('success', false, 'error', 'username_taken');
    WHEN check_violation THEN
        RETURN jsonb_build_object('success', false, 'error', 'invalid_username');
END;
$$;

REVOKE ALL ON FUNCTION public.set_my_username(text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.set_my_username(text)
    TO authenticated, service_role;

-- ------------------------------------------------------------
-- 5. handle_new_user: stamp last_username_changed_at on first handle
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
    v_username := public.username_candidate(NEW.raw_user_meta_data->>'username');
    IF v_username IS NOT NULL AND EXISTS (
        SELECT 1 FROM public.profiles p WHERE p.username = v_username
    ) THEN
        v_username := NULL;
    END IF;

    INSERT INTO public.profiles (
        id, username, last_username_changed_at,
        full_name, avatar_url, semester, semester_manually_set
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
        NEW.raw_user_meta_data->>'avatar_url',
        COALESCE((
            SELECT (value->>'semester')::int
            FROM public.platform_settings
            WHERE key = 'default_semester'
        ), 1),
        false
    )
    ON CONFLICT (id) DO NOTHING;

    RETURN NEW;
END;
$$;

-- ------------------------------------------------------------
-- 6. get_user_initial_data: fix is_admin() -> is_admin(auth.uid())
--    and expose last_username_changed_at for the profile UI.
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
BEGIN
    -- IDOR fix: only self or admin may read another user's bootstrap data.
    -- Live helper signature is is_admin(uuid); pass the CALLER's uid.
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

    -- Live admins table uses roles: admin / doctor / student_admin.
    -- Map student_admin to 'admin' for the frontend role union.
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

    RETURN jsonb_build_object(
        'profile', v_profile,
        'role', v_role,
        'ban_status', jsonb_build_object(
            'is_banned', false, 'ban_type', NULL, 'ban_reason', NULL,
            'ban_expires_at', NULL, 'days_remaining', NULL,
            'requires_admin', false
        )
    );
END;
$function$;

REVOKE EXECUTE ON FUNCTION public.get_user_initial_data(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.get_user_initial_data(uuid) TO authenticated, service_role;

-- ------------------------------------------------------------
-- 7. Community schema v2
-- ------------------------------------------------------------
ALTER TABLE public.community_groups
    ADD COLUMN IF NOT EXISTS kind TEXT NOT NULL DEFAULT 'platform';
ALTER TABLE public.community_groups
    ADD COLUMN IF NOT EXISTS batch_key TEXT;

DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM pg_constraint WHERE conname = 'community_groups_kind_check'
    ) THEN
        ALTER TABLE public.community_groups
            ADD CONSTRAINT community_groups_kind_check
            CHECK (kind IN ('platform', 'batch'));
    END IF;
END $$;

CREATE UNIQUE INDEX IF NOT EXISTS community_groups_batch_key_uidx
    ON public.community_groups (batch_key)
    WHERE kind = 'batch' AND batch_key IS NOT NULL;

-- The existing official group IS the platform group.
UPDATE public.community_groups
SET kind = 'platform',
    name_ar = 'جروب المنصة',
    name_en = 'Platform Group',
    description_ar = 'الجروب الرسمي لكل دفعات منصة الناظر — نقاشات تعليمية وأسئلة ودردشات مباشرة',
    description_en = 'The official group for all Al-Nazir batches — study discussions, questions and live chat'
WHERE slug = 'al-nazir';

-- Make sure a platform group row always exists.
INSERT INTO public.community_groups (
    slug, kind, name_ar, name_en, description_ar, description_en,
    avatar_url, is_verified
) VALUES (
    'al-nazir', 'platform',
    'جروب المنصة', 'Platform Group',
    'الجروب الرسمي لكل دفعات منصة الناظر — نقاشات تعليمية وأسئلة ودردشات مباشرة',
    'The official group for all Al-Nazir batches — study discussions, questions and live chat',
    '/brand-logo.png', true
)
ON CONFLICT (slug) DO NOTHING;

-- Join requests (approval workflow)
CREATE TABLE IF NOT EXISTS public.community_join_requests (
    group_id UUID NOT NULL REFERENCES public.community_groups(id) ON DELETE CASCADE,
    user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    status TEXT NOT NULL DEFAULT 'pending'
        CHECK (status IN ('pending', 'approved', 'rejected')),
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    reviewed_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
    reviewed_at TIMESTAMPTZ,
    PRIMARY KEY (group_id, user_id)
);

CREATE INDEX IF NOT EXISTS community_join_requests_status_idx
    ON public.community_join_requests (status, created_at DESC);

ALTER TABLE public.community_join_requests ENABLE ROW LEVEL SECURITY;
-- No policies: all access goes through SECURITY DEFINER RPCs.
REVOKE ALL ON public.community_join_requests FROM anon, authenticated;

-- ------------------------------------------------------------
-- 8. Update group jsonb helper to expose kind / batch_key
-- ------------------------------------------------------------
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
        'kind', p_group.kind,
        'batch_key', p_group.batch_key,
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

REVOKE ALL ON FUNCTION public.community_group_jsonb(public.community_groups) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.community_group_jsonb(public.community_groups) TO service_role;

-- ------------------------------------------------------------
-- 9. ensure_community_membership: no auto-join for regular users
-- ------------------------------------------------------------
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

    IF FOUND THEN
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

-- ------------------------------------------------------------
-- 10. send_community_message: require approved membership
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

REVOKE ALL ON FUNCTION public.send_community_message(uuid, text, text, text, text, integer, text, uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.send_community_message(uuid, text, text, text, text, integer, text, uuid) TO authenticated, service_role;

-- ------------------------------------------------------------
-- 11. mark_community_messages_read: require membership
-- ------------------------------------------------------------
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

    IF NOT EXISTS (
        SELECT 1
        FROM public.community_group_members m
        WHERE m.group_id = p_group_id
          AND m.user_id = v_uid
    ) THEN
        RETURN jsonb_build_object('success', false, 'error', 'not_member');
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

REVOKE ALL ON FUNCTION public.mark_community_messages_read(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.mark_community_messages_read(uuid) TO authenticated, service_role;

-- ------------------------------------------------------------
-- 12. get_community_groups: platform group + caller's batch group
-- ------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.community_batch_slug(p_batch_key text)
RETURNS text
LANGUAGE sql
IMMUTABLE
SET search_path = pg_catalog, public
AS $$
    SELECT 'batch-' || lower(regexp_replace(coalesce(p_batch_key, ''), '[^a-zA-Z0-9]+', '-', 'g'));
$$;

REVOKE ALL ON FUNCTION public.community_batch_slug(text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.community_batch_slug(text) TO service_role;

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
BEGIN
    IF v_uid IS NULL THEN
        RETURN jsonb_build_object('success', false, 'error', 'unauthorized');
    END IF;

    SELECT p.academic_level, p.academic_system
      INTO v_level, v_system
      FROM public.profiles p
     WHERE p.id = v_uid;

    -- Ensure the caller's batch group exists (created lazily).
    IF v_level IS NOT NULL AND btrim(v_level) <> '' THEN
        v_batch_slug := public.community_batch_slug(v_level);
        INSERT INTO public.community_groups (
            slug, kind, batch_key, name_ar, name_en,
            description_ar, description_en, avatar_url, is_verified
        ) VALUES (
            v_batch_slug, 'batch', v_level,
            'جروب ' || v_level, 'Group ' || v_level,
            'جروب طلاب ' || v_level || ' في منصة الناظر',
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
        ORDER BY CASE WHEN g.kind = 'platform' THEN 0 ELSE 1 END, g.created_at
    LOOP
        SELECT * INTO v_member
        FROM public.community_group_members m
        WHERE m.group_id = v_group.id AND m.user_id = v_uid;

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

-- ------------------------------------------------------------
-- 13. request_community_membership: student join request
-- ------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.request_community_membership(p_group_id uuid)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $$
DECLARE
    v_uid uuid := auth.uid();
    v_group public.community_groups;
    v_member public.community_group_members;
    v_level text;
BEGIN
    IF v_uid IS NULL THEN
        RETURN jsonb_build_object('success', false, 'error', 'unauthorized');
    END IF;

    SELECT * INTO v_group FROM public.community_groups WHERE id = p_group_id;
    IF NOT FOUND THEN
        RETURN jsonb_build_object('success', false, 'error', 'not_member');
    END IF;

    -- Batch groups are restricted to students of that exact batch.
    IF v_group.kind = 'batch' THEN
        SELECT p.academic_level INTO v_level
        FROM public.profiles p WHERE p.id = v_uid;
        IF v_level IS NULL OR v_level <> v_group.batch_key THEN
            RETURN jsonb_build_object('success', false, 'error', 'forbidden');
        END IF;
    END IF;

    SELECT * INTO v_member
    FROM public.community_group_members
    WHERE group_id = p_group_id AND user_id = v_uid;

    IF FOUND THEN
        IF public.community_member_is_banned(v_member) THEN
            RETURN jsonb_build_object('success', false, 'error', 'banned');
        END IF;
        RETURN jsonb_build_object(
            'success', true,
            'status', 'member',
            'membership', public.community_membership_jsonb(v_group, v_member, v_uid)
        );
    END IF;

    -- Platform admins join on demand.
    IF public.community_user_is_admin(v_uid) THEN
        v_member := public.community_member_row(p_group_id, v_uid);
        RETURN jsonb_build_object(
            'success', true,
            'status', 'member',
            'membership', public.community_membership_jsonb(v_group, v_member, v_uid)
        );
    END IF;

    INSERT INTO public.community_join_requests (group_id, user_id, status)
    VALUES (p_group_id, v_uid, 'pending')
    ON CONFLICT (group_id, user_id) DO UPDATE
    SET status = 'pending',
        reviewed_by = NULL,
        reviewed_at = NULL,
        created_at = now();

    RETURN jsonb_build_object('success', true, 'status', 'pending');
END;
$$;

REVOKE ALL ON FUNCTION public.request_community_membership(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.request_community_membership(uuid) TO authenticated, service_role;

-- ------------------------------------------------------------
-- 14. Admin RPCs
-- ------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.admin_get_community_overview()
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
        'groups', COALESCE((
            SELECT jsonb_agg(
                jsonb_build_object(
                    'id', g.id,
                    'slug', g.slug,
                    'kind', g.kind,
                    'batch_key', g.batch_key,
                    'name_ar', g.name_ar,
                    'name_en', g.name_en,
                    'avatar_url', g.avatar_url,
                    'is_verified', g.is_verified,
                    'announcement_mode', g.announcement_mode,
                    'member_count', (
                        SELECT count(*)
                        FROM public.community_group_members m
                        WHERE m.group_id = g.id
                          AND NOT public.community_member_is_banned(m)
                    ),
                    'pending_count', (
                        SELECT count(*)
                        FROM public.community_join_requests r
                        WHERE r.group_id = g.id AND r.status = 'pending'
                    )
                )
                ORDER BY CASE WHEN g.kind = 'platform' THEN 0 ELSE 1 END, g.created_at
            )
            FROM public.community_groups g
        ), '[]'::jsonb),
        'requests', COALESCE((
            SELECT jsonb_agg(
                jsonb_build_object(
                    'group_id', r.group_id,
                    'user_id', r.user_id,
                    'status', r.status,
                    'created_at', r.created_at,
                    'reviewed_at', r.reviewed_at,
                    'group_slug', g.slug,
                    'group_name_ar', g.name_ar,
                    'group_name_en', g.name_en,
                    'group_kind', g.kind,
                    'batch_key', g.batch_key,
                    'display_name', COALESCE(p.display_name, p.full_name),
                    'username', p.username,
                    'email', p.email,
                    'academic_level', p.academic_level,
                    'academic_system', p.academic_system,
                    'avatar_url', p.avatar_url
                )
                ORDER BY CASE WHEN r.status = 'pending' THEN 0 ELSE 1 END,
                         r.created_at DESC
            )
            FROM public.community_join_requests r
            JOIN public.community_groups g ON g.id = r.group_id
            LEFT JOIN public.profiles p ON p.id = r.user_id
            LIMIT 300
        ), '[]'::jsonb)
    );
END;
$$;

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
                    'created_at', m.created_at,
                    'sender_display_name', COALESCE(sp.display_name, sp.full_name, m.sender_display_name),
                    'sender_username', COALESCE(sp.username, m.sender_username),
                    'sender_email', sp.email,
                    'sender_avatar_url', COALESCE(sp.avatar_url, m.sender_avatar_url)
                ) AS row_data
                FROM public.community_messages m
                JOIN public.community_groups g ON g.id = m.group_id
                LEFT JOIN public.profiles sp ON sp.id = m.sender_id
                WHERE (p_group_id IS NULL OR m.group_id = p_group_id)
                ORDER BY m.created_at DESC
                LIMIT LEAST(GREATEST(COALESCE(p_limit, 100), 1), 300)
            ) sub
        ), '[]'::jsonb)
    );
END;
$$;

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

REVOKE ALL ON FUNCTION public.admin_get_community_overview() FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.admin_get_community_messages(uuid, integer) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.admin_review_community_request(uuid, uuid, boolean) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.admin_get_community_overview() TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.admin_get_community_messages(uuid, integer) TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.admin_review_community_request(uuid, uuid, boolean) TO authenticated, service_role;

-- ------------------------------------------------------------
-- 15. Realtime: join requests feed
-- ------------------------------------------------------------
DO $$
BEGIN
    IF EXISTS (SELECT 1 FROM pg_publication WHERE pubname = 'supabase_realtime') THEN
        IF NOT EXISTS (
            SELECT 1 FROM pg_publication_tables
            WHERE pubname = 'supabase_realtime' AND schemaname = 'public' AND tablename = 'community_join_requests'
        ) THEN
            ALTER PUBLICATION supabase_realtime ADD TABLE public.community_join_requests;
        END IF;
    END IF;
END $$;

COMMIT;

-- =====================================================================
-- Verification:
--   SELECT get_community_groups();
--   SELECT request_community_membership('<group-id>');
--   SELECT admin_get_community_overview();
--   SELECT set_my_username('new_handle');   -- cooldown/similarity rules
-- =====================================================================
