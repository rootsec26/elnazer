-- =====================================================================
-- Migration 127: Community admin message visibility + moderation controls
--
-- 1) delete_community_message is now a true soft delete: it keeps the
--    original encrypted/plaintext content and media fields so platform
--    admins can audit what was removed. Senders may delete their own
--    messages; group/platform moderators keep their existing powers.
-- 2) admin_get_community_messages returns deleted metadata plus sender
--    moderation state, so the dashboard can render restored/deleted
--    badges and offer mute/ban/remove actions per message.
-- 3) New platform-admin RPCs:
--      admin_restore_community_message
--      admin_permanently_delete_community_message
-- 4) Admins get a SELECT policy on community_messages for direct reads /
--    realtime. The policy does not filter is_deleted and all message text
--    remains encrypted at rest for post-migration-126 rows.
-- Safe to run multiple times (idempotent).
-- =====================================================================

BEGIN;

-- ------------------------------------------------------------
-- 1. Soft delete preserves the original message payload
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

    -- Senders may remove their own message; moderators/platform admins may
    -- remove any message in groups they moderate.
    IF v_msg.sender_id <> v_uid
       AND NOT public.community_can_moderate(v_msg.group_id, v_uid) THEN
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
-- 2. Admin message browser: deleted metadata + sender moderation state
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
                    'sender_role', sm.role,
                    'sender_is_platform_admin', EXISTS (
                        SELECT 1
                        FROM public.admins sa
                        WHERE sa.user_id = m.sender_id
                    ),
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
-- 3. Admin restore / permanent delete
-- ------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.admin_restore_community_message(p_message_id uuid)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $$
DECLARE
    v_uid uuid := auth.uid();
BEGIN
    IF v_uid IS NULL OR NOT public.community_user_is_admin(v_uid) THEN
        RETURN jsonb_build_object('success', false, 'error', 'forbidden');
    END IF;

    UPDATE public.community_messages
    SET is_deleted = false,
        deleted_at = NULL,
        deleted_by = NULL,
        updated_at = now()
    WHERE id = p_message_id;

    IF NOT FOUND THEN
        RETURN jsonb_build_object('success', false, 'error', 'not_found');
    END IF;

    RETURN jsonb_build_object('success', true);
END;
$$;

CREATE OR REPLACE FUNCTION public.admin_permanently_delete_community_message(p_message_id uuid)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $$
DECLARE
    v_uid uuid := auth.uid();
    v_deleted_id uuid;
BEGIN
    IF v_uid IS NULL OR NOT public.community_user_is_admin(v_uid) THEN
        RETURN jsonb_build_object('success', false, 'error', 'forbidden');
    END IF;

    DELETE FROM public.community_messages
    WHERE id = p_message_id
    RETURNING id INTO v_deleted_id;

    IF v_deleted_id IS NULL THEN
        RETURN jsonb_build_object('success', false, 'error', 'not_found');
    END IF;

    RETURN jsonb_build_object('success', true);
END;
$$;

REVOKE ALL ON FUNCTION public.admin_restore_community_message(uuid) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.admin_permanently_delete_community_message(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.admin_restore_community_message(uuid) TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.admin_permanently_delete_community_message(uuid) TO authenticated, service_role;

-- ------------------------------------------------------------
-- 4. Admin direct SELECT for reads/realtime (no is_deleted filter)
-- ------------------------------------------------------------
DROP POLICY IF EXISTS community_messages_admin_select ON public.community_messages;
CREATE POLICY community_messages_admin_select
    ON public.community_messages
    FOR SELECT TO authenticated
    USING (
        EXISTS (
            SELECT 1
            FROM public.admins a
            WHERE a.user_id = auth.uid()
        )
    );

GRANT SELECT ON public.community_messages TO authenticated;

NOTIFY pgrst, 'reload schema';

COMMIT;

-- =====================================================================
-- Manual verification:
--   SELECT delete_community_message('<message-id>');                 -- keeps content/media_url
--   SELECT admin_get_community_messages(NULL, 50);                   -- includes is_deleted rows
--   SELECT admin_restore_community_message('<message-id>');
--   SELECT admin_permanently_delete_community_message('<message-id>');
-- =====================================================================
