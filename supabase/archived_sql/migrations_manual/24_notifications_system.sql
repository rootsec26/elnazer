-- Notifications System Migration for Platform
-- Complete in-app notification system with real-time updates

-- ============================================================================
-- 0. ENSURE CLEAN STATE (Fix for partial migrations)
-- ============================================================================

-- Drop functions first to avoid dependency issues (all versions)
DROP FUNCTION IF EXISTS public.create_notification(uuid, text, text, text, text, text, text, text, text, text, text, text);
DROP FUNCTION IF EXISTS public.mark_notification_read(uuid);
DROP FUNCTION IF EXISTS public.mark_notification_read();
DROP FUNCTION IF EXISTS public.mark_all_notifications_read(uuid);
DROP FUNCTION IF EXISTS public.mark_all_notifications_read();
DROP FUNCTION IF EXISTS public.get_unread_notification_count(uuid);
DROP FUNCTION IF EXISTS public.get_unread_notification_count();
DROP FUNCTION IF EXISTS public.send_bulk_notification(text[], text, text, text, text, text, text, text);
DROP FUNCTION IF EXISTS public.notify_all_active_students(text, text, text, text, text, text);
DROP FUNCTION IF EXISTS public.cleanup_old_notifications(integer);
DROP FUNCTION IF EXISTS public.cleanup_old_notifications();
DROP FUNCTION IF EXISTS public.ensure_notification_preferences();

-- ============================================================================
-- 1. NOTIFICATIONS TABLE
-- ============================================================================

CREATE TABLE IF NOT EXISTS notifications (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    
    -- Recipient
    user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    user_email TEXT NOT NULL,
    
    -- Notification content
    title TEXT NOT NULL,
    message TEXT NOT NULL,
    
    -- Notification type and category
    type TEXT NOT NULL CHECK (type IN (
        'new_summary',        -- New study material added
        'new_news',          -- Platform news/announcement
        'new_quiz',          -- New quiz available
        'appeal_update',     -- Appeal status changed
        'secret_room_code',  -- Secret room access granted
        'course_enrollment', -- Enrolled in course
        'system_update',     -- Platform update
        'quiz_reminder',     -- Quiz deadline reminder
        'achievement',       -- Achievement unlocked
        'security_alert',    -- Security notification
        'welcome',           -- Welcome message
        'custom'             -- Custom notification
    )),
    
    -- Priority level
    priority TEXT DEFAULT 'normal' CHECK (priority IN ('low', 'normal', 'high', 'urgent')),
    
    -- Status
    is_read BOOLEAN DEFAULT false,
    read_at TIMESTAMPTZ,
    
    -- Action/Link
    action_url TEXT,           -- Where to navigate when clicked
    action_type TEXT DEFAULT 'navigate' CHECK (action_type IN ('navigate', 'external', 'modal', 'none')),
    
    -- Related content (for context)
    related_content_type TEXT,
    related_content_id TEXT,
    related_content_title TEXT,
    
    -- Sender info
    sender_id UUID REFERENCES auth.users(id) ON DELETE SET NULL,
    sender_name TEXT,
    sender_role TEXT,
    
    -- Image/Icon
    icon_type TEXT DEFAULT 'default' CHECK (icon_type IN (
        'default', 'summary', 'news', 'quiz', 'appeal', 'secret_room', 
        'course', 'system', 'reminder', 'achievement', 'security', 'welcome'
    )),
    image_url TEXT,
    
    -- Expiry (optional)
    expires_at TIMESTAMPTZ,
    
    -- Timestamps
    created_at TIMESTAMPTZ DEFAULT now(),
    updated_at TIMESTAMPTZ DEFAULT now()
);

-- ============================================================================
-- 2. NOTIFICATION PREFERENCES TABLE
-- ============================================================================

