-- 132: dm_send_my_code now delivers the receiver's private_chat_code inside
-- the in-app notification itself, so the requester receives the code directly
-- instead of relying on manual copy/paste. The notification row is only
-- visible to the requester (notifications RLS), which is exactly the person
-- allowed to learn the code — same trust level as manual sharing.
-- The verification step still proves the requester actually received it.

BEGIN;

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
    v_code text;
BEGIN
    SELECT * INTO v_conv FROM public.dm_conversations WHERE id = p_conversation_id;
    IF NOT FOUND OR v_conv.receiver_id <> v_uid THEN
        RETURN jsonb_build_object('success', false, 'error', 'not_found');
    END IF;
    IF v_conv.status <> 'approved_waiting_code' THEN
        RETURN jsonb_build_object('success', false, 'error', 'invalid_state');
    END IF;

    SELECT COALESCE(display_name, full_name), private_chat_code
    INTO v_name, v_code
    FROM public.profiles WHERE id = v_uid;

    PERFORM public.dm_notify(
        v_conv.requester_id,
        'وافق على طلب المحادثة',
        COALESCE(v_name, 'الطالب') || ' وافق على طلبك — كوده الخاص: ' || COALESCE(v_code, '—') || ' — أدخله لبدء المحادثة',
        v_uid,
        v_name,
        v_conv.id
    );

    RETURN jsonb_build_object('success', true);
END;
$$;

REVOKE ALL ON FUNCTION public.dm_send_my_code(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.dm_send_my_code(uuid) TO authenticated, service_role;

NOTIFY pgrst, 'reload schema';

COMMIT;
