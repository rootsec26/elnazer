-- ROLLBACK for 107b_idor_admin_notifications — GENERATED from _db_snapshot (live SELECT dump).
-- VERIFY against live before running: defs/policies may have drifted since snapshot.
-- Run inside a transaction; review output. Generated: 2026-11-16T05:34:10.992Z


-- restore unban_student
unban_student|p_student_id uuid
CREATE OR REPLACE FUNCTION public.unban_student(p_student_id uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'pg_catalog', 'public'
AS $function$
BEGIN
    -- Delegate to admin_unban_student if it exists
    IF EXISTS (
        SELECT 1 FROM pg_proc WHERE proname = 'admin_unban_student'
    ) THEN
        RETURN public.admin_unban_student(p_student_id);
    END IF;

    -- Fallback: directly unban
    UPDATE public.student_bans
    SET is_active = false, updated_at = NOW()
    WHERE student_id = p_student_id AND is_active = true;

    UPDATE public.profiles
    SET banned_until = NULL, ban_reason = NULL
    WHERE id = p_student_id;

    RETURN jsonb_build_object(
        'success', true,
        'message', 'Student unbanned successfully'
    );
END;
$function$

---FN---

-- ACL restore (approximation — original had PUBLIC+authenticated EXECUTE):
GRANT EXECUTE ON FUNCTION public.unban_student TO anon, authenticated, service_role;

-- restore ban_student_for_sharing
ban_student_for_sharing|p_student_id uuid, p_lecture_id uuid, p_attempted_code text, p_victim_student_id uuid, p_ip_address text, p_device_fingerprint text
CREATE OR REPLACE FUNCTION public.ban_student_for_sharing(p_student_id uuid, p_lecture_id uuid, p_attempted_code text, p_victim_student_id uuid, p_ip_address text DEFAULT NULL::text, p_device_fingerprint text DEFAULT NULL::text)
 RETURNS boolean
 LANGUAGE plpgsql
 SECURITY DEFINER
AS $function$
DECLARE
    v_banned_until TIMESTAMPTZ;
BEGIN
    -- Calculate ban end date (21 days from now)
    v_banned_until := NOW() + INTERVAL '21 days';
    
    -- Update profile with ban
    UPDATE public.profiles
    SET banned_until = v_banned_until,
        ban_reason = 'Code sharing violation detected. Account suspended for 21 days.',
        updated_at = NOW()
    WHERE id = p_student_id;
    
    -- Record violation
    INSERT INTO public.lecture_violations (
        lecture_id, offender_student_id, victim_student_id, 
        attempted_code, ip_address, device_fingerprint, banned_until
    ) VALUES (
        p_lecture_id, p_student_id, p_victim_student_id,
        p_attempted_code, p_ip_address, p_device_fingerprint, v_banned_until
    );
    
    -- Log the violation attempt
    INSERT INTO public.lecture_access_logs (
        lecture_id, student_id, access_type, code_used, 
        ip_address, device_fingerprint
    ) VALUES (
        p_lecture_id, p_student_id, 'violation', p_attempted_code,
        p_ip_address, p_device_fingerprint
    );
    
    RETURN true;
END;
$function$

---FN---

-- ACL restore (approximation — original had PUBLIC+authenticated EXECUTE):
GRANT EXECUTE ON FUNCTION public.ban_student_for_sharing TO anon, authenticated, service_role;

-- restore create_notification
create_notification|p_user_id uuid, p_title text, p_message text, p_type text, p_priority text, p_action_url text, p_action_type text, p_related_content_type text, p_related_content_id text, p_related_content_title text, p_sender_id uuid, p_sender_name text, p_icon_type text, p_image_url text
CREATE OR REPLACE FUNCTION public.create_notification(p_user_id uuid, p_title text, p_message text, p_type text, p_priority text DEFAULT 'normal'::text, p_action_url text DEFAULT NULL::text, p_action_type text DEFAULT 'navigate'::text, p_related_content_type text DEFAULT NULL::text, p_related_content_id text DEFAULT NULL::text, p_related_content_title text DEFAULT NULL::text, p_sender_id uuid DEFAULT NULL::uuid, p_sender_name text DEFAULT NULL::text, p_icon_type text DEFAULT 'default'::text, p_image_url text DEFAULT NULL::text)
 RETURNS uuid
 LANGUAGE plpgsql
 SECURITY DEFINER
AS $function$
DECLARE
    v_notification_id UUID;
    v_user_email TEXT;
BEGIN
    -- Get user email
    SELECT email INTO v_user_email
    FROM auth.users
    WHERE id = p_user_id;
    
    -- Insert notification
    INSERT INTO notifications (
        user_id,
        user_email,
        title,
        message,
        type,
        priority,
        action_url,
        action_type,
        related_content_type,
        related_content_id,
        related_content_title,
        sender_id,
        sender_name,
        icon_type,
        image_url
    )
    VALUES (
        p_user_id,
        v_user_email,
        p_title,
        p_message,
        p_type,
        p_priority,
        p_action_url,
        p_action_type,
        p_related_content_type,
        p_related_content_id,
        p_related_content_title,
        p_sender_id,
        p_sender_name,
        p_icon_type,
        p_image_url
    )
    RETURNING id INTO v_notification_id;
    
    RETURN v_notification_id;
END;
$function$

---FN---

-- ACL restore (approximation — original had PUBLIC+authenticated EXECUTE):
GRANT EXECUTE ON FUNCTION public.create_notification TO anon, authenticated, service_role;

-- restore send_bulk_notification
send_bulk_notification|p_user_ids uuid[], p_title text, p_message text, p_type text, p_priority text, p_action_url text, p_sender_id uuid, p_sender_name text, p_related_content_title text
CREATE OR REPLACE FUNCTION public.send_bulk_notification(p_user_ids uuid[], p_title text, p_message text, p_type text, p_priority text DEFAULT 'normal'::text, p_action_url text DEFAULT NULL::text, p_sender_id uuid DEFAULT NULL::uuid, p_sender_name text DEFAULT NULL::text, p_related_content_title text DEFAULT NULL::text)
 RETURNS integer
 LANGUAGE plpgsql
 SECURITY DEFINER
AS $function$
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
$function$

---FN---

-- ACL restore (approximation — original had PUBLIC+authenticated EXECUTE):
GRANT EXECUTE ON FUNCTION public.send_bulk_notification TO anon, authenticated, service_role;

-- restore notify_all_active_students
notify_all_active_students|p_title text, p_message text, p_type text, p_priority text, p_action_url text, p_sender_id uuid, p_sender_name text, p_related_content_title text
CREATE OR REPLACE FUNCTION public.notify_all_active_students(p_title text, p_message text, p_type text, p_priority text DEFAULT 'normal'::text, p_action_url text DEFAULT NULL::text, p_sender_id uuid DEFAULT NULL::uuid, p_sender_name text DEFAULT NULL::text, p_related_content_title text DEFAULT NULL::text)
 RETURNS integer
 LANGUAGE plpgsql
 SECURITY DEFINER
AS $function$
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
$function$

---FN---

-- ACL restore (approximation — original had PUBLIC+authenticated EXECUTE):
GRANT EXECUTE ON FUNCTION public.notify_all_active_students TO anon, authenticated, service_role;

-- ROLLBACK END