-- ============================================================================
-- 129: Code-Verified Private Direct Messaging (DM) between students
-- ============================================================================
-- Flow:
--   1. Student A sends dm_request -> conversation status 'pending'.
--   2. Student B accepts -> 'approved_waiting_code' and is prompted to share
--      their own profiles.private_chat_code with A (out of band).
--   3. Student A submits B's code via dm_verify_code -> 'active'.
--   4. Either side can dm_block -> 'blocked' (terminal for that row).
--
-- private_chat_code is a secret: it is NEVER returned by profile/community
-- queries. The only way to read it is dm_get_my_code() for the owner.
-- ============================================================================

BEGIN;

-- ------------------------------------------------------------
-- 1. profiles.private_chat_code (secret per-user code, e.g. NZ-4829)
-- ------------------------------------------------------------
ALTER TABLE public.profiles
    ADD COLUMN IF NOT EXISTS private_chat_code text;

CREATE UNIQUE INDEX IF NOT EXISTS profiles_private_chat_code_key
    ON public.profiles (private_chat_code)
    WHERE private_chat_code IS NOT NULL;

-- Backfill a unique NZ-XXXX code for every existing profile.
DO $$
DECLARE
    v_uid uuid;
    v_code text;
    v_tries int;
BEGIN
    FOR v_uid IN SELECT id FROM public.profiles WHERE private_chat_code IS NULL LOOP
        v_tries := 0;
        LOOP
            v_code := 'NZ-' || lpad(floor(random() * 10000)::int::text, 4, '0');
            EXIT WHEN NOT EXISTS (
                SELECT 1 FROM public.profiles WHERE private_chat_code = v_code
            );
            v_tries := v_tries + 1;
            IF v_tries > 50 THEN
                v_code := 'NZ-' || lpad(floor(random() * 900000 + 100000)::int::text, 6, '0');
                EXIT;
            END IF;
        END LOOP;
        UPDATE public.profiles SET private_chat_code = v_code WHERE id = v_uid;
    END LOOP;
END $$;

-- Auto-assign a code on profile creation.
CREATE OR REPLACE FUNCTION public.assign_private_chat_code()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $$
DECLARE
    v_code text;
    v_tries int := 0;
BEGIN
    IF NEW.private_chat_code IS NOT NULL AND NEW.private_chat_code <> '' THEN
        RETURN NEW;
    END IF;
    LOOP
        v_code := 'NZ-' || lpad(floor(random() * 10000)::int::text, 4, '0');
        EXIT WHEN NOT EXISTS (
            SELECT 1 FROM public.profiles WHERE private_chat_code = v_code
        );
        v_tries := v_tries + 1;
        IF v_tries > 50 THEN
            v_code := 'NZ-' || lpad(floor(random() * 900000 + 100000)::int::text, 6, '0');
            EXIT;
        END IF;
    END LOOP;
    NEW.private_chat_code := v_code;
    RETURN NEW;
END;
$$;

-- Name sorts AFTER trg_protect_profile_privileged_columns so the guard
-- nulls any client-supplied code first and this trigger then generates
-- the real secret server-side.
DROP TRIGGER IF EXISTS trg_zz_assign_private_chat_code ON public.profiles;
CREATE TRIGGER trg_zz_assign_private_chat_code
    BEFORE INSERT ON public.profiles
    FOR EACH ROW EXECUTE FUNCTION public.assign_private_chat_code();