CREATE TABLE IF NOT EXISTS notification_preferences (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    
    -- Email notifications
    email_new_summary BOOLEAN DEFAULT true,
    email_new_news BOOLEAN DEFAULT true,
    email_new_quiz BOOLEAN DEFAULT true,
    email_appeal_update BOOLEAN DEFAULT true,
    email_secret_room_code BOOLEAN DEFAULT true,
    email_course_enrollment BOOLEAN DEFAULT true,
    email_system_update BOOLEAN DEFAULT false,
    email_quiz_reminder BOOLEAN DEFAULT true,
    
    -- Push notifications
    push_new_summary BOOLEAN DEFAULT true,
    push_new_news BOOLEAN DEFAULT true,
    push_new_quiz BOOLEAN DEFAULT true,
    push_appeal_update BOOLEAN DEFAULT true,
    push_secret_room_code BOOLEAN DEFAULT true,
    push_course_enrollment BOOLEAN DEFAULT true,
    push_system_update BOOLEAN DEFAULT false,
    push_quiz_reminder BOOLEAN DEFAULT true,
    
    -- In-app notifications
    in_app_enabled BOOLEAN DEFAULT true,
    sound_enabled BOOLEAN DEFAULT true,
    
    -- Quiet hours (optional)
    quiet_hours_start TIME,
    quiet_hours_end TIME,
    quiet_hours_enabled BOOLEAN DEFAULT false,
    
    created_at TIMESTAMPTZ DEFAULT now(),
    updated_at TIMESTAMPTZ DEFAULT now(),
    
    UNIQUE(user_id)
);

-- ============================================================================
-- 3. NOTIFICATION BATCHES (For tracking bulk sends)
-- ============================================================================

CREATE TABLE IF NOT EXISTS notification_batches (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    
    -- Batch info
    batch_name TEXT,
    notification_type TEXT NOT NULL,
    
    -- Recipients
    target_audience TEXT NOT NULL CHECK (target_audience IN (
        'all', 'active_students', 'inactive_students', 'enrolled_in_course', 
        'specific_users', 'admins_only', 'teachers_only'
    )),
    target_course_id UUID,
    
    -- Content
    title_template TEXT NOT NULL,
    message_template TEXT NOT NULL,
    
    -- Status
    total_recipients INTEGER DEFAULT 0,
    sent_count INTEGER DEFAULT 0,
    failed_count INTEGER DEFAULT 0,
    status TEXT DEFAULT 'pending' CHECK (status IN ('pending', 'sending', 'completed', 'failed')),
    
    -- Sender
    sent_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
    
    -- Timestamps
    started_at TIMESTAMPTZ,
    completed_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ DEFAULT now()
);

-- ============================================================================
-- 4. NOTIFICATION DEVICE TOKENS (For push notifications)
-- ============================================================================

CREATE TABLE IF NOT EXISTS notification_device_tokens (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    
    -- Device info
    device_token TEXT NOT NULL,
    device_type TEXT NOT NULL CHECK (device_type IN ('web', 'ios', 'android')),
    device_name TEXT,
    
    -- Status
    is_active BOOLEAN DEFAULT true,
    last_used_at TIMESTAMPTZ,
    
    -- Timestamps
    created_at TIMESTAMPTZ DEFAULT now(),
    updated_at TIMESTAMPTZ DEFAULT now(),
    
    UNIQUE(user_id, device_token)
);

-- ============================================================================
-- INDEXES FOR PERFORMANCE
-- ============================================================================

