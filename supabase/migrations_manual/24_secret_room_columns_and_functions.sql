-- 24_secret_room_columns_and_functions.sql
-- Migration to add Secret Room related columns to profiles and define RPC functions

-- Add columns to profiles table
ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS secret_room_status TEXT DEFAULT 'inactive' CHECK (secret_room_status IN ('inactive', 'active', 'banned')),
  ADD COLUMN IF NOT EXISTS secret_room_ban_until TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS secret_room_password_hash TEXT,
  ADD COLUMN IF NOT EXISTS secret_room_last_ban TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS secret_room_last_unban TIMESTAMPTZ;

-- Enable Row Level Security on profiles if not already
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;

-- Function to set secret room password (hash stored)
CREATE OR REPLACE FUNCTION public.set_secret_room_password(p_user_id UUID, p_plain_password TEXT)
RETURNS VOID AS $$
DECLARE
  v_hash TEXT;
BEGIN
  -- Simple SHA256 hash (PostgreSQL built-in) using digest from pgcrypto
  PERFORM pg_extension_version('pgcrypto');
  v_hash := encode(digest(p_plain_password, 'sha256'), 'hex');
  UPDATE public.profiles
  SET secret_room_password_hash = v_hash,
      secret_room_status = 'active',
      secret_room_last_unban = now()
  WHERE id = p_user_id;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Function to ban a student from secret room
CREATE OR REPLACE FUNCTION public.ban_student_secret_room(p_user_id UUID, p_reason TEXT, p_duration_days INTEGER)
RETURNS VOID AS $$
BEGIN
  UPDATE public.profiles
  SET secret_room_status = 'banned',
      secret_room_ban_until = now() + (p_duration_days || ' days')::INTERVAL,
      secret_room_last_ban = now()
  WHERE id = p_user_id;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Function to unban a student (if cooldown passed)
CREATE OR REPLACE FUNCTION public.unban_student_secret_room(p_user_id UUID)
RETURNS TEXT AS $$
DECLARE
  v_until TIMESTAMPTZ;
BEGIN
  SELECT secret_room_ban_until INTO v_until FROM public.profiles WHERE id = p_user_id;
  IF v_until IS NULL OR now() >= v_until THEN
    UPDATE public.profiles
    SET secret_room_status = 'active',
        secret_room_ban_until = NULL,
        secret_room_last_unban = now()
    WHERE id = p_user_id;
    RETURN 'unbanned';
  ELSE
    RETURN concat('cannot unban yet, remaining: ', EXTRACT(EPOCH FROM (v_until - now())) , ' seconds');
  END IF;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Grant execute permissions to authenticated users
GRANT EXECUTE ON FUNCTION public.set_secret_room_password(UUID, TEXT) TO authenticated;
GRANT EXECUTE ON FUNCTION public.ban_student_secret_room(UUID, TEXT, INTEGER) TO authenticated;
GRANT EXECUTE ON FUNCTION public.unban_student_secret_room(UUID) TO authenticated;

-- Verify creation
SELECT '✅ Secret Room columns and functions added' AS status;
