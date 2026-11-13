-- ============================================
-- 62: REAL SERVER-SIDE BAN ENFORCEMENT
-- Reuses public.student_bans (migration 11). Adds the missing
-- admin/lift columns, a single source-of-truth function
-- is_user_banned(), RESTRICTIVE RLS policies so a banned student is
-- blocked at the DATABASE level (not just the UI), and two admin-only
-- RPCs: ban_student() and lift_ban().
--
-- Column mapping vs. the spec:
--   user_id  -> student_id      (already REFERENCES auth.users)
--   reason   -> ban_reason      (already NOT NULL)
--   ban_type -> ban_type        (existing CHECK constraint kept)
--   banned_by / lifted_at / lifted_by / expires_at -> NEW columns
--   expires_at mirrors ban_expires_at (old functions only set the
--   latter, so is_user_banned() checks COALESCE of both).
-- ============================================

-- ============================================
-- 1. MISSING COLUMNS ON student_bans
-- ============================================
ALTER TABLE public.student_bans
    ADD COLUMN IF NOT EXISTS banned_by UUID REFERENCES auth.users(id) ON DELETE SET NULL;

ALTER TABLE public.student_bans
    ADD COLUMN IF NOT EXISTS lifted_at TIMESTAMPTZ;

ALTER TABLE public.student_bans
    ADD COLUMN IF NOT EXISTS lifted_by UUID REFERENCES auth.users(id) ON DELETE SET NULL;

ALTER TABLE public.student_bans
    ADD COLUMN IF NOT EXISTS expires_at TIMESTAMPTZ;

COMMENT ON COLUMN public.student_bans.expires_at IS 'Mirror of ban_expires_at for the new ban API; is_user_banned() reads COALESCE(expires_at, ban_expires_at)';

-- ============================================
-- 2. is_user_banned(uid) — single source of truth
-- ============================================
-- NAME COLLISION: is_user_banned(uuid) already exists from
-- migration 17 (AI monitoring) and returns a TABLE read from
-- user_violation_bans. Preserve it under a new name first, then
-- install the boolean version required by the ban RLS policies.
CREATE OR REPLACE FUNCTION public.is_ai_user_banned(p_user_id UUID)
RETURNS TABLE (
    is_banned BOOLEAN,
    ban_type TEXT,
    ban_end_at TIMESTAMPTZ,
    ban_reason TEXT,
    time_remaining_minutes INTEGER
) AS $$
BEGIN
    RETURN QUERY
    SELECT
        true as is_banned,
        b.ban_type,
        b.ban_end_at,
        b.ban_reason,
        EXTRACT(EPOCH FROM (b.ban_end_at - now())) / 60 as time_remaining_minutes
    FROM user_violation_bans b
    WHERE b.user_id = p_user_id
    AND b.is_active = true
    AND b.ban_end_at > now()
    ORDER BY b.ban_end_at DESC
    LIMIT 1;

    IF NOT FOUND THEN
        RETURN QUERY SELECT false, NULL::TEXT, NULL::TIMESTAMPTZ, NULL::TEXT, NULL::INTEGER;
    END IF;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

GRANT EXECUTE ON FUNCTION public.is_ai_user_banned(UUID) TO authenticated;

-- Now safe to replace the old signature with the boolean version
DROP FUNCTION IF EXISTS public.is_user_banned(uuid);