CREATE INDEX IF NOT EXISTS idx_notifications_user ON notifications(user_id);
CREATE INDEX IF NOT EXISTS idx_notifications_user_read ON notifications(user_id, is_read);
CREATE INDEX IF NOT EXISTS idx_notifications_created ON notifications(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_notifications_type ON notifications(type);
CREATE INDEX IF NOT EXISTS idx_notifications_unread ON notifications(user_id, is_read, created_at DESC) WHERE is_read = false;

CREATE INDEX IF NOT EXISTS idx_notif_prefs_user ON notification_preferences(user_id);

CREATE INDEX IF NOT EXISTS idx_device_tokens_user ON notification_device_tokens(user_id);
CREATE INDEX IF NOT EXISTS idx_device_tokens_active ON notification_device_tokens(user_id, is_active) WHERE is_active = true;

-- ============================================================================
-- ENABLE RLS
-- ============================================================================

ALTER TABLE notifications ENABLE ROW LEVEL SECURITY;
ALTER TABLE notification_preferences ENABLE ROW LEVEL SECURITY;
ALTER TABLE notification_batches ENABLE ROW LEVEL SECURITY;
ALTER TABLE notification_device_tokens ENABLE ROW LEVEL SECURITY;

-- ============================================================================
-- RLS POLICIES
-- ============================================================================

-- Notifications Policies
CREATE POLICY "Users can view their own notifications"
    ON notifications
    FOR SELECT
    TO authenticated
    USING (user_id = auth.uid());

CREATE POLICY "Users can update their own notifications (mark as read)"
    ON notifications
    FOR UPDATE
    TO authenticated
    USING (user_id = auth.uid())
    WITH CHECK (user_id = auth.uid());

CREATE POLICY "Users can delete their own notifications"
    ON notifications
    FOR DELETE
    TO authenticated
    USING (user_id = auth.uid());

CREATE POLICY "System can insert notifications"
    ON notifications
    FOR INSERT
    TO authenticated
    WITH CHECK (true);

CREATE POLICY "Admins can manage all notifications"
    ON notifications
    FOR ALL
    TO authenticated
    USING (
        EXISTS (
            SELECT 1 FROM admins
            WHERE user_id = auth.uid()
            AND role IN ('admin', 'super_admin', 'doctor')
        )
    );

-- Notification Preferences Policies
CREATE POLICY "Users can manage their own preferences"
    ON notification_preferences
    FOR ALL
    TO authenticated
    USING (user_id = auth.uid())
    WITH CHECK (user_id = auth.uid());

-- Notification Batches Policies
CREATE POLICY "Only admins can manage batches"
    ON notification_batches
    FOR ALL
    TO authenticated
    USING (
        EXISTS (
            SELECT 1 FROM admins
            WHERE user_id = auth.uid()
            AND role IN ('admin', 'super_admin', 'doctor')
        )
    );

-- Device Tokens Policies
CREATE POLICY "Users can manage their own device tokens"
    ON notification_device_tokens
    FOR ALL
    TO authenticated
    USING (user_id = auth.uid())
    WITH CHECK (user_id = auth.uid());

-- ============================================================================
-- FUNCTIONS
-- ============================================================================

-- Function to create a notification
CREATE OR REPLACE FUNCTION create_notification(
    p_user_id UUID,
    p_title TEXT,
    p_message TEXT,
    p_type TEXT,
    p_priority TEXT DEFAULT 'normal',
    p_action_url TEXT DEFAULT NULL,
    p_action_type TEXT DEFAULT 'navigate',
    p_related_content_type TEXT DEFAULT NULL,
    p_related_content_id TEXT DEFAULT NULL,
    p_related_content_title TEXT DEFAULT NULL,
    p_sender_id UUID DEFAULT NULL,
    p_sender_name TEXT DEFAULT NULL,
    p_icon_type TEXT DEFAULT 'default',
    p_image_url TEXT DEFAULT NULL
)
RETURNS UUID AS $$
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
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Function to mark notification as read
CREATE OR REPLACE FUNCTION mark_notification_read(p_notification_id UUID)
RETURNS BOOLEAN AS $$
BEGIN
    UPDATE notifications
    SET is_read = true,
        read_at = now()
    WHERE id = p_notification_id
    AND user_id = auth.uid();
    
    RETURN FOUND;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Function to mark all notifications as read
CREATE OR REPLACE FUNCTION mark_all_notifications_read()
RETURNS INTEGER AS $$
DECLARE
    v_count INTEGER;
BEGIN
    UPDATE notifications
    SET is_read = true,
        read_at = now()
    WHERE user_id = auth.uid()
    AND is_read = false;
    
    GET DIAGNOSTICS v_count = ROW_COUNT;
    
    RETURN v_count;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Function to get unread count
CREATE OR REPLACE FUNCTION get_unread_notification_count(p_user_id UUID DEFAULT NULL)
RETURNS INTEGER AS $$
DECLARE
    v_user_id UUID;
    v_count INTEGER;
BEGIN
    v_user_id := COALESCE(p_user_id, auth.uid());
    
    SELECT COUNT(*) INTO v_count
    FROM notifications
    WHERE user_id = v_user_id
    AND is_read = false
    AND (expires_at IS NULL OR expires_at > now());
    
    RETURN v_count;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Function to send notification to multiple users
CREATE OR REPLACE FUNCTION send_bulk_notification(
    p_user_ids UUID[],
    p_title TEXT,
    p_message TEXT,
    p_type TEXT,
    p_priority TEXT DEFAULT 'normal',
    p_action_url TEXT DEFAULT NULL,
    p_sender_id UUID DEFAULT NULL,
    p_sender_name TEXT DEFAULT NULL
)
RETURNS INTEGER AS $$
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
                action_url, sender_id, sender_name
            )
            VALUES (
                v_user_id, v_user_email, p_title, p_message, p_type, p_priority,
                p_action_url, p_sender_id, p_sender_name
            );
            
            v_count := v_count + 1;
        END IF;
    END LOOP;
    
    RETURN v_count;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Function to notify all active students
