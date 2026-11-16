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
  

  -- ===== role-aware probes =====
  PERFORM set_config('request.jwt.claims', json_build_object('sub','6393511e-d8ac-482d-b2aa-377da1f85852','role','authenticated')::text, true);
  EXECUTE 'SET LOCAL ROLE authenticated';
  v_report := v_report || format('IDENTITY student cur=%s uid=%s\n', current_user, auth.uid());
  BEGIN UPDATE public.profiles SET full_name='Probe Name', avatar_url='https://example.invalid/a.png' WHERE id=auth.uid(); GET DIAGNOSTICS v_cnt=ROW_COUNT; v_report:=v_report||format('P1 student own full_name/avatar rows=%s %s\n',v_cnt,CASE WHEN v_cnt>0 THEN 'PASS' ELSE 'FAIL-NOROWS' END); EXCEPTION WHEN OTHERS THEN v_report:=v_report||'P1 -> '||SQLERRM||E'\n'; END;
  BEGIN UPDATE public.profiles SET level=99 WHERE id=auth.uid(); v_report:=v_report||'P2 student level NO-ERROR -> FAIL'||E'\n'; EXCEPTION WHEN OTHERS THEN v_report:=v_report||'P2 level denied PASS ('||SQLERRM||')'||E'\n'; END;
  BEGIN UPDATE public.profiles SET device_count=9, streak_days=9, certificates='[]'::jsonb WHERE id=auth.uid(); v_report:=v_report||'P3 student device/streak/certs NO-ERROR -> FAIL'||E'\n'; EXCEPTION WHEN OTHERS THEN v_report:=v_report||'P3 denied PASS ('||SQLERRM||')'||E'\n'; END;
  BEGIN UPDATE public.profiles SET role='admin' WHERE id=auth.uid(); v_report:=v_report||'P4 student role NO-ERROR -> FAIL'||E'\n'; EXCEPTION WHEN OTHERS THEN v_report:=v_report||'P4 role denied PASS ('||SQLERRM||')'||E'\n'; END;
  BEGIN UPDATE public.profiles SET points=999999 WHERE id=auth.uid(); v_report:=v_report||'P5 student points NO-ERROR -> FAIL'||E'\n'; EXCEPTION WHEN OTHERS THEN v_report:=v_report||'P5 points denied PASS ('||SQLERRM||')'||E'\n'; END;
  BEGIN UPDATE public.profiles SET is_banned=false WHERE id=auth.uid(); v_report:=v_report||'P6 student is_banned NO-ERROR -> FAIL'||E'\n'; EXCEPTION WHEN OTHERS THEN v_report:=v_report||'P6 is_banned denied PASS ('||SQLERRM||')'||E'\n'; END;
  -- privileged writer path: DEFINER RPCs run as owner (postgres); simulate with RESET ROLE + admin claims
  EXECUTE 'RESET ROLE';
  PERFORM set_config('request.jwt.claims', json_build_object('sub','d45c444e-b60a-498e-a4c0-f35c270a1773','role','authenticated')::text, true);
  BEGIN UPDATE public.profiles SET role='admin', is_banned=false, points=123 WHERE id='6393511e-d8ac-482d-b2aa-377da1f85852'; GET DIAGNOSTICS v_cnt=ROW_COUNT; v_report:=v_report||format('P7 server-path admin update rows=%s %s\n',v_cnt,CASE WHEN v_cnt>0 THEN 'PASS' ELSE 'FAIL-NOROWS' END); EXCEPTION WHEN OTHERS THEN v_report:=v_report||'P7 -> '||SQLERRM||E'\n'; END;
  -- real DEFINER path as the student: track_device_and_check_switch must keep working
  PERFORM set_config('request.jwt.claims', json_build_object('sub','6393511e-d8ac-482d-b2aa-377da1f85852','role','authenticated')::text, true);
  EXECUTE 'SET LOCAL ROLE authenticated';
  BEGIN SELECT count(*) INTO v_cnt FROM public.track_device_and_check_switch('6393511e-d8ac-482d-b2aa-377da1f85852','probe-fp','127.0.0.1'); v_report:=v_report||format('P8 track_device self rows=%s (guard passed if no forbidden)\n',v_cnt); EXCEPTION WHEN OTHERS THEN v_report:=v_report||'P8 track_device -> '||SQLERRM||E'\n'; END;
  EXECUTE 'RESET ROLE';
  RAISE EXCEPTION 'DRY_RUN_ROLLBACK%', E'\n' || v_report;
END $dryrun$;