-- ------------------------------------------------------------
-- 2. Protect private_chat_code: extend the privileged-columns
--    trigger from migration 128 so users cannot change/read-spoof it.
--    (Same definition as 128 + private_chat_code.)
-- ------------------------------------------------------------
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
        NEW.private_chat_code := NULL; -- trigger trg_assign_private_chat_code refills it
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
    OR NEW.private_chat_code IS DISTINCT FROM OLD.private_chat_code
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
-- 3. dm_conversations
-- ------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.dm_conversations (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    requester_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    receiver_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    status text NOT NULL DEFAULT 'pending'
        CHECK (status IN ('pending', 'approved_waiting_code', 'active', 'rejected', 'blocked')),
    -- failed dm_verify_code attempts by the requester (brute-force guard)
    verify_attempts integer NOT NULL DEFAULT 0,
    verified_at timestamptz,
    created_at timestamptz NOT NULL DEFAULT now(),
    updated_at timestamptz NOT NULL DEFAULT now(),
    CONSTRAINT dm_conversations_no_self CHECK (requester_id <> receiver_id)
);

-- One live conversation per ordered pair; history rows may repeat after
-- reject/block because the partial unique index only covers open states.
CREATE UNIQUE INDEX IF NOT EXISTS dm_conversations_open_pair_key
    ON public.dm_conversations (LEAST(requester_id, receiver_id), GREATEST(requester_id, receiver_id))
    WHERE status IN ('pending', 'approved_waiting_code', 'active');

CREATE INDEX IF NOT EXISTS dm_conversations_requester_idx
    ON public.dm_conversations (requester_id, status);
CREATE INDEX IF NOT EXISTS dm_conversations_receiver_idx
    ON public.dm_conversations (receiver_id, status);

