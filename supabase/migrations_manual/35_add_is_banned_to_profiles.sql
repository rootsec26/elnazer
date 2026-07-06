-- 1. Add is_banned column to profiles (fast-lookup flag)
ALTER TABLE public.profiles
ADD COLUMN IF NOT EXISTS is_banned BOOLEAN DEFAULT false;

-- Create index for fast ban lookups
CREATE INDEX IF NOT EXISTS idx_profiles_is_banned
ON public.profiles (is_banned)
WHERE is_banned = true;

-- 2. Function to sync is_banned flag from student_bans to profiles
CREATE OR REPLACE FUNCTION public.sync_profile_ban_status()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
    v_has_active_ban BOOLEAN;
BEGIN
    -- Check if the student has any active ban
    SELECT EXISTS (
        SELECT 1 FROM public.student_bans
        WHERE student_id = COALESCE(NEW.student_id, OLD.student_id)
          AND is_active = true
          AND (ban_expires_at IS NULL OR ban_expires_at > NOW())
    ) INTO v_has_active_ban;

    -- Update the profiles.is_banned flag
    UPDATE public.profiles
    SET is_banned = v_has_active_ban,
        updated_at = NOW()
    WHERE id = COALESCE(NEW.student_id, OLD.student_id);

    RETURN COALESCE(NEW, OLD);
END;
$$;

-- 3. Trigger: sync is_banned whenever student_bans changes
DROP TRIGGER IF EXISTS trg_sync_ban_status ON public.student_bans;
CREATE TRIGGER trg_sync_ban_status
    AFTER INSERT OR UPDATE OR DELETE ON public.student_bans
    FOR EACH ROW
    EXECUTE FUNCTION public.sync_profile_ban_status();

-- 4. Enable Realtime on profiles for ban detection
-- (Supabase dashboard may also need this toggled on)
ALTER PUBLICATION supabase_realtime ADD TABLE public.profiles;

-- 5. Backfill: set is_banned for any existing active bans
UPDATE public.profiles p
SET is_banned = true
WHERE EXISTS (
    SELECT 1 FROM public.student_bans sb
    WHERE sb.student_id = p.id
      AND sb.is_active = true
      AND (sb.ban_expires_at IS NULL OR sb.ban_expires_at > NOW())
);

-- 6. RLS: students can read their own is_banned status
-- (already covered by existing profiles RLS, but ensure SELECT is allowed)
DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM pg_policies
        WHERE policyname = 'Users can read own profile'
          AND tablename = 'profiles'
    ) THEN
        CREATE POLICY "Users can read own profile"
        ON public.profiles
        FOR SELECT
        USING (id = auth.uid());
    END IF;
END;
$$;
