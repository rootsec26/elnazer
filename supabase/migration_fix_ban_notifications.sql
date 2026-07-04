-- ============================================================
-- MIGRATION 3d: Fix notifications_type_check (ORDER MATTERS)
-- Must drop constraint BEFORE updating rows, then recreate.
-- Run this ENTIRE script as one batch in Supabase SQL Editor.
-- ============================================================

-- STEP 1: Drop the constraint FIRST (so UPDATE can run freely)
ALTER TABLE public.notifications DROP CONSTRAINT IF EXISTS notifications_type_check;

-- STEP 2: Fix all existing rows with invalid types
UPDATE public.notifications 
SET type = 'security_alert' 
WHERE type NOT IN (
    'new_summary', 'new_news', 'new_quiz', 'appeal_update', 
    'secret_room_code', 'course_enrollment', 'system_update', 
    'quiz_reminder', 'achievement', 'security_alert', 'welcome', 'custom',
    'ban', 'unban'
);

-- STEP 3: Recreate constraint with all valid types
ALTER TABLE public.notifications ADD CONSTRAINT notifications_type_check 
    CHECK (type IN (
        'new_summary', 'new_news', 'new_quiz', 'appeal_update', 
        'secret_room_code', 'course_enrollment', 'system_update', 
        'quiz_reminder', 'achievement', 'security_alert', 'welcome', 'custom',
        'ban', 'unban'
    ));

-- STEP 4: Fix admin_ban_student RPC
CREATE OR REPLACE FUNCTION public.admin_ban_student(
    p_student_id UUID,
    p_reason TEXT,
    p_ban_type TEXT DEFAULT 'manual',
    p_duration_days INTEGER DEFAULT NULL
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
    v_admin_id UUID;
    v_admin_role TEXT;
    v_student_email TEXT;
    v_expires_at TIMESTAMPTZ;
    v_ban_id UUID;
BEGIN
    v_admin_id := auth.uid();
    
    SELECT role INTO v_admin_role
    FROM public.admins
    WHERE user_id = v_admin_id AND role IN ('super_admin', 'admin', 'doctor');
    
    IF v_admin_role IS NULL THEN
        RETURN jsonb_build_object('success', false, 'error', 'Only admins can ban students');
    END IF;
    
    SELECT email INTO v_student_email FROM auth.users WHERE id = p_student_id;
    
    IF v_student_email IS NULL THEN
        RETURN jsonb_build_object('success', false, 'error', 'Student not found');
    END IF;
    
    IF EXISTS (
        SELECT 1 FROM public.student_bans
        WHERE student_id = p_student_id AND is_active = true
        AND (ban_expires_at IS NULL OR ban_expires_at > NOW())
    ) THEN
        RETURN jsonb_build_object('success', false, 'error', 'Student is already banned.');
    END IF;
    
    IF p_duration_days IS NOT NULL THEN
        v_expires_at := NOW() + (p_duration_days || ' days')::INTERVAL;
    ELSE
        v_expires_at := NULL;
    END IF;
    
    INSERT INTO public.student_bans (
        student_id, ban_type, ban_reason, ban_duration_days,
        ban_expires_at, is_active, banned_at, violation_count,
        max_violations, metadata
    ) VALUES (
        p_student_id, p_ban_type, COALESCE(p_reason, 'Banned by admin'),
        p_duration_days, v_expires_at, true, NOW(), 1, 1,
        jsonb_build_object('banned_by_admin_id', v_admin_id, 'banned_by_admin_role', v_admin_role, 'banned_at', NOW(), 'is_manual_ban', true)
    )
    RETURNING id INTO v_ban_id;
    
    BEGIN
        INSERT INTO public.notifications (
            user_id, user_email, title, message, type, priority,
            related_content_type, related_content_id,
            sender_id, sender_name, sender_role
        ) VALUES (
            p_student_id, v_student_email, 'Account Suspended',
            CASE WHEN p_duration_days IS NULL THEN 
                'Your account has been permanently suspended. Reason: ' || p_reason || '. Contact admin for appeal.'
            ELSE 
                'Your account has been suspended for ' || p_duration_days || ' days. Reason: ' || p_reason
            END,
            'security_alert', 'urgent', 'security_alert', v_ban_id::TEXT,
            v_admin_id, v_admin_role, v_admin_role
        );
    EXCEPTION WHEN OTHERS THEN
        RAISE NOTICE 'Notification failed (non-critical): %', SQLERRM;
    END;
    
    RETURN jsonb_build_object(
        'success', true, 'message', 'Student banned successfully',
        'ban_id', v_ban_id, 'student_id', p_student_id,
        'ban_type', p_ban_type, 'expires_at', v_expires_at, 'banned_by', v_admin_role
    );
END;
$$;

GRANT EXECUTE ON FUNCTION public.admin_ban_student(UUID, TEXT, TEXT, INTEGER) TO authenticated;


-- STEP 5: Fix admin_unban_student RPC
CREATE OR REPLACE FUNCTION public.admin_unban_student(p_student_id UUID)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
    v_admin_id UUID;
    v_admin_role TEXT;
    v_student_email TEXT;
    v_unbanned_count INTEGER;
BEGIN
    v_admin_id := auth.uid();
    
    SELECT role INTO v_admin_role
    FROM public.admins
    WHERE user_id = v_admin_id AND role IN ('super_admin', 'admin', 'doctor');
    
    IF v_admin_role IS NULL THEN
        RETURN jsonb_build_object('success', false, 'error', 'Only admins can unban students');
    END IF;
    
    SELECT email INTO v_student_email FROM auth.users WHERE id = p_student_id;
    
    IF v_student_email IS NULL THEN
        RETURN jsonb_build_object('success', false, 'error', 'Student not found');
    END IF;
    
    SELECT COUNT(*) INTO v_unbanned_count
    FROM public.student_bans
    WHERE student_id = p_student_id AND is_active = true;
    
    IF v_unbanned_count = 0 THEN
        RETURN jsonb_build_object('success', false, 'error', 'Student is not currently banned');
    END IF;
    
    UPDATE public.student_bans
    SET is_active = false, updated_at = NOW(),
        metadata = metadata || jsonb_build_object(
            'unbanned_by_admin_id', v_admin_id,
            'unbanned_by_admin_role', v_admin_role,
            'unbanned_at', NOW()
        )
    WHERE student_id = p_student_id AND is_active = true;
    
    BEGIN
        INSERT INTO public.notifications (
            user_id, user_email, title, message, type, priority,
            related_content_type, sender_id, sender_name, sender_role
        ) VALUES (
            p_student_id, v_student_email, 'Account Restored',
            'Your account has been restored by admin. You can now access the platform.',
            'security_alert', 'high', 'security_alert',
            v_admin_id, v_admin_role, v_admin_role
        );
    EXCEPTION WHEN OTHERS THEN
        RAISE NOTICE 'Notification failed (non-critical): %', SQLERRM;
    END;
    
    RETURN jsonb_build_object(
        'success', true, 'message', 'Student unbanned successfully',
        'student_id', p_student_id, 'student_email', v_student_email,
        'unbanned_bans', v_unbanned_count, 'unbanned_by', v_admin_role
    );
END;
$$;

GRANT EXECUTE ON FUNCTION public.admin_unban_student(UUID) TO authenticated;
