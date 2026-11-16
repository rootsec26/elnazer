-- ROLLBACK for 105_misc_locks — regenerated 2026-11-16 from live catalog (defs: _db_snapshot/function_defs_raw.txt; policies/proacl: live SELECT).
-- Run inside a transaction.

-- restore get_user_initial_data
CREATE OR REPLACE FUNCTION public.get_user_initial_data(p_user_id uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'auth'
AS $function$
DECLARE
    v_profile JSONB;
    v_role TEXT;
    v_ban JSONB;
BEGIN
    -- Get profile
    SELECT jsonb_build_object(
        'id', p.id,
        'display_name', COALESCE(p.display_name, au.raw_user_meta_data->>'full_name', au.raw_user_meta_data->>'name'),
        'avatar_url', p.avatar_url,
        'academic_level', p.academic_level,
        'email', au.email
    ) INTO v_profile
    FROM auth.users au
    LEFT JOIN public.profiles p ON p.id = au.id
    WHERE au.id = p_user_id;

    -- Get role (priority: admins > user_roles > profiles)
    IF EXISTS (SELECT 1 FROM public.admins WHERE user_id = p_user_id AND role = 'super_admin') THEN
        v_role := 'super_admin';
    ELSIF EXISTS (SELECT 1 FROM public.admins WHERE user_id = p_user_id AND role = 'admin') THEN
        v_role := 'admin';
    ELSIF EXISTS (SELECT 1 FROM public.admins WHERE user_id = p_user_id AND role = 'doctor') THEN
        v_role := 'doctor';
    ELSE
        SELECT role INTO v_role FROM public.user_roles WHERE user_id = p_user_id;
        IF v_role IS NULL THEN
            SELECT role INTO v_role FROM public.profiles WHERE id = p_user_id;
        END IF;
    END IF;

    -- Get ban status (safe query - handles missing columns)
    BEGIN
        SELECT jsonb_build_object(
            'is_banned', true,
            'ban_type', ban_type,
            'ban_reason', ban_reason,
            'ban_expires_at', ban_expires_at,
            'days_remaining', GREATEST(0, EXTRACT(DAY FROM (ban_expires_at - NOW()))::INTEGER),
            'requires_admin', COALESCE(requires_admin, false)
        ) INTO v_ban
        FROM public.student_bans
        WHERE user_id = p_user_id
          AND is_active = true
          AND (ban_expires_at IS NULL OR ban_expires_at > NOW())
        LIMIT 1;
    EXCEPTION WHEN OTHERS THEN
        v_ban := NULL;
    END;

    RETURN jsonb_build_object(
        'profile', v_profile,
        'role', v_role,
        'ban_status', COALESCE(v_ban, jsonb_build_object(
            'is_banned', false,
            'ban_type', null,
            'ban_reason', null,
            'ban_expires_at', null,
            'days_remaining', null,
            'requires_admin', false
        ))
    );
END;
$function$

---FN---

REVOKE ALL ON FUNCTION public.get_user_initial_data(uuid) FROM PUBLIC, anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.get_user_initial_data(uuid) TO PUBLIC, anon, authenticated, service_role;

-- restore check_user_access
CREATE OR REPLACE FUNCTION public.check_user_access(user_id_param uuid, unit_id_param uuid)
 RETURNS boolean
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'pg_catalog', 'public'
AS $function$
BEGIN
  RETURN EXISTS (
    SELECT 1 
    FROM user_subscriptions us
    JOIN units u ON u.grade_id = us.grade_id
    WHERE u.id = unit_id_param
      AND us.user_id = user_id_param
      AND us.is_active = true
      AND (us.end_date IS NULL OR us.end_date > NOW())
  ) OR EXISTS (
    SELECT 1 FROM auth.users
    WHERE id = user_id_param
      AND raw_user_meta_data->>'role' IN ('teacher', 'admin')
  );
END;
$function$

---FN---

REVOKE ALL ON FUNCTION public.check_user_access(uuid, uuid) FROM PUBLIC, anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.check_user_access(uuid, uuid) TO PUBLIC, anon, authenticated, service_role;

DROP POLICY IF EXISTS "notifications_insert_self_or_admin" ON public.notifications;
CREATE POLICY "System can insert notifications" ON public.notifications
    FOR INSERT
    TO authenticated
    WITH CHECK (true);
ALTER VIEW public.quizzes_with_ratings RESET (security_invoker);

-- ROLLBACK END
