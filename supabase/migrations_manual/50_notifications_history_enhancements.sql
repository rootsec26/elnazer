-- Migration: Notifications History Enhancements
-- Adds related_content_title support to bulk RPCs so admin dispatch
-- can store target audience info for the sent-notifications history log.

-- ============================================================================
-- 1. Modify notify_all_active_students to accept related_content_title
-- ============================================================================

DROP FUNCTION IF EXISTS public.notify_all_active_students CASCADE;

CREATE OR REPLACE FUNCTION public.notify_all_active_students(
    p_title TEXT,
    p_message TEXT,
    p_type TEXT,
    p_priority TEXT DEFAULT 'normal',
    p_action_url TEXT DEFAULT NULL,
    p_sender_id UUID DEFAULT NULL,
    p_sender_name TEXT DEFAULT NULL,
    p_related_content_title TEXT DEFAULT NULL
)
RETURNS INTEGER LANGUAGE plpgsql SECURITY DEFINER AS $$
DECLARE
    v_count INTEGER := 0;
BEGIN
    INSERT INTO notifications (
        user_id, user_email, title, message, type, priority,
        action_url, sender_id, sender_name, related_content_title
    )
    SELECT 
        au.id,
        au.email,
        p_title,
        p_message,
        p_type,
        p_priority,
        p_action_url,
        p_sender_id,
        p_sender_name,
        p_related_content_title
    FROM auth.users au
    WHERE au.email IS NOT NULL
    AND NOT EXISTS (
        SELECT 1 FROM admins a WHERE a.user_id = au.id
    );
    
    GET DIAGNOSTICS v_count = ROW_COUNT;
    RETURN v_count;
END;
$$;

-- ============================================================================
-- 2. Modify send_bulk_notification to accept related_content_title
-- ============================================================================

DROP FUNCTION IF EXISTS public.send_bulk_notification CASCADE;

CREATE OR REPLACE FUNCTION public.send_bulk_notification(
    p_user_ids UUID[],
    p_title TEXT,
    p_message TEXT,
    p_type TEXT,
    p_priority TEXT DEFAULT 'normal',
    p_action_url TEXT DEFAULT NULL,
    p_sender_id UUID DEFAULT NULL,
    p_sender_name TEXT DEFAULT NULL,
    p_related_content_title TEXT DEFAULT NULL
)
RETURNS INTEGER LANGUAGE plpgsql SECURITY DEFINER AS $$
DECLARE
    v_count INTEGER := 0;
    v_user_id UUID;
    v_user_email TEXT;
BEGIN
    FOREACH v_user_id IN ARRAY p_user_ids
    LOOP
        SELECT email INTO v_user_email
        FROM auth.users
        WHERE id = v_user_id;
        
        IF v_user_email IS NOT NULL THEN
            INSERT INTO notifications (
                user_id, user_email, title, message, type, priority,
                action_url, sender_id, sender_name, related_content_title
            )
            VALUES (
                v_user_id, v_user_email, p_title, p_message, p_type, p_priority,
                p_action_url, p_sender_id, p_sender_name, p_related_content_title
            );
            
            v_count := v_count + 1;
        END IF;
    END LOOP;
    
    RETURN v_count;
END;
$$;

-- Re-grant execute permissions
GRANT EXECUTE ON FUNCTION public.notify_all_active_students TO authenticated;
GRANT EXECUTE ON FUNCTION public.send_bulk_notification TO authenticated;
