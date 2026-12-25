-- =====================================================================
-- Migration 107f-2: confirmed-only write/read guards (batch 2)
--
-- Scope limited to functions verified this round:
--   get_security_alerts   — returned all security_alerts (emails, IPs,
--                           device info) to ANY caller. Frontend caller is
--                           admin-only UI (useSecurityAlerts.ts:110 guards
--                           with isAdmin; SecurityAlertsTab).
--   analyze_login_attempt — internal-only (sole caller:
--                           record_login_attempt, SECURITY DEFINER → runs
--                           as owner). Direct anon/auth EXECUTE allowed
--                           fake risk-score/alert spam.
--
-- Deliberately EXCLUDED (unverified timing): record_login_attempt —
-- may be invoked pre-session during login; needs caller-flow proof
-- before locking. See report.
--
-- ROLLBACK: restore defs from _db_snapshot/function_defs_raw.txt
-- (get_security_alerts|, analyze_login_attempt|) and re-GRANT as before.
-- =====================================================================

-- ---------- get_security_alerts: admin-only ----------
CREATE OR REPLACE FUNCTION public.get_security_alerts(p_limit integer DEFAULT 50, p_offset integer DEFAULT 0, p_severity text DEFAULT NULL::text, p_resolved boolean DEFAULT NULL::boolean, p_alert_type text DEFAULT NULL::text)
 RETURNS TABLE(id uuid, alert_type text, severity text, user_id uuid, user_email text, title text, description text, details jsonb, ip_address inet, device_info jsonb, is_resolved boolean, resolved_by uuid, resolved_at timestamp with time zone, resolution_notes text, created_at timestamp with time zone, user_name text)
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
BEGIN
    -- 107f-2: security alerts are admin-only data.
    IF auth.role() IS DISTINCT FROM 'service_role'
       AND (auth.uid() IS NULL OR NOT public.is_admin(auth.uid())) THEN
        RAISE EXCEPTION 'forbidden' USING ERRCODE = '42501';
    END IF;

    RETURN QUERY
    SELECT
        sa.id, sa.alert_type, sa.severity, sa.user_id, sa.user_email,
        sa.title, sa.description, sa.details, sa.ip_address, sa.device_info,
        sa.is_resolved, sa.resolved_by, sa.resolved_at, sa.resolution_notes,
        sa.created_at,
        COALESCE(p.full_name, au.raw_user_meta_data->>'full_name', au.email) as user_name
    FROM public.security_alerts sa
    LEFT JOIN public.profiles p ON p.id = sa.user_id
    LEFT JOIN auth.users au ON au.id = sa.user_id
    WHERE (p_severity IS NULL OR sa.severity = p_severity)
    AND (p_resolved IS NULL OR sa.is_resolved = p_resolved)
    AND (p_alert_type IS NULL OR sa.alert_type = p_alert_type)
    ORDER BY sa.created_at DESC
    LIMIT p_limit OFFSET p_offset;
END;
$function$;

REVOKE EXECUTE ON FUNCTION public.get_security_alerts(integer, integer, text, boolean, text) FROM PUBLIC, anon;
GRANT  EXECUTE ON FUNCTION public.get_security_alerts(integer, integer, text, boolean, text) TO authenticated, service_role;

-- ---------- analyze_login_attempt: internal/service only ----------
REVOKE EXECUTE ON FUNCTION public.analyze_login_attempt(uuid, text, inet, text, jsonb, text) FROM PUBLIC, anon, authenticated;
GRANT  EXECUTE ON FUNCTION public.analyze_login_attempt(uuid, text, inet, text, jsonb, text) TO service_role;

-- =====================================================================
-- ROLLBACK (manual): restore both previous definitions from
-- _db_snapshot/function_defs_raw.txt and re-GRANT EXECUTE to
-- anon/authenticated (they had it before).
-- =====================================================================
