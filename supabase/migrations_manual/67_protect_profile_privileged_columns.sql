-- ============================================
-- 67: PROTECT PRIVILEGED COLUMNS ON public.profiles
--
-- Problem: profiles has "update own profile" policies with NO column
-- restriction. Any logged-in user can run:
--   UPDATE profiles SET role = 'admin' WHERE id = auth.uid()
-- and instantly pass every policy that trusts profiles.role
-- (e.g. the course_videos/course_files INSERT/UPDATE admin checks).
--
-- Fix: BEFORE INSERT OR UPDATE trigger. Non-admin callers
-- (auth.uid() IS NOT NULL AND NOT is_admin(auth.uid())):
--   * UPDATE -> raise 42501 if a privileged column changed
--   * INSERT -> privileged columns forced to safe defaults
-- auth.uid() IS NULL (SQL editor / service role / migrations) and admins
-- are exempt, so legit flows keep working:
--   * registration trigger, backfills, elevate_* scripts (SQL editor)
--   * sync_profile_ban_status() trigger (fires on student_bans writes,
--     which are admin-only -> caller is admin -> allowed)
--   * OnboardingModal / AuthContext profile edits (name, avatar,
--     academic_level, email, display_name) -> none are privileged
--
-- Privileged columns: role, is_banned.
-- banned_until / ban_reason are NOT protected on purpose:
--   ban_student_for_sharing() (smart_lecture_codes_system.sql) is a
--   student-callable SECURITY DEFINER RPC that UPDATEs those two columns
--   directly at trigger depth 1 -> protecting them would 42501 the
--   code-sharing auto-ban. They can only be self-modified anyway
--   (profiles UPDATE policy is own-row only), so the risk is self-ban.
-- Compared via to_jsonb() so a missing column can never break the trigger.
-- ============================================

CREATE OR REPLACE FUNCTION public.protect_profile_privileged_columns()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
    v_uid uuid := auth.uid();
BEGIN
    -- Service role / SQL editor / migrations: no JWT user -> allow.
    -- pg_trigger_depth() > 1 -> this UPDATE was fired by ANOTHER trigger
    -- (e.g. sync_profile_ban_status syncing is_banned after an auto-ban).
    -- Auto-bans run as the student, so without this the ban sync would hit
    -- the 42501 below. A direct client UPDATE is depth 1 -> still protected.
    IF v_uid IS NULL OR pg_trigger_depth() > 1 THEN
        RETURN COALESCE(NEW, OLD);
    END IF;

    -- Admins may change anything
    IF public.is_admin(v_uid) THEN
        RETURN COALESCE(NEW, OLD);
    END IF;

    IF TG_OP = 'INSERT' THEN
        -- Force privileged columns to safe defaults for non-admin inserts.
        -- jsonb_populate_record ignores keys that don't exist as columns,
        -- so missing columns (banned_until/ban_reason on some DBs) are safe.
        NEW := jsonb_populate_record(NEW, jsonb_build_object(
            'role',      'student',
            'is_banned', false
        ));
        RETURN NEW;
    END IF;

    -- UPDATE: reject changes to privileged columns
    IF (to_jsonb(NEW) ->> 'role')      IS DISTINCT FROM (to_jsonb(OLD) ->> 'role')
    OR (to_jsonb(NEW) ->> 'is_banned') IS DISTINCT FROM (to_jsonb(OLD) ->> 'is_banned')
    THEN
        RAISE EXCEPTION 'permission denied: privileged profile columns cannot be modified'
            USING ERRCODE = '42501';
    END IF;

    RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_protect_profile_privileged_columns ON public.profiles;
CREATE TRIGGER trg_protect_profile_privileged_columns
    BEFORE INSERT OR UPDATE ON public.profiles
    FOR EACH ROW
    EXECUTE FUNCTION public.protect_profile_privileged_columns();

-- ============================================
-- VERIFICATION
-- ============================================
-- As a normal student (app console):
--   await supabase.from('profiles').update({ role: 'admin' }).eq('id', user.id)
--   -> expect 42501 error
--   await supabase.from('profiles').update({ full_name: 'Test' }).eq('id', user.id)
--   -> expect success
-- As admin: role changes still allowed.

-- ============================================
-- ROLLBACK (commented)
-- ============================================
-- DROP TRIGGER IF EXISTS trg_protect_profile_privileged_columns ON public.profiles;
-- DROP FUNCTION IF EXISTS public.protect_profile_privileged_columns();
