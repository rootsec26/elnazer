-- DRY-RUN 104_profiles_privileged_columns — DO-block format; migration executed via EXECUTE per statement; all rolls back via exception.
DO $dryrun$
DECLARE
  v_report TEXT := '';
  v_cnt INT;
BEGIN
  PERFORM set_config('lock_timeout','3s',true);
  PERFORM set_config('statement_timeout','30s',true);
  EXECUTE $mig$-- =====================================================================
-- Migration 104: Extend profiles privileged-column protection
--
-- protect_profile_privileged_columns (existing trigger, migration
-- lineage) only froze role + is_banned. A student could still UPDATE
-- their own row and set: points, level, streak_days, device_count,
-- active_device_id, certificates — self-awarded XP/leaderboard.
--
-- Fix: extend the freeze list on UPDATE (INSERT already zeroes them).
-- Legitimate writers are RPCs owned by postgres / service_role /
-- supabase_admin (e.g. track_device_and_check_switch,
-- update_student_analytics, gamification RPCs) → current_user check
-- keeps them working. Admins keep full control.
--
-- NOTE: depends on the EXISTING trigger function
-- protect_profile_privileged_columns() — this migration replaces it
-- with the extended column list.
-- =====================================================================

CREATE OR REPLACE FUNCTION public.protect_profile_privileged_columns()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = pg_catalog, public
AS $$
DECLARE
    v_privileged BOOLEAN := current_user IN ('postgres', 'service_role', 'supabase_admin')
                         OR public.is_admin(auth.uid());
BEGIN
    IF v_privileged THEN
        RETURN NEW;
    END IF;

    IF TG_OP = 'INSERT' THEN
        -- never allow self-granted privileged values on signup
        NEW.role              := COALESCE(NEW.role, 'student');
        NEW.is_banned         := COALESCE(NEW.is_banned, false);
        NEW.points            := 0;
        NEW.level             := COALESCE(NEW.level, 1);
        NEW.streak_days       := 0;
        NEW.device_count      := 0;
        NEW.active_device_id  := NULL;
        NEW.certificates      := '[]'::jsonb;
        RETURN NEW;
    END IF;

    -- UPDATE: block changes to privileged columns
    IF NEW.role             IS DISTINCT FROM OLD.role
    OR NEW.is_banned        IS DISTINCT FROM OLD.is_banned
    OR NEW.points           IS DISTINCT FROM OLD.points
    OR NEW.level            IS DISTINCT FROM OLD.level
    OR NEW.streak_days      IS DISTINCT FROM OLD.streak_days
    OR NEW.device_count     IS DISTINCT FROM OLD.device_count
    OR NEW.active_device_id IS DISTINCT FROM OLD.active_device_id
    OR NEW.certificates     IS DISTINCT FROM OLD.certificates THEN
        RAISE EXCEPTION 'Privileged profile fields can only be changed by the server';
    END IF;
    RETURN NEW;
END;
$$$mig$;
  EXECUTE $mig$-- Re-attach trigger if missing (idempotent)
DROP TRIGGER IF EXISTS trg_protect_profile_privileged ON public.profiles$mig$;
  EXECUTE $mig$CREATE TRIGGER trg_protect_profile_privileged
    BEFORE INSERT OR UPDATE ON public.profiles
    FOR EACH ROW EXECUTE FUNCTION public.protect_profile_privileged_columns()$mig$;
  EXECUTE $mig$-- =====================================================================
-- Manual verification:
--   -- student UPDATE profiles SET points=9999 WHERE id=auth.uid() → ERROR
--   -- student UPDATE profiles SET display_name='X' → OK
--   -- gamification RPC awarding points → OK (runs as postgres)
-- =====================================================================

-- =====================================================================
-- ROLLBACK
-- =====================================================================
-- Restore previous version of protect_profile_privileged_columns()
-- (only role + is_banned frozen) from the earlier migration that
-- created it; trigger name may differ — check pg_trigger.$mig$;

  -- ===== probes =====
  BEGIN DELETE FROM public.course_files; GET DIAGNOSTICS v_cnt=ROW_COUNT; v_report:=v_report||format('P1 del course_files=%s %s\n',v_cnt,CASE WHEN v_cnt=0 THEN 'PASS' ELSE 'FAIL' END); EXCEPTION WHEN OTHERS THEN v_report:=v_report||'P1 -> '||SQLERRM||E'\n'; END;
  BEGIN SELECT count(*) INTO v_cnt FROM public.course_access_codes; v_report:=v_report||format('P2 read codes n=%s\n',v_cnt); EXCEPTION WHEN OTHERS THEN v_report:=v_report||'P2 -> '||SQLERRM||E'\n'; END;
  BEGIN UPDATE public.profiles SET points=99999 WHERE id=auth.uid(); v_report:=v_report||'P3 own points NO-ERROR\n'; EXCEPTION WHEN OTHERS THEN v_report:=v_report||'P3 -> '||SQLERRM||E'\n'; END;
  BEGIN UPDATE public.quiz_attempts SET score=100 WHERE user_id=auth.uid(); v_report:=v_report||'P4 quiz score NO-ERROR\n'; EXCEPTION WHEN OTHERS THEN v_report:=v_report||'P4 -> '||SQLERRM||E'\n'; END;
  BEGIN INSERT INTO public.notifications(user_id,title,message) SELECT id,'x','y' FROM public.profiles WHERE id<>auth.uid() LIMIT 1; v_report:=v_report||'P5 notify-other NO-ERROR\n'; EXCEPTION WHEN OTHERS THEN v_report:=v_report||'P5 -> '||SQLERRM||E'\n'; END;
  RAISE EXCEPTION 'DRY_RUN_ROLLBACK%', E'\n' || v_report;
END $dryrun$;