-- ------------------------------------------------------------
-- 4. private_messages
-- ------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.private_messages (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    conversation_id uuid NOT NULL REFERENCES public.dm_conversations(id) ON DELETE CASCADE,
    sender_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    content text NOT NULL CHECK (char_length(content) BETWEEN 1 AND 2000),
    is_read boolean NOT NULL DEFAULT false,
    created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS private_messages_conversation_idx
    ON public.private_messages (conversation_id, created_at);
CREATE INDEX IF NOT EXISTS private_messages_unread_idx
    ON public.private_messages (conversation_id, is_read)
    WHERE is_read = false;

-- ------------------------------------------------------------
-- 5. RLS
-- ------------------------------------------------------------
ALTER TABLE public.dm_conversations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.private_messages ENABLE ROW LEVEL SECURITY;

-- Conversations: participants can see their own rows only. All writes go
-- through SECURITY DEFINER RPCs, so no INSERT/UPDATE/DELETE policies.
DROP POLICY IF EXISTS "dm_conversations_select_participants" ON public.dm_conversations;
CREATE POLICY "dm_conversations_select_participants"
    ON public.dm_conversations
    FOR SELECT TO authenticated
    USING (requester_id = auth.uid() OR receiver_id = auth.uid());

-- Messages: participants of the conversation can read; writes only via RPC
-- (send path validates status='active' + participant inside the function).
DROP POLICY IF EXISTS "private_messages_select_participants" ON public.private_messages;
CREATE POLICY "private_messages_select_participants"
    ON public.private_messages
    FOR SELECT TO authenticated
    USING (
        EXISTS (
            SELECT 1 FROM public.dm_conversations c
            WHERE c.id = conversation_id
              AND (c.requester_id = auth.uid() OR c.receiver_id = auth.uid())
              AND c.status <> 'blocked'
        )
    );

-- ------------------------------------------------------------
-- 6. Helpers
-- ------------------------------------------------------------
-- True when both users share at least one community group as non-banned
-- members. DM requests are only allowed inside the platform community.
CREATE OR REPLACE FUNCTION public.dm_share_community_group(p_a uuid, p_b uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $$
    SELECT EXISTS (
        SELECT 1
        FROM public.community_group_members ma
        JOIN public.community_group_members mb
          ON mb.group_id = ma.group_id
        WHERE ma.user_id = p_a
          AND mb.user_id = p_b
          AND (ma.banned_at IS NULL OR (ma.banned_until IS NOT NULL AND ma.banned_until <= now()))
          AND (mb.banned_at IS NULL OR (mb.banned_until IS NOT NULL AND mb.banned_until <= now()))
    );
$$;

REVOKE ALL ON FUNCTION public.dm_share_community_group(uuid, uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.dm_share_community_group(uuid, uuid) TO authenticated, service_role;

-- Insert an in-app notification for a DM event (called inside the DM RPCs).
CREATE OR REPLACE FUNCTION public.dm_notify(
    p_user_id uuid,
    p_title text,
    p_message text,
    p_sender_id uuid,
    p_sender_name text,
    p_related_id uuid
)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public, auth
AS $$
DECLARE
    v_email text;
BEGIN
    SELECT email INTO v_email FROM auth.users WHERE id = p_user_id;
    IF v_email IS NULL THEN
        RETURN;
    END IF;
    INSERT INTO public.notifications (
        user_id, user_email, title, message, type, priority,
        action_url, action_type, related_content_type,
        related_content_id, sender_id, sender_name, icon_type
    ) VALUES (
        p_user_id, v_email, p_title, p_message, 'custom', 'normal',
        '/community?dm=1', 'navigate', 'dm_request',
        p_related_id::text, p_sender_id, p_sender_name, 'default'
    );
END;
$$;

REVOKE ALL ON FUNCTION public.dm_notify(uuid, text, text, uuid, text, uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.dm_notify(uuid, text, text, uuid, text, uuid) TO authenticated, service_role;

-- ------------------------------------------------------------
-- 7. dm_request_chat — Student A asks Student B for a private chat
-- ------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.dm_request_chat(p_user_id uuid)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public, auth
AS $$
DECLARE
    v_uid uuid := auth.uid();
    v_conv public.dm_conversations;
    v_name text;
BEGIN
    IF v_uid IS NULL THEN
        RETURN jsonb_build_object('success', false, 'error', 'unauthenticated');
    END IF;
    IF p_user_id IS NULL OR p_user_id = v_uid THEN
        RETURN jsonb_build_object('success', false, 'error', 'invalid_target');
    END IF;
    IF NOT EXISTS (SELECT 1 FROM public.profiles WHERE id = p_user_id) THEN
        RETURN jsonb_build_object('success', false, 'error', 'user_not_found');
    END IF;
    IF NOT public.dm_share_community_group(v_uid, p_user_id) THEN
        RETURN jsonb_build_object('success', false, 'error', 'not_in_same_group');
    END IF;

    -- Reuse an existing open conversation between the pair (either direction).
    SELECT * INTO v_conv
    FROM public.dm_conversations
    WHERE status IN ('pending', 'approved_waiting_code', 'active')
      AND LEAST(requester_id, receiver_id) = LEAST(v_uid, p_user_id)
      AND GREATEST(requester_id, receiver_id) = GREATEST(v_uid, p_user_id)
    LIMIT 1;

    IF FOUND THEN
        RETURN jsonb_build_object('success', true, 'conversation', to_jsonb(v_conv), 'existing', true);
    END IF;

    -- A rejected/blocked pair may re-request only from the other side's new
    -- explicit action; we always create a fresh row as requester = caller.
    INSERT INTO public.dm_conversations (requester_id, receiver_id, status)
    VALUES (v_uid, p_user_id, 'pending')
    RETURNING * INTO v_conv;

    SELECT COALESCE(display_name, full_name) INTO v_name
    FROM public.profiles WHERE id = v_uid;

    PERFORM public.dm_notify(
        p_user_id,
        'طلب محادثة خاصة',
        'يرغب ' || COALESCE(v_name, 'طالب') || ' في بدء محادثة خاصة معك',
        v_uid,
        v_name,
        v_conv.id
    );

    RETURN jsonb_build_object('success', true, 'conversation', to_jsonb(v_conv), 'existing', false);
END;
$$;

REVOKE ALL ON FUNCTION public.dm_request_chat(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.dm_request_chat(uuid) TO authenticated, service_role;

-- ------------------------------------------------------------
-- 8. dm_respond — receiver accepts or rejects a pending request
-- ------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.dm_respond(p_conversation_id uuid, p_accept boolean)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public, auth
AS $$
DECLARE
    v_uid uuid := auth.uid();
    v_conv public.dm_conversations;
    v_name text;
BEGIN
    SELECT * INTO v_conv FROM public.dm_conversations WHERE id = p_conversation_id;
    IF NOT FOUND OR v_conv.receiver_id <> v_uid THEN
        RETURN jsonb_build_object('success', false, 'error', 'not_found');
    END IF;
    IF v_conv.status <> 'pending' THEN
        RETURN jsonb_build_object('success', false, 'error', 'invalid_state');
    END IF;

    IF p_accept THEN
        UPDATE public.dm_conversations
        SET status = 'approved_waiting_code', updated_at = now()
        WHERE id = v_conv.id
        RETURNING * INTO v_conv;
    ELSE
        UPDATE public.dm_conversations
        SET status = 'rejected', updated_at = now()
        WHERE id = v_conv.id
        RETURNING * INTO v_conv;
    END IF;

    SELECT COALESCE(display_name, full_name) INTO v_name
    FROM public.profiles WHERE id = v_uid;

    PERFORM public.dm_notify(
        v_conv.requester_id,
        CASE WHEN p_accept THEN 'تم قبول طلب المحادثة' ELSE 'تم رفض طلب المحادثة' END,
        CASE WHEN p_accept
             THEN COALESCE(v_name, 'الطالب') || ' قبل طلبك — شاركك كوده الخاص لإتمام التحقق'
             ELSE COALESCE(v_name, 'الطالب') || ' رفض طلب المحادثة الخاصة' END,
        v_uid,
        v_name,
        v_conv.id
    );

    RETURN jsonb_build_object('success', true, 'conversation', to_jsonb(v_conv));
END;
$$;

REVOKE ALL ON FUNCTION public.dm_respond(uuid, boolean) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.dm_respond(uuid, boolean) TO authenticated, service_role;

-- ------------------------------------------------------------
-- 9. dm_send_my_code — receiver pings the requester that the chat is
--    approved and they should enter the shared private code.
--    (The code itself is NEVER transmitted — it is copied manually.)
-- ------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.dm_send_my_code(p_conversation_id uuid)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public, auth
AS $$
DECLARE
    v_uid uuid := auth.uid();
    v_conv public.dm_conversations;
    v_name text;
BEGIN
    SELECT * INTO v_conv FROM public.dm_conversations WHERE id = p_conversation_id;
    IF NOT FOUND OR v_conv.receiver_id <> v_uid THEN
        RETURN jsonb_build_object('success', false, 'error', 'not_found');
    END IF;
    IF v_conv.status <> 'approved_waiting_code' THEN
        RETURN jsonb_build_object('success', false, 'error', 'invalid_state');
    END IF;

    SELECT COALESCE(display_name, full_name) INTO v_name
    FROM public.profiles WHERE id = v_uid;

    PERFORM public.dm_notify(
        v_conv.requester_id,
        'وافق على طلب المحادثة',
        COALESCE(v_name, 'الطالب') || ' وافق على طلبك — أدخل الكود الخاص به لبدء المحادثة',
        v_uid,
        v_name,
        v_conv.id
    );

    RETURN jsonb_build_object('success', true);
END;
$$;

REVOKE ALL ON FUNCTION public.dm_send_my_code(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.dm_send_my_code(uuid) TO authenticated, service_role;

-- ------------------------------------------------------------
-- 10. dm_verify_code — requester proves they received the receiver's
--     private_chat_code. Success flips the conversation to 'active'.
-- ------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.dm_verify_code(p_conversation_id uuid, p_code text)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public, auth
AS $$
DECLARE
    v_uid uuid := auth.uid();
    v_conv public.dm_conversations;
    v_expected text;
    v_name text;
BEGIN
    SELECT * INTO v_conv FROM public.dm_conversations WHERE id = p_conversation_id;
    IF NOT FOUND OR v_conv.requester_id <> v_uid THEN
        RETURN jsonb_build_object('success', false, 'error', 'not_found');
    END IF;
    IF v_conv.status <> 'approved_waiting_code' THEN
        RETURN jsonb_build_object('success', false, 'error', 'invalid_state');
    END IF;
    IF v_conv.verify_attempts >= 10 THEN
        RETURN jsonb_build_object('success', false, 'error', 'too_many_attempts');
    END IF;

    SELECT private_chat_code INTO v_expected
    FROM public.profiles WHERE id = v_conv.receiver_id;

    IF v_expected IS NOT NULL
       AND upper(regexp_replace(COALESCE(p_code, ''), '[^A-Za-z0-9]', '', 'g'))
           = upper(regexp_replace(v_expected, '[^A-Za-z0-9]', '', 'g')) THEN
        UPDATE public.dm_conversations
        SET status = 'active', verified_at = now(), updated_at = now(), verify_attempts = verify_attempts + 1
        WHERE id = v_conv.id
        RETURNING * INTO v_conv;

        SELECT COALESCE(display_name, full_name) INTO v_name
        FROM public.profiles WHERE id = v_uid;

        PERFORM public.dm_notify(
            v_conv.receiver_id,
            'تم تفعيل المحادثة الخاصة',
            'تم التحقق من الكود — المحادثة بينك وبين ' || COALESCE(v_name, 'الطالب') || ' أصبحت نشطة',
            v_uid,
            v_name,
            v_conv.id
        );
        PERFORM public.dm_notify(
            v_conv.requester_id,
            'تم تفعيل المحادثة الخاصة',
            'تم التحقق من الكود بنجاح — ابدأ المحادثة الآن',
            v_uid,
            v_name,
            v_conv.id
        );

        RETURN jsonb_build_object('success', true, 'conversation', to_jsonb(v_conv));
    END IF;

    UPDATE public.dm_conversations
    SET verify_attempts = verify_attempts + 1, updated_at = now()
    WHERE id = v_conv.id;

    RETURN jsonb_build_object('success', false, 'error', 'invalid_code');
END;
$$;

REVOKE ALL ON FUNCTION public.dm_verify_code(uuid, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.dm_verify_code(uuid, text) TO authenticated, service_role;

-- ------------------------------------------------------------
-- 11. dm_block — either participant ends the conversation.
-- ------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.dm_block(p_conversation_id uuid)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public, auth
AS $$
DECLARE
    v_uid uuid := auth.uid();
    v_conv public.dm_conversations;
BEGIN
    UPDATE public.dm_conversations
    SET status = 'blocked', updated_at = now()
    WHERE id = p_conversation_id
      AND (requester_id = v_uid OR receiver_id = v_uid)
      AND status <> 'blocked'
    RETURNING * INTO v_conv;

    IF NOT FOUND THEN
        RETURN jsonb_build_object('success', false, 'error', 'not_found');
    END IF;
    RETURN jsonb_build_object('success', true, 'conversation', to_jsonb(v_conv));
END;
$$;

REVOKE ALL ON FUNCTION public.dm_block(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.dm_block(uuid) TO authenticated, service_role;

-- ------------------------------------------------------------
-- 12. dm_list_conversations — my DM list with partner info,
--     unread counts and last-message preview.
-- ------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.dm_list_conversations()
RETURNS jsonb
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = pg_catalog, public, auth
AS $$
DECLARE
    v_uid uuid := auth.uid();
    v_result jsonb;
BEGIN
    IF v_uid IS NULL THEN
        RETURN '[]'::jsonb;
    END IF;

    SELECT COALESCE(jsonb_agg(row_data ORDER BY sort_ts DESC), '[]'::jsonb)
    INTO v_result
    FROM (
        SELECT
            jsonb_build_object(
                'id', c.id,
                'status', c.status,
                'i_am_requester', (c.requester_id = v_uid),
                'partner_id', CASE WHEN c.requester_id = v_uid THEN c.receiver_id ELSE c.requester_id END,
                'partner_name', COALESCE(pp.display_name, pp.full_name, pp.username, 'Student'),
                'partner_username', pp.username,
                'partner_avatar_url', pp.avatar_url,
                'created_at', c.created_at,
                'updated_at', c.updated_at,
                'last_message', lm.content,
                'last_message_at', lm.created_at,
                'last_message_from_me', (lm.sender_id = v_uid),
                'unread_count', COALESCE(uc.cnt, 0)
            ) AS row_data,
            GREATEST(c.updated_at, COALESCE(lm.created_at, c.created_at)) AS sort_ts
        FROM public.dm_conversations c
        JOIN public.profiles pp
          ON pp.id = CASE WHEN c.requester_id = v_uid THEN c.receiver_id ELSE c.requester_id END
        LEFT JOIN LATERAL (
            SELECT m.content, m.created_at, m.sender_id
            FROM public.private_messages m
            WHERE m.conversation_id = c.id
            ORDER BY m.created_at DESC
            LIMIT 1
        ) lm ON true
        LEFT JOIN LATERAL (
            SELECT count(*) AS cnt
            FROM public.private_messages m
            WHERE m.conversation_id = c.id
              AND m.is_read = false
              AND m.sender_id <> v_uid
        ) uc ON true
        WHERE c.requester_id = v_uid OR c.receiver_id = v_uid
    ) sub;

    RETURN v_result;
END;
$$;

REVOKE ALL ON FUNCTION public.dm_list_conversations() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.dm_list_conversations() TO authenticated, service_role;

-- ------------------------------------------------------------
-- 13. dm_get_messages — participants read an active conversation.
-- ------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.dm_get_messages(
    p_conversation_id uuid,
    p_limit integer DEFAULT 80,
    p_before timestamptz DEFAULT NULL
)
RETURNS jsonb
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = pg_catalog, public, auth
AS $$
DECLARE
    v_uid uuid := auth.uid();
    v_conv public.dm_conversations;
    v_partner record;
    v_messages jsonb;
BEGIN
    SELECT * INTO v_conv FROM public.dm_conversations WHERE id = p_conversation_id;
    IF NOT FOUND OR (v_conv.requester_id <> v_uid AND v_conv.receiver_id <> v_uid) THEN
        RETURN jsonb_build_object('success', false, 'error', 'not_found');
    END IF;
    IF v_conv.status = 'blocked' THEN
        RETURN jsonb_build_object('success', false, 'error', 'blocked');
    END IF;

    SELECT p.id AS partner_id,
           COALESCE(p.display_name, p.full_name, p.username, 'Student') AS partner_name,
           p.username AS partner_username,
           p.avatar_url AS partner_avatar_url
    INTO v_partner
    FROM public.profiles p
    WHERE p.id = CASE WHEN v_conv.requester_id = v_uid THEN v_conv.receiver_id ELSE v_conv.requester_id END;

    SELECT COALESCE(jsonb_agg(jsonb_build_object(
        'id', m.id,
        'sender_id', m.sender_id,
        'content', m.content,
        'is_read', m.is_read,
        'created_at', m.created_at
    ) ORDER BY m.created_at ASC), '[]'::jsonb)
    INTO v_messages
    FROM (
        SELECT * FROM public.private_messages
        WHERE conversation_id = p_conversation_id
          AND (p_before IS NULL OR created_at < p_before)
        ORDER BY created_at DESC
        LIMIT LEAST(GREATEST(COALESCE(p_limit, 80), 1), 200)
    ) m;

    RETURN jsonb_build_object(
        'success', true,
        'status', v_conv.status,
        'i_am_requester', (v_conv.requester_id = v_uid),
        'verify_attempts', v_conv.verify_attempts,
        'partner', to_jsonb(v_partner),
        'messages', v_messages
    );
END;
$$;

REVOKE ALL ON FUNCTION public.dm_get_messages(uuid, integer, timestamptz) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.dm_get_messages(uuid, integer, timestamptz) TO authenticated, service_role;

-- ------------------------------------------------------------
-- 14. dm_send_message — active conversations only.
-- ------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.dm_send_message(p_conversation_id uuid, p_content text)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public, auth
AS $$
DECLARE
    v_uid uuid := auth.uid();
    v_conv public.dm_conversations;
    v_msg public.private_messages;
BEGIN
    IF v_uid IS NULL THEN
        RETURN jsonb_build_object('success', false, 'error', 'unauthenticated');
    END IF;

    SELECT * INTO v_conv FROM public.dm_conversations WHERE id = p_conversation_id;
    IF NOT FOUND OR (v_conv.requester_id <> v_uid AND v_conv.receiver_id <> v_uid) THEN
        RETURN jsonb_build_object('success', false, 'error', 'not_found');
    END IF;
    IF v_conv.status <> 'active' THEN
        RETURN jsonb_build_object('success', false, 'error', 'not_active');
    END IF;

    IF p_content IS NULL OR char_length(btrim(p_content)) = 0 OR char_length(p_content) > 2000 THEN
        RETURN jsonb_build_object('success', false, 'error', 'invalid_content');
    END IF;

    INSERT INTO public.private_messages (conversation_id, sender_id, content)
    VALUES (p_conversation_id, v_uid, btrim(p_content))
    RETURNING * INTO v_msg;

    RETURN jsonb_build_object('success', true, 'message', to_jsonb(v_msg));
END;
$$;

REVOKE ALL ON FUNCTION public.dm_send_message(uuid, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.dm_send_message(uuid, text) TO authenticated, service_role;

-- ------------------------------------------------------------
-- 15. dm_mark_read — receiver marks incoming messages as read.
-- ------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.dm_mark_read(p_conversation_id uuid)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public, auth
AS $$
DECLARE
    v_uid uuid := auth.uid();
BEGIN
    UPDATE public.private_messages m
    SET is_read = true
    FROM public.dm_conversations c
    WHERE m.conversation_id = c.id
      AND c.id = p_conversation_id
      AND (c.requester_id = v_uid OR c.receiver_id = v_uid)
      AND m.sender_id <> v_uid
      AND m.is_read = false;

    RETURN jsonb_build_object('success', true);
END;
$$;

REVOKE ALL ON FUNCTION public.dm_mark_read(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.dm_mark_read(uuid) TO authenticated, service_role;

-- ------------------------------------------------------------
-- 16. dm_get_my_code — the ONLY way to read your own secret code.
-- ------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.dm_get_my_code()
RETURNS jsonb
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = pg_catalog, public, auth
AS $$
DECLARE
    v_uid uuid := auth.uid();
    v_code text;
BEGIN
    IF v_uid IS NULL THEN
        RETURN jsonb_build_object('success', false, 'error', 'unauthenticated');
    END IF;
    SELECT private_chat_code INTO v_code FROM public.profiles WHERE id = v_uid;
    RETURN jsonb_build_object('success', true, 'code', v_code);
END;
$$;

REVOKE ALL ON FUNCTION public.dm_get_my_code() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.dm_get_my_code() TO authenticated, service_role;

-- ------------------------------------------------------------
-- 17. Realtime: private_messages joins the publication so open DM
--     windows update instantly (RLS still gates what each client sees).
-- ------------------------------------------------------------
DO $$
BEGIN
    IF EXISTS (SELECT 1 FROM pg_publication WHERE pubname = 'supabase_realtime') THEN
        BEGIN
            ALTER PUBLICATION supabase_realtime ADD TABLE public.private_messages;
        EXCEPTION WHEN duplicate_object THEN
            NULL;
        END;
    END IF;
END $$;

NOTIFY pgrst, 'reload schema';

COMMIT;
