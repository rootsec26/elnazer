-- ============================================
-- 69a: COLUMN-LEVEL UPDATE ALLOWLIST ON public.profiles
-- *** DO NOT RUN UNTIL THE FIXED PremiumHero IS LIVE IN PRODUCTION ***
--
-- localhost and production SHARE the same Supabase project. The moment
-- this runs, EVERY client (old deployed bundle included) loses the
-- ability to UPDATE any non-allowlisted profiles column. PremiumHero
-- previously did `update({ points, level })` client-side -> it MUST be
-- replaced by a server-side RPC and deployed BEFORE this migration.
--
-- Live profiles columns (verified): id, email, full_name, phone,
-- avatar_url, role, created_at, updated_at, academic_year,
-- academic_level, username, display_name, points, level, streak_days,
-- is_banned, active_device_id, device_count, academic_system.
-- This file references ONLY those columns.
--
-- Why column grants and not a trigger-allowlist:
--   * Column privileges do NOT apply inside SECURITY DEFINER functions
--     (they run as the owner) -> student/admin-called RPCs like
--     lift_ban, admin_issue_certificate, submit_secret_room_quiz keep
--     working untouched.
--   * A trigger allowlist WOULD hit those RPCs at depth 1 with
--     auth.uid() = caller -> 42501 -> broken ban/cert/points flows.
--
-- What this does NOT cover (still protected by trigger 67):
--   role, is_banned  -> trigger raises 42501 on change for non-admins.
--
-- Client writes AFTER the payload cleanup commits:
--   AuthCallbackPage upsert:  id, full_name, avatar_url
--   OnboardingModal upsert:   id, academic_level, academic_system, full_name
--   AuthContext upsert:       id, display_name
--   upload-avatar upsert:     id, avatar_url   (edge function, authenticated)
--   delete-avatar update:     avatar_url       (edge function, authenticated)
--
-- INSERT is intentionally NOT revoked: the registration trigger and
-- OnboardingModal upsert need it, and trigger 67's INSERT branch
-- (extended below) resets every server-controlled column.
-- ============================================

BEGIN;

-- --------------------------------------------
-- 1. Revoke broad UPDATE, grant column allowlist
-- --------------------------------------------
REVOKE UPDATE ON public.profiles FROM anon;
REVOKE UPDATE ON public.profiles FROM authenticated;

-- Columns the frontend actually writes today (all exist live):
--   full_name, display_name     -> profile display name
--   academic_level/system       -> onboarding only
--   avatar_url                  -> avatar edge functions / OAuth avatar
--   id                          -> REQUIRED: PostgREST upsert translates to
--     INSERT ... ON CONFLICT (id) DO UPDATE SET id = EXCLUDED.id, ...
--     so `id` must be UPDATE-able or EVERY upsert above fails with 403.
--     Safe because the profiles UPDATE RLS policy is own-row only
--     (auth.uid() = id) — a user cannot repoint id to another account.
GRANT UPDATE (
    id,
    full_name,
    display_name,
    academic_level,
    academic_system,
    avatar_url
) ON public.profiles TO authenticated;

-- --------------------------------------------
-- 2. Extend trigger 67's INSERT branch:
--    force ALL server-controlled LIVE columns to safe defaults
--    (same 2-column UPDATE protection stays as second layer)
-- --------------------------------------------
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
    -- pg_trigger_depth() > 1 -> UPDATE fired by ANOTHER trigger
    -- (e.g. ban sync after a student_bans write) -> allow.
    -- A direct client UPDATE is depth 1 -> still protected.
    IF v_uid IS NULL OR pg_trigger_depth() > 1 THEN
        RETURN COALESCE(NEW, OLD);
    END IF;

    -- Admins may change anything
    IF public.is_admin(v_uid) THEN
        RETURN COALESCE(NEW, OLD);
    END IF;

    IF TG_OP = 'INSERT' THEN
        -- Force privileged + server-controlled columns to safe defaults.
        -- Only LIVE columns are listed (verified schema).
        NEW := jsonb_populate_record(NEW, jsonb_build_object(
            'role',               'student',
            'is_banned',          false,
            'points',             0,
            'level',              1,
            'streak_days',        0,
            'active_device_id',   NULL,
            'device_count',       0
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

-- Trigger itself is unchanged (created by migration 67); ensure it exists:
DROP TRIGGER IF EXISTS trg_protect_profile_privileged_columns ON public.profiles;
CREATE TRIGGER trg_protect_profile_privileged_columns
    BEFORE INSERT OR UPDATE ON public.profiles
    FOR EACH ROW
    EXECUTE FUNCTION public.protect_profile_privileged_columns();

COMMIT;

-- ============================================
-- VERIFICATION / CONSOLE TESTS (as a student)
-- ============================================
-- Allowed (expect success):
--   await supabase.from('profiles').update({ full_name: 'Test' }).eq('id', user.id);
--   await supabase.from('profiles').update({ display_name: 'Test' }).eq('id', user.id);
--   await supabase.from('profiles').upsert({ id: user.id, academic_level: '1st Secondary', academic_system: 'General' }, { onConflict: 'id' });
--   await supabase.from('profiles').upsert({ id: user.id, avatar_url: 'https://x/y.png' }, { onConflict: 'id' });
-- Blocked by column grant (expect permission denied for column):
--   await supabase.from('profiles').update({ points: 9999 }).eq('id', user.id);
--   await supabase.from('profiles').update({ level: 99 }).eq('id', user.id);
--   await supabase.from('profiles').update({ streak_days: 999 }).eq('id', user.id);
--   await supabase.from('profiles').update({ email: 'x@y.z' }).eq('id', user.id);
--   await supabase.from('profiles').update({ phone: '0100' }).eq('id', user.id);
--   await supabase.from('profiles').update({ username: 'x' }).eq('id', user.id);
--   await supabase.from('profiles').update({ updated_at: new Date().toISOString() }).eq('id', user.id);
-- Blocked by trigger 67 (expect 42501):
--   await supabase.from('profiles').update({ role: 'admin' }).eq('id', user.id);
--   await supabase.from('profiles').update({ is_banned: false }).eq('id', user.id);
-- Admin/RPC paths (expect success — SECURITY DEFINER ignores grants):
--   lift_ban, admin_issue_certificate, submit_secret_room_quiz,
--   create_student_profile, avatar edge functions.

-- ============================================
-- ROLLBACK (commented)
-- ============================================
-- BEGIN;
-- REVOKE UPDATE (
--     id, full_name, display_name, academic_level, academic_system, avatar_url
-- ) ON public.profiles FROM authenticated;
-- GRANT UPDATE ON public.profiles TO authenticated;
-- GRANT UPDATE ON public.profiles TO anon;
-- -- (restore previous INSERT defaults if desired: role/is_banned only)
-- COMMIT;