CREATE OR REPLACE FUNCTION notify_all_active_students(
    p_title TEXT,
    p_message TEXT,
    p_type TEXT,
    p_priority TEXT DEFAULT 'normal',
    p_action_url TEXT DEFAULT NULL,
    p_sender_id UUID DEFAULT NULL,
    p_sender_name TEXT DEFAULT NULL
)
RETURNS INTEGER AS $$
DECLARE
    v_count INTEGER := 0;
BEGIN
    INSERT INTO notifications (
        user_id, user_email, title, message, type, priority,
        action_url, sender_id, sender_name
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
        p_sender_name
    FROM auth.users au
    WHERE au.email IS NOT NULL
    AND NOT EXISTS (
        SELECT 1 FROM admins a WHERE a.user_id = au.id
    );
    
    GET DIAGNOSTICS v_count = ROW_COUNT;
    
    RETURN v_count;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Function to delete old read notifications (cleanup)
CREATE OR REPLACE FUNCTION cleanup_old_notifications(p_days INTEGER DEFAULT 30)
RETURNS INTEGER AS $$
DECLARE
    v_count INTEGER;
BEGIN
    DELETE FROM notifications
    WHERE is_read = true
    AND created_at < now() - (p_days || ' days')::INTERVAL;
    
    GET DIAGNOSTICS v_count = ROW_COUNT;
    
    RETURN v_count;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Function to ensure user has notification preferences
CREATE OR REPLACE FUNCTION ensure_notification_preferences()
RETURNS TRIGGER AS $$
BEGIN
    INSERT INTO notification_preferences (user_id)
    VALUES (NEW.id)
    ON CONFLICT (user_id) DO NOTHING;
    
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Trigger to create preferences for new users
CREATE TRIGGER create_notification_preferences_on_signup
    AFTER INSERT ON auth.users
    FOR EACH ROW
    EXECUTE FUNCTION ensure_notification_preferences();

-- Trigger to update timestamps
CREATE OR REPLACE FUNCTION update_notification_updated_at()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = now();
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER update_notifications_timestamp
    BEFORE UPDATE ON notifications
    FOR EACH ROW
    EXECUTE FUNCTION update_notification_updated_at();

CREATE TRIGGER update_notif_prefs_timestamp
    BEFORE UPDATE ON notification_preferences
    FOR EACH ROW
    EXECUTE FUNCTION update_notification_updated_at();

-- ============================================================================
-- GRANT PERMISSIONS
-- ============================================================================

GRANT ALL ON notifications TO authenticated;
GRANT ALL ON notification_preferences TO authenticated;
GRANT ALL ON notification_batches TO authenticated;
GRANT ALL ON notification_device_tokens TO authenticated;
GRANT EXECUTE ON FUNCTION create_notification TO authenticated;
GRANT EXECUTE ON FUNCTION mark_notification_read TO authenticated;
GRANT EXECUTE ON FUNCTION mark_all_notifications_read TO authenticated;
GRANT EXECUTE ON FUNCTION get_unread_notification_count TO authenticated;
GRANT EXECUTE ON FUNCTION send_bulk_notification TO authenticated;
GRANT EXECUTE ON FUNCTION notify_all_active_students TO authenticated;
GRANT EXECUTE ON FUNCTION cleanup_old_notifications TO authenticated;
