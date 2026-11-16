-- ROLLBACK for 104_profiles_privileged_columns — GENERATED from _db_snapshot (live SELECT dump).
-- VERIFY against live before running: defs/policies may have drifted since snapshot.
-- Run inside a transaction; review output. Generated: 2026-11-16T05:34:10.992Z


-- restore protect_profile_privileged_columns
protect_profile_privileged_columns|
CREATE OR REPLACE FUNCTION public.protect_profile_privileged_columns()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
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
$function$

---FN---

-- ACL restore (approximation — original had PUBLIC+authenticated EXECUTE):
GRANT EXECUTE ON FUNCTION public.protect_profile_privileged_columns TO anon, authenticated, service_role;

-- NOTE: Restore trigger fn def below; drop the new trigger name if it differs from the original (trg_protect_profile_privileged_columns).

-- ROLLBACK END