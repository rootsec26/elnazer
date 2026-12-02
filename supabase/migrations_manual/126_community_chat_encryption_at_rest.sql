-- =====================================================================
-- Migration 126: Encrypt group-chat message content at rest (AES-256-GCM)
--
-- Message text is no longer stored as plaintext. The `community-messages`
-- Edge Function seals content with AES-256-GCM (fresh random IV per
-- message, auth tag appended, group id bound as AAD) before it reaches
-- the database and opens it again before it is returned to clients:
--
--   envelope: enc.aes256gcm.v1:<base64url(iv || ciphertext || tag)>
--
-- 1) send_community_message: new p_reply_to_content parameter. Content and
--    quote previews are only accepted as valid envelopes (fail-closed: a
--    direct RPC caller can no longer store plaintext).
-- 2) get_community_messages_by_ids: member-only point read used by the
--    realtime path to fetch decrypted message text.
-- 3) community_is_valid_envelope helper.
-- 4) Direct write privileges on the community tables are revoked: all
--    writes must go through the SECURITY DEFINER RPCs.
--
-- Legacy rows written before this migration stay plaintext and are
-- returned as-is by the gateway (graceful transition, no crash).
-- Key material lives only in the CHAT_ENCRYPTION_KEY Edge Function
-- secret — never in this file, never in the client bundle.
-- Safe to run multiple times (idempotent).
-- =====================================================================

BEGIN;

-- ------------------------------------------------------------
-- 1. Envelope guard
-- ------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.community_is_valid_envelope(p_value text)
RETURNS boolean
LANGUAGE sql
IMMUTABLE
SET search_path = pg_catalog
AS $$
    -- 39 base64url chars = the minimum envelope payload (12-byte IV +
    -- 16-byte tag + at least 1 byte of ciphertext). No upper bound that
    -- would reject the largest valid message (2000 chars sealed).
    SELECT p_value IS NOT NULL
       AND char_length(p_value) <= 10000
       AND p_value ~ '^enc\.aes256gcm\.v1:[A-Za-z0-9_-]{39,}$'
$$;

REVOKE ALL ON FUNCTION public.community_is_valid_envelope(text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.community_is_valid_envelope(text) TO service_role;

-- ------------------------------------------------------------
-- 2. send_community_message: envelope-only content + quote parameter
-- ------------------------------------------------------------
DROP FUNCTION IF EXISTS public.send_community_message(
    uuid, text, text, text, text, integer, text, uuid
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
    -- Ciphertext is never trimmed: btrim could only corrupt it, and the
    -- gateway already validated/normalized the plaintext before sealing.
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
        -- Fail closed: text must arrive as a valid AES-256-GCM envelope
        -- sealed by the community-messages gateway. Plaintext is rejected
        -- so the at-rest guarantee holds even against direct RPC calls.
        IF NOT public.community_is_valid_envelope(v_content) THEN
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
        -- The gateway passes a freshly sealed preview for legacy plaintext
        -- originals; encrypted originals are copied verbatim via COALESCE.
        v_reply_content := COALESCE(p_reply_to_content, v_reply_content);
        IF v_reply_content IS NOT NULL
           AND NOT public.community_is_valid_envelope(v_reply_content) THEN
            RETURN jsonb_build_object('success', false, 'error', 'invalid_message');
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

REVOKE ALL ON FUNCTION public.send_community_message(uuid, text, text, text, text, integer, text, uuid, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.send_community_message(uuid, text, text, text, text, integer, text, uuid, text) TO authenticated, service_role;

-- ------------------------------------------------------------
-- 3. get_community_messages_by_ids: member-only point read.
--    Used by the realtime path: INSERT payloads only carry ids, and the
--    clients fetch decrypted text through the gateway with this call.
-- ------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.get_community_messages_by_ids(p_ids uuid[])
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
      -- Hard ceiling matching the gateway's batch size, in case a caller
      -- sends more ids than the gateway allows.
      AND cardinality(p_ids) <= 200;
END;
$$;

REVOKE ALL ON FUNCTION public.get_community_messages_by_ids(uuid[]) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.get_community_messages_by_ids(uuid[]) TO authenticated, service_role;

-- ------------------------------------------------------------
-- 4. No direct table writes: everything goes through the RPCs so sender
--    identity, membership, moderation and the envelope rule are enforced.
--    (Reports/join-requests were already fully revoked in 122/124.)
-- ------------------------------------------------------------
REVOKE INSERT, UPDATE, DELETE, TRUNCATE ON public.community_messages FROM authenticated, anon;
REVOKE INSERT, UPDATE, DELETE, TRUNCATE ON public.community_groups FROM authenticated, anon;
REVOKE INSERT, UPDATE, DELETE, TRUNCATE ON public.community_group_members FROM authenticated, anon;

NOTIFY pgrst, 'reload schema';

COMMIT;

-- =====================================================================
-- Manual verification:
--   -- plaintext is now rejected at the door:
--   SELECT send_community_message('<group-id>', 'hello', 'text');  -- invalid_message
--   -- envelope shape accepted (dummy payload, real ones come from the gateway):
--   SELECT community_is_valid_envelope('enc.aes256gcm.v1:AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA');  -- true
--   SELECT community_is_valid_envelope('hello');  -- false
--   SELECT get_community_messages_by_ids(ARRAY[]::uuid[]);  -- empty set
-- =====================================================================