CREATE OR REPLACE FUNCTION public.is_user_banned(uid uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
    SELECT EXISTS (
        SELECT 1
        FROM public.student_bans sb
        WHERE sb.student_id = uid
          AND sb.is_active = true
          AND (COALESCE(sb.expires_at, sb.ban_expires_at) IS NULL
               OR COALESCE(sb.expires_at, sb.ban_expires_at) > now())
    );
$$;

GRANT EXECUTE ON FUNCTION public.is_user_banned(uuid) TO anon, authenticated, service_role;

-- ============================================
-- 3. RLS ON student_bans (admins manage, students read own row)
--    Existing permissive policies are kept; these named policies
--    guarantee the required coverage even on fresh setups.
-- ============================================
ALTER TABLE public.student_bans ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "ban_admins_manage_student_bans" ON public.student_bans;
CREATE POLICY "ban_admins_manage_student_bans" ON public.student_bans
    FOR ALL TO authenticated
    USING (public.is_admin(auth.uid()))
    WITH CHECK (public.is_admin(auth.uid()));

DROP POLICY IF EXISTS "ban_students_read_own" ON public.student_bans;
CREATE POLICY "ban_students_read_own" ON public.student_bans
    FOR SELECT TO authenticated
    USING (student_id = auth.uid());

-- ============================================
-- 4. RESTRICTIVE POLICIES — real enforcement
--    AS RESTRICTIVE policies are AND-ed with the existing permissive
--    ones, so a banned student is blocked even when a permissive
--    policy would allow the row. Admins are always exempt.
--
--    Guard: public.is_user_banned(auth.uid()) is false for admins
--    anyway (they can never be banned), but we also OR is_admin()
--    explicitly so an admin row can never lock the panel out.
--
--    NOT protected on purpose:
--      profiles            -> app needs own profile + ban flag
--      student_bans        -> student must read own ban reason
--      appeals             -> banned student must be able to appeal
--      notifications       -> student must see the ban notification
-- ============================================
DO $$
DECLARE
    v_predicate TEXT := '(NOT public.is_user_banned(auth.uid()) OR public.is_admin(auth.uid()))';
    v_table TEXT;
BEGIN
    -- 4a. CONTENT TABLES: banned students cannot even SELECT content
    FOREACH v_table IN ARRAY ARRAY[
        'courses',
        'units',
        'course_summaries',
        'course_videos',
        'course_files',
        'quizzes',
        'quiz_questions',
        'summaries'
    ]
    LOOP
        IF EXISTS (SELECT 1 FROM pg_tables WHERE schemaname = 'public' AND tablename = v_table) THEN
            EXECUTE format('ALTER TABLE public.%I ENABLE ROW LEVEL SECURITY', v_table);

            EXECUTE format('DROP POLICY IF EXISTS %I ON public.%I', 'ban_restrict_select_' || v_table, v_table);
            EXECUTE format(
                'CREATE POLICY %I ON public.%I AS RESTRICTIVE FOR SELECT TO authenticated USING %s',
                'ban_restrict_select_' || v_table, v_table, v_predicate
            );
        END IF;
    END LOOP;

    -- 4b. STUDENT-WRITTEN TABLES: banned students cannot INSERT/UPDATE
    FOREACH v_table IN ARRAY ARRAY[
        'enrollments',
        'quiz_attempts',
        'reviews',
        'payment_requests',
        'video_progress',
        'messages',
        'assistant_messages'
    ]
    LOOP
        IF EXISTS (SELECT 1 FROM pg_tables WHERE schemaname = 'public' AND tablename = v_table) THEN
            EXECUTE format('ALTER TABLE public.%I ENABLE ROW LEVEL SECURITY', v_table);

            EXECUTE format('DROP POLICY IF EXISTS %I ON public.%I', 'ban_restrict_insert_' || v_table, v_table);
            EXECUTE format(
                'CREATE POLICY %I ON public.%I AS RESTRICTIVE FOR INSERT TO authenticated WITH CHECK %s',
                'ban_restrict_insert_' || v_table, v_table, v_predicate
            );

            EXECUTE format('DROP POLICY IF EXISTS %I ON public.%I', 'ban_restrict_update_' || v_table, v_table);
            EXECUTE format(
                'CREATE POLICY %I ON public.%I AS RESTRICTIVE FOR UPDATE TO authenticated USING %s WITH CHECK %s',
                'ban_restrict_update_' || v_table, v_table, v_predicate, v_predicate
            );
        END IF;
    END LOOP;
END $$;

-- ============================================
-- 5. RPC: ban_student — admin only, upserts the
--    active ban instead of duplicating it.
-- ============================================
CREATE OR REPLACE FUNCTION public.ban_student(
    target_user uuid,
    ban_reason text,
    duration_days integer,
    is_permanent boolean
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
    v_admin_id uuid := auth.uid();
    v_reason text := btrim(COALESCE(ban_reason, ''));
    v_expires_at timestamptz;
    v_ban_id uuid;
    v_existing_id uuid;
    v_student_email text;
BEGIN
    -- Caller must be an admin
    IF v_admin_id IS NULL OR NOT public.is_admin(v_admin_id) THEN
        RETURN jsonb_build_object('success', false, 'message', 'Only admins can ban students');
    END IF;

    -- Cannot ban yourself or another admin
    IF target_user IS NULL OR target_user = v_admin_id THEN
        RETURN jsonb_build_object('success', false, 'message', 'Invalid target user');
    END IF;

    IF public.is_admin(target_user) THEN
        RETURN jsonb_build_object('success', false, 'message', 'Admins cannot be banned');
    END IF;

    -- Reason is required
    IF v_reason = '' THEN
        RETURN jsonb_build_object('success', false, 'message', 'Ban reason is required');
    END IF;

    -- Duration validation
    IF NOT COALESCE(is_permanent, false) THEN
        IF duration_days IS NULL OR duration_days <= 0 THEN
            RETURN jsonb_build_object('success', false, 'message', 'Duration must be greater than 0 days for a temporary ban');
        END IF;
        v_expires_at := now() + make_interval(days => duration_days);
    ELSE
        v_expires_at := NULL; -- permanent
    END IF;

    -- If the student already has an active ban, update it (no duplicates)
    SELECT sb.id INTO v_existing_id
    FROM public.student_bans sb
    WHERE sb.student_id = target_user
      AND sb.is_active = true
      AND (COALESCE(sb.expires_at, sb.ban_expires_at) IS NULL
           OR COALESCE(sb.expires_at, sb.ban_expires_at) > now())
    ORDER BY sb.banned_at DESC
    LIMIT 1;

    IF v_existing_id IS NOT NULL THEN
        UPDATE public.student_bans
        SET ban_reason = v_reason,
            ban_type = 'manual',
            ban_duration_days = CASE WHEN is_permanent THEN NULL ELSE duration_days END,
            ban_expires_at = v_expires_at,
            expires_at = v_expires_at,
            banned_by = v_admin_id,
            is_active = true,
            lifted_at = NULL,
            lifted_by = NULL,
            updated_at = now()
        WHERE id = v_existing_id
        RETURNING id INTO v_ban_id;
    ELSE
        INSERT INTO public.student_bans (
            student_id, ban_type, ban_reason, banned_at,
            ban_duration_days, ban_expires_at, expires_at,
            is_active, banned_by, violation_count, max_violations,
            metadata, created_at, updated_at
        ) VALUES (
            target_user, 'manual', v_reason, now(),
            CASE WHEN is_permanent THEN NULL ELSE duration_days END,
            v_expires_at, v_expires_at,
            true, v_admin_id, 1, 1,
            jsonb_build_object('banned_by_admin_id', v_admin_id, 'is_manual_ban', true),
            now(), now()
        )
        RETURNING id INTO v_ban_id;
    END IF;

    -- Keep the fast-lookup flag in sync (trigger may also do this)
    UPDATE public.profiles SET is_banned = true WHERE id = target_user;

    -- Notify the student (column set varies across installs; never fail the ban)
    BEGIN
        SELECT email INTO v_student_email FROM auth.users WHERE id = target_user;
        INSERT INTO public.notifications (
            user_id, user_email, title, message, type,
            priority, related_content_type, related_content_id,
            sender_id, sender_role, created_at, updated_at
        ) VALUES (
            target_user, v_student_email,
            'Account Suspended',
            CASE
                WHEN v_expires_at IS NULL THEN
                    'Your account has been permanently suspended. Reason: ' || v_reason || '. Contact support for appeal.'
                ELSE
                    'Your account has been suspended until ' || to_char(v_expires_at, 'YYYY-MM-DD') || '. Reason: ' || v_reason
            END,
            'ban', 'urgent', 'security_alert', v_ban_id::text,
            v_admin_id, 'admin', now(), now()
        );
    EXCEPTION WHEN OTHERS THEN
        NULL; -- notifications schema differs; ban itself already succeeded
    END;

    RETURN jsonb_build_object(
        'success', true,
        'message', CASE WHEN v_expires_at IS NULL THEN 'Student permanently banned' ELSE 'Student banned' END,
        'ban_id', v_ban_id,
        'expires_at', v_expires_at
    );
END;
$$;

GRANT EXECUTE ON FUNCTION public.ban_student(uuid, text, integer, boolean) TO authenticated;

-- ============================================
-- 6. RPC: lift_ban — admin only
-- ============================================
CREATE OR REPLACE FUNCTION public.lift_ban(ban_id uuid)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
    v_admin_id uuid := auth.uid();
    v_ban public.student_bans%ROWTYPE;
BEGIN
    IF v_admin_id IS NULL OR NOT public.is_admin(v_admin_id) THEN
        RETURN jsonb_build_object('success', false, 'message', 'Only admins can lift bans');
    END IF;

    SELECT * INTO v_ban FROM public.student_bans WHERE id = ban_id;
    IF NOT FOUND THEN
        RETURN jsonb_build_object('success', false, 'message', 'Ban not found');
    END IF;

    UPDATE public.student_bans
    SET is_active = false,
        lifted_at = now(),
        lifted_by = v_admin_id,
        updated_at = now()
    WHERE id = ban_id;

    -- If no other active ban remains, clear the fast-lookup flag
    IF NOT EXISTS (
        SELECT 1 FROM public.student_bans sb
        WHERE sb.student_id = v_ban.student_id
          AND sb.is_active = true
          AND (COALESCE(sb.expires_at, sb.ban_expires_at) IS NULL
               OR COALESCE(sb.expires_at, sb.ban_expires_at) > now())
    ) THEN
        UPDATE public.profiles SET is_banned = false WHERE id = v_ban.student_id;
    END IF;

    -- Notify the student (never fail the lift)
    BEGIN
        INSERT INTO public.notifications (
            user_id, title, message, type,
            priority, related_content_type, related_content_id,
            sender_id, sender_role, created_at, updated_at
        ) VALUES (
            v_ban.student_id,
            'Account Restored',
            'Your account has been restored. You can now access the platform.',
            'unban', 'high', 'security_alert', ban_id::text,
            v_admin_id, 'admin', now(), now()
        );
    EXCEPTION WHEN OTHERS THEN
        NULL;
    END;

    RETURN jsonb_build_object('success', true, 'message', 'Ban lifted successfully');
END;
$$;

GRANT EXECUTE ON FUNCTION public.lift_ban(uuid) TO authenticated;

-- ============================================
-- VERIFICATION
-- ============================================
SELECT 'Real ban enforcement installed' AS status;
SELECT proname FROM pg_proc WHERE proname IN ('is_user_banned', 'ban_student', 'lift_ban');
SELECT policyname, tablename FROM pg_policies
WHERE schemaname = 'public' AND policyname LIKE 'ban\_%' ORDER BY tablename;
