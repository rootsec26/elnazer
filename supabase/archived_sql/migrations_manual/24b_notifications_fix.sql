-- Fix for notifications system - Add is_read column if missing
-- Run this if you get: ERROR: column "is_read" does not exist

-- Add is_read column if it doesn't exist
DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 
        FROM information_schema.columns 
        WHERE table_name = 'notifications' 
        AND column_name = 'is_read'
    ) THEN
        ALTER TABLE notifications 
        ADD COLUMN is_read BOOLEAN DEFAULT false,
        ADD COLUMN read_at TIMESTAMPTZ;
        
        RAISE NOTICE 'Added is_read and read_at columns to notifications table';
    ELSE
        RAISE NOTICE 'is_read column already exists';
    END IF;
END $$;

-- Ensure other required columns exist
DO $$
BEGIN
    -- Add priority if missing
    IF NOT EXISTS (
        SELECT 1 
        FROM information_schema.columns 
        WHERE table_name = 'notifications' 
        AND column_name = 'priority'
    ) THEN
        ALTER TABLE notifications ADD COLUMN priority TEXT DEFAULT 'normal';
    END IF;
    
    -- Add action_url if missing
    IF NOT EXISTS (
        SELECT 1 
        FROM information_schema.columns 
        WHERE table_name = 'notifications' 
        AND column_name = 'action_url'
    ) THEN
        ALTER TABLE notifications ADD COLUMN action_url TEXT;
    END IF;
    
    -- Add action_type if missing
    IF NOT EXISTS (
        SELECT 1 
        FROM information_schema.columns 
        WHERE table_name = 'notifications' 
        AND column_name = 'action_type'
    ) THEN
        ALTER TABLE notifications ADD COLUMN action_type TEXT DEFAULT 'navigate';
    END IF;
    
    -- Add icon_type if missing
    IF NOT EXISTS (
        SELECT 1 
        FROM information_schema.columns 
        WHERE table_name = 'notifications' 
        AND column_name = 'icon_type'
    ) THEN
        ALTER TABLE notifications ADD COLUMN icon_type TEXT DEFAULT 'default';
    END IF;
    
    -- Add expires_at if missing
    IF NOT EXISTS (
        SELECT 1 
        FROM information_schema.columns 
        WHERE table_name = 'notifications' 
        AND column_name = 'expires_at'
    ) THEN
        ALTER TABLE notifications ADD COLUMN expires_at TIMESTAMPTZ;
    END IF;
    
    -- Add updated_at if missing
    IF NOT EXISTS (
        SELECT 1 
        FROM information_schema.columns 
        WHERE table_name = 'notifications' 
        AND column_name = 'updated_at'
    ) THEN
        ALTER TABLE notifications ADD COLUMN updated_at TIMESTAMPTZ DEFAULT now();
    END IF;
END $$;

-- Recreate functions after ensuring columns exist
-- Drop all possible versions (with and without parameters)
DROP FUNCTION IF EXISTS public.mark_notification_read(uuid);
DROP FUNCTION IF EXISTS public.mark_notification_read();
DROP FUNCTION IF EXISTS public.mark_all_notifications_read(uuid);
DROP FUNCTION IF EXISTS public.mark_all_notifications_read();
DROP FUNCTION IF EXISTS public.get_unread_notification_count(uuid);
DROP FUNCTION IF EXISTS public.get_unread_notification_count();

-- Mark single notification as read
CREATE OR REPLACE FUNCTION public.mark_notification_read(notification_id UUID)
RETURNS BOOLEAN
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
BEGIN
    UPDATE notifications
    SET is_read = true,
        read_at = now()
    WHERE id = notification_id
    AND user_id = auth.uid();
    
    RETURN FOUND;
END;
$$;

-- Mark all notifications as read
CREATE OR REPLACE FUNCTION public.mark_all_notifications_read()
RETURNS INTEGER
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
    updated_count INTEGER;
BEGIN
    UPDATE notifications
    SET is_read = true,
        read_at = now()
    WHERE user_id = auth.uid()
    AND is_read = false;
    
    GET DIAGNOSTICS updated_count = ROW_COUNT;
    RETURN updated_count;
END;
$$;

-- Get unread notification count
CREATE OR REPLACE FUNCTION public.get_unread_notification_count()
RETURNS INTEGER
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
    count INTEGER;
BEGIN
    SELECT COUNT(*) INTO count
    FROM notifications
    WHERE user_id = auth.uid()
    AND is_read = false;
    
    RETURN count;
END;
$$;

-- Add comment
COMMENT ON FUNCTION public.mark_notification_read IS 'Mark a notification as read for the current user';
COMMENT ON FUNCTION public.mark_all_notifications_read IS 'Mark all notifications as read for the current user';
COMMENT ON FUNCTION public.get_unread_notification_count IS 'Get count of unread notifications for the current user';
