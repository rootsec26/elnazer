-- ============================================================================
-- 130: Student-initiated moderator (student_mod) upgrade requests
-- ============================================================================
-- A regular student can ask to become a student moderator from the Home
-- page. The request is stored as profiles.moderator_request_at (pending
-- marker). Admins see it as a badge in /admin -> الطلاب and either promote
-- (existing admin_set_student_moderator, which now also clears the request)
-- or dismiss it (admin_dismiss_moderator_request).
-- ============================================================================

BEGIN;

-- ------------------------------------------------------------
-- 1. Column
-- ------------------------------------------------------------
ALTER TABLE public.profiles
    ADD COLUMN IF NOT EXISTS moderator_request_at timestamptz;

-- ------------------------------------------------------------
-- 2. Privileged-columns guard: moderator_request_at can only be
--    changed server-side (same trigger as 129 + this column).
-- ------------------------------------------------------------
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
        NEW.role              := COALESCE(NEW.role, 'student');
        NEW.is_banned         := COALESCE(NEW.is_banned, false);
        NEW.is_moderator      := false;
        NEW.private_chat_code := NULL;
        NEW.moderator_request_at := NULL;
        NEW.points            := 0;
        NEW.level             := COALESCE(NEW.level, 1);
        NEW.streak_days       := 0;
        NEW.device_count      := 0;
        NEW.active_device_id  := NULL;
        NEW.certificates      := '[]'::jsonb;
        RETURN NEW;
    END IF;

    IF NEW.role             IS DISTINCT FROM OLD.role
    OR NEW.is_banned        IS DISTINCT FROM OLD.is_banned
    OR NEW.is_moderator     IS DISTINCT FROM OLD.is_moderator
    OR NEW.private_chat_code IS DISTINCT FROM OLD.private_chat_code
    OR NEW.moderator_request_at IS DISTINCT FROM OLD.moderator_request_at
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
$$;

-- ------------------------------------------------------------
-- 3. student_moderator_status — what the Home card needs to render.
-- ------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.student_moderator_status()
RETURNS jsonb
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = pg_catalog, public, auth
AS $$
DECLARE
    v_uid uuid := auth.uid();
    v_mod boolean;
    v_req timestamptz;
BEGIN
    IF v_uid IS NULL THEN
        RETURN jsonb_build_object('success', false, 'error', 'unauthenticated');
    END IF;
    SELECT is_moderator, moderator_request_at
      INTO v_mod, v_req
    FROM public.profiles WHERE id = v_uid;
    RETURN jsonb_build_object(
        'success', true,
        'is_moderator', COALESCE(v_mod, false),
        'request_pending', (v_req IS NOT NULL)
    );
END;
$$;

REVOKE ALL ON FUNCTION public.student_moderator_status() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.student_moderator_status() TO authenticated, service_role;

-- ------------------------------------------------------------
-- 4. student_request_moderator — one pending request per student.
--    Notifies every admin so the request surfaces immediately.
-- ------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.student_request_moderator()
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public, auth
AS $$
DECLARE
    v_uid uuid := auth.uid();
    v_mod boolean;
    v_req timestamptz;
    v_name text;
    v_admin record;
BEGIN
    IF v_uid IS NULL THEN
        RETURN jsonb_build_object('success', false, 'error', 'unauthenticated');
    END IF;

    SELECT is_moderator, moderator_request_at, COALESCE(display_name, full_name)
      INTO v_mod, v_req, v_name
    FROM public.profiles WHERE id = v_uid;

    IF COALESCE(v_mod, false) THEN
        RETURN jsonb_build_object('success', false, 'error', 'already_moderator');
    END IF;
    IF v_req IS NOT NULL THEN
        RETURN jsonb_build_object('success', true, 'request_pending', true, 'already', true);
    END IF;

    UPDATE public.profiles
    SET moderator_request_at = now()
    WHERE id = v_uid;

    -- Notify all admins (in-app). Skip if the requester IS an admin.
    IF NOT public.is_admin(v_uid) THEN
        FOR v_admin IN
            SELECT a.user_id, au.email
            FROM public.admins a
            JOIN auth.users au ON au.id = a.user_id
        LOOP
            INSERT INTO public.notifications (
                user_id, user_email, title, message, type, priority,
                action_url, action_type, related_content_type,
                sender_id, sender_name, icon_type
            ) VALUES (
                v_admin.user_id, v_admin.email,
                'طلب ترقية مشرف طلابي',
                'الطالب ' || COALESCE(v_name, 'طالب') || ' يطلب أن يصبح مشرف طلابي — راجع طلبه من تاب الطلاب',
                'custom', 'high',
                '/admin', 'navigate', 'moderator_request',
                v_uid, v_name, 'default'
            );
        END LOOP;
    END IF;

    RETURN jsonb_build_object('success', true, 'request_pending', true);
END;
$$;

REVOKE ALL ON FUNCTION public.student_request_moderator() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.student_request_moderator() TO authenticated, service_role;

-- ------------------------------------------------------------
-- 5. student_cancel_moderator_request — withdraw own pending request.
-- ------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.student_cancel_moderator_request()
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public, auth
AS $$
DECLARE
    v_uid uuid := auth.uid();
BEGIN
    IF v_uid IS NULL THEN
        RETURN jsonb_build_object('success', false, 'error', 'unauthenticated');
    END IF;
    UPDATE public.profiles
    SET moderator_request_at = NULL
    WHERE id = v_uid;
    RETURN jsonb_build_object('success', true, 'request_pending', false);
END;
$$;

REVOKE ALL ON FUNCTION public.student_cancel_moderator_request() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.student_cancel_moderator_request() TO authenticated, service_role;

-- ------------------------------------------------------------
-- 6. admin_dismiss_moderator_request — reject a pending request.
-- ------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.admin_dismiss_moderator_request(p_user_id uuid)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public, auth
AS $$
DECLARE
    v_uid uuid := auth.uid();
BEGIN
    IF v_uid IS NULL OR NOT public.is_admin(v_uid) THEN
        RETURN jsonb_build_object('success', false, 'error', 'forbidden');
    END IF;
    UPDATE public.profiles
    SET moderator_request_at = NULL
    WHERE id = p_user_id;
    RETURN jsonb_build_object('success', true);
END;
$$;

REVOKE ALL ON FUNCTION public.admin_dismiss_moderator_request(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.admin_dismiss_moderator_request(uuid) TO authenticated, service_role;

-- ------------------------------------------------------------
-- 7. admin_set_student_moderator — same as 128 + clears any
--    pending upgrade request when the admin decides either way.
-- ------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.admin_set_student_moderator(
    p_user_id uuid,
    p_enabled boolean
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $$
DECLARE
    v_uid uuid := auth.uid();
    v_enabled boolean := COALESCE(p_enabled, false);
BEGIN
    IF v_uid IS NULL OR NOT public.is_admin(v_uid) THEN
        RETURN jsonb_build_object('success', false, 'error', 'forbidden');
    END IF;

    IF NOT EXISTS (SELECT 1 FROM public.profiles WHERE id = p_user_id) THEN
        RETURN jsonb_build_object('success', false, 'error', 'not_found');
    END IF;

    UPDATE public.profiles
    SET is_moderator = v_enabled,
        moderator_request_at = NULL
    WHERE id = p_user_id;

    RETURN jsonb_build_object(
        'success', true,
        'user_id', p_user_id,
        'is_moderator', v_enabled
    );
END;
$$;

REVOKE ALL ON FUNCTION public.admin_set_student_moderator(uuid, boolean) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.admin_set_student_moderator(uuid, boolean) TO authenticated, service_role;

NOTIFY pgrst, 'reload schema';

COMMIT;
