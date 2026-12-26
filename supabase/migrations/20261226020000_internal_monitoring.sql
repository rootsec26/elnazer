-- Internal monitoring & security system (Dev Command Center backend).
--
-- Three append-only tables shared by the platform and Vertex:
--   internal_audit_logs          — who did what (immutable)
--   internal_error_logs          — client/runtime error radar
--   internal_security_events     — suspicious behaviour detector
--
-- Hard rules enforced here:
--   * No UPDATE / DELETE / TRUNCATE is possible on any of the three tables
--     (RLS has no write policies AND a trigger raises for every mutation,
--     including service_role).
--   * SELECT is limited to owners/admins (public.admins role
--     'super_admin' | 'admin') via RLS.
--   * INSERT is only possible through the SECURITY DEFINER RPCs below —
--     direct table inserts are denied by RLS for anon/authenticated.
--   * All RPC payloads pass through internal_scrub_jsonb() which strips
--     keys that look like secrets (passwords, tokens, cookies, ...).

-- ============================================================
-- 0. Helper: is the caller an owner/admin?
-- ============================================================
CREATE OR REPLACE FUNCTION public.internal_is_monitor_admin()
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
    SELECT EXISTS (
        SELECT 1
        FROM public.admins a
        WHERE a.user_id = auth.uid()
          AND a.role IN ('super_admin', 'admin')
    );
$$;

REVOKE ALL ON FUNCTION public.internal_is_monitor_admin() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.internal_is_monitor_admin() TO authenticated, service_role;

-- ============================================================
-- 0b. Helper: recursively strip secret-looking keys from jsonb
-- ============================================================
CREATE OR REPLACE FUNCTION public.internal_scrub_jsonb(p_value jsonb)
RETURNS jsonb
LANGUAGE plpgsql
IMMUTABLE
SET search_path = ''
AS $$
DECLARE
    v_key text;
    v_el jsonb;
    v_out jsonb;
BEGIN
    IF p_value IS NULL THEN
        RETURN NULL;
    END IF;

    CASE jsonb_typeof(p_value)
        WHEN 'object' THEN
            v_out := '{}'::jsonb;
            FOR v_key, v_el IN SELECT key, value FROM jsonb_each(p_value)
            LOOP
                IF v_key !~* '(pass|secret|token|api_?key|authorization|cookie|credential|otp|session|jwt|bearer)' THEN
                    v_out := v_out || jsonb_build_object(v_key, public.internal_scrub_jsonb(v_el));
                END IF;
            END LOOP;
            RETURN v_out;
        WHEN 'array' THEN
            SELECT COALESCE(jsonb_agg(public.internal_scrub_jsonb(e)), '[]'::jsonb)
            INTO v_out
            FROM jsonb_array_elements(p_value) AS e;
            RETURN v_out;
        ELSE
            RETURN p_value;
    END CASE;
END;
$$;

REVOKE ALL ON FUNCTION public.internal_scrub_jsonb(jsonb) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.internal_scrub_jsonb(jsonb) TO service_role;

-- ============================================================
-- 1. Tables
-- ============================================================
CREATE TABLE IF NOT EXISTS public.internal_audit_logs (
    id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    created_at  timestamptz NOT NULL DEFAULT now(),
    source_app  text NOT NULL DEFAULT 'platform'
                CHECK (source_app IN ('platform', 'vertex')),
    actor_id    uuid,
    action      text NOT NULL,
    entity_type text,
    entity_id   text,
    before_data jsonb,
    after_data  jsonb,
    meta        jsonb NOT NULL DEFAULT '{}'::jsonb
);

CREATE TABLE IF NOT EXISTS public.internal_error_logs (
    id            uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    created_at    timestamptz NOT NULL DEFAULT now(),
    source_app    text NOT NULL DEFAULT 'platform'
                  CHECK (source_app IN ('platform', 'vertex')),
    user_id       uuid,
    route         text,
    error_message text,
    stack_trace   text,
    severity      text NOT NULL DEFAULT 'error'
                  CHECK (severity IN ('warn', 'error', 'fatal')),
    meta          jsonb NOT NULL DEFAULT '{}'::jsonb
);

CREATE TABLE IF NOT EXISTS public.internal_security_events (
    id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    created_at  timestamptz NOT NULL DEFAULT now(),
    source_app  text NOT NULL DEFAULT 'platform'
                CHECK (source_app IN ('platform', 'vertex')),
    user_id     uuid,
    event_type  text NOT NULL
                CHECK (event_type IN ('spam_burst', 'rate_limit', 'unauthorized_access', 'failed_rpc')),
    details     jsonb NOT NULL DEFAULT '{}'::jsonb
);

CREATE INDEX IF NOT EXISTS internal_audit_logs_created_idx
    ON public.internal_audit_logs (created_at DESC);
CREATE INDEX IF NOT EXISTS internal_audit_logs_source_idx
    ON public.internal_audit_logs (source_app, created_at DESC);
CREATE INDEX IF NOT EXISTS internal_audit_logs_action_idx
    ON public.internal_audit_logs (action, created_at DESC);
CREATE INDEX IF NOT EXISTS internal_error_logs_created_idx
    ON public.internal_error_logs (created_at DESC);
CREATE INDEX IF NOT EXISTS internal_error_logs_route_idx
    ON public.internal_error_logs (route, created_at DESC);
CREATE INDEX IF NOT EXISTS internal_security_events_created_idx
    ON public.internal_security_events (created_at DESC);

-- Realtime needs full row identity for UPDATE/DELETE payloads (we only get
-- INSERTs in practice, but this keeps the publication future-proof).
ALTER TABLE public.internal_audit_logs REPLICA IDENTITY FULL;
ALTER TABLE public.internal_error_logs REPLICA IDENTITY FULL;
ALTER TABLE public.internal_security_events REPLICA IDENTITY FULL;

-- ============================================================
-- 2. Immutability: no UPDATE / DELETE / TRUNCATE — ever.
-- ============================================================
CREATE OR REPLACE FUNCTION public.internal_logs_block_mutation()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = ''
AS $$
BEGIN
    RAISE EXCEPTION 'internal monitoring logs are immutable (%)', TG_OP;
END;
$$;

REVOKE ALL ON FUNCTION public.internal_logs_block_mutation() FROM PUBLIC, anon, authenticated;

DO $$
DECLARE
    t text;
BEGIN
    FOREACH t IN ARRAY ARRAY[
        'internal_audit_logs',
        'internal_error_logs',
        'internal_security_events'
    ] LOOP
        EXECUTE format('DROP TRIGGER IF EXISTS %I ON public.%I', t || '_immutable', t);
        EXECUTE format(
            'CREATE TRIGGER %I BEFORE UPDATE OR DELETE ON public.%I
             FOR EACH ROW EXECUTE FUNCTION public.internal_logs_block_mutation()',
            t || '_immutable', t
        );
        EXECUTE format('DROP TRIGGER IF EXISTS %I ON public.%I', t || '_immutable_truncate', t);
        EXECUTE format(
            'CREATE TRIGGER %I BEFORE TRUNCATE ON public.%I
             FOR EACH STATEMENT EXECUTE FUNCTION public.internal_logs_block_mutation()',
            t || '_immutable_truncate', t
        );
    END LOOP;
END $$;

-- ============================================================
-- 3. Grants + RLS
--    Direct INSERT is denied for everyone except the SECURITY DEFINER
--    RPCs below. SELECT goes through the admin-only policy.
-- ============================================================
REVOKE ALL ON public.internal_audit_logs FROM anon, authenticated;
REVOKE ALL ON public.internal_error_logs FROM anon, authenticated;
REVOKE ALL ON public.internal_security_events FROM anon, authenticated;

GRANT SELECT ON public.internal_audit_logs TO authenticated;
GRANT SELECT ON public.internal_error_logs TO authenticated;
GRANT SELECT ON public.internal_security_events TO authenticated;

GRANT ALL ON public.internal_audit_logs TO service_role;
GRANT ALL ON public.internal_error_logs TO service_role;
GRANT ALL ON public.internal_security_events TO service_role;

ALTER TABLE public.internal_audit_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.internal_error_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.internal_security_events ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS internal_audit_logs_select_admin ON public.internal_audit_logs;
CREATE POLICY internal_audit_logs_select_admin
    ON public.internal_audit_logs
    FOR SELECT TO authenticated
    USING (public.internal_is_monitor_admin());

DROP POLICY IF EXISTS internal_error_logs_select_admin ON public.internal_error_logs;
CREATE POLICY internal_error_logs_select_admin
    ON public.internal_error_logs
    FOR SELECT TO authenticated
    USING (public.internal_is_monitor_admin());

DROP POLICY IF EXISTS internal_security_events_select_admin ON public.internal_security_events;
CREATE POLICY internal_security_events_select_admin
    ON public.internal_security_events
    FOR SELECT TO authenticated
    USING (public.internal_is_monitor_admin());

-- ============================================================
-- 4. Write RPCs (the ONLY way rows get in for end users)
-- ============================================================
CREATE OR REPLACE FUNCTION public.log_internal_audit_event(
    p_source_app text DEFAULT 'platform',
    p_action      text DEFAULT NULL,
    p_entity_type text DEFAULT NULL,
    p_entity_id   text DEFAULT NULL,
    p_before      jsonb DEFAULT NULL,
    p_after       jsonb DEFAULT NULL,
    p_meta        jsonb DEFAULT '{}'::jsonb
)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
    v_id uuid;
BEGIN
    IF p_action IS NULL OR length(btrim(p_action)) = 0 THEN
        RAISE EXCEPTION 'action is required';
    END IF;

    INSERT INTO public.internal_audit_logs
        (source_app, actor_id, action, entity_type, entity_id, before_data, after_data, meta)
    VALUES (
        CASE WHEN p_source_app IN ('platform', 'vertex') THEN p_source_app ELSE 'platform' END,
        auth.uid(),
        left(btrim(p_action), 120),
        left(p_entity_type, 120),
        left(p_entity_id, 200),
        public.internal_scrub_jsonb(p_before),
        public.internal_scrub_jsonb(p_after),
        COALESCE(public.internal_scrub_jsonb(p_meta), '{}'::jsonb)
    )
    RETURNING id INTO v_id;

    RETURN v_id;
END;
$$;

CREATE OR REPLACE FUNCTION public.log_internal_client_error(
    p_source_app    text DEFAULT 'platform',
    p_route         text DEFAULT NULL,
    p_error_message text DEFAULT NULL,
    p_stack_trace   text DEFAULT NULL,
    p_severity      text DEFAULT 'error',
    p_meta          jsonb DEFAULT '{}'::jsonb
)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
    v_id uuid;
    v_severity text;
BEGIN
    v_severity := CASE WHEN p_severity IN ('warn', 'error', 'fatal')
                       THEN p_severity ELSE 'error' END;

    INSERT INTO public.internal_error_logs
        (source_app, user_id, route, error_message, stack_trace, severity, meta)
    VALUES (
        CASE WHEN p_source_app IN ('platform', 'vertex') THEN p_source_app ELSE 'platform' END,
        auth.uid(),
        left(p_route, 500),
        left(p_error_message, 4000),
        left(p_stack_trace, 12000),
        v_severity,
        COALESCE(public.internal_scrub_jsonb(p_meta), '{}'::jsonb)
    )
    RETURNING id INTO v_id;

    RETURN v_id;
END;
$$;

CREATE OR REPLACE FUNCTION public.log_internal_security_event(
    p_source_app text DEFAULT 'platform',
    p_event_type text DEFAULT NULL,
    p_details    jsonb DEFAULT '{}'::jsonb
)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
    v_id uuid;
    v_type text;
BEGIN
    v_type := CASE WHEN p_event_type IN
        ('spam_burst', 'rate_limit', 'unauthorized_access', 'failed_rpc')
        THEN p_event_type ELSE NULL END;

    IF v_type IS NULL THEN
        RAISE EXCEPTION 'invalid security event_type';
    END IF;

    -- user_id always comes from the JWT — callers cannot impersonate others.
    INSERT INTO public.internal_security_events
        (source_app, user_id, event_type, details)
    VALUES (
        CASE WHEN p_source_app IN ('platform', 'vertex') THEN p_source_app ELSE 'platform' END,
        auth.uid(),
        v_type,
        COALESCE(public.internal_scrub_jsonb(p_details), '{}'::jsonb)
    )
    RETURNING id INTO v_id;

    RETURN v_id;
END;
$$;

REVOKE ALL ON FUNCTION public.log_internal_audit_event(text, text, text, text, jsonb, jsonb, jsonb) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.log_internal_client_error(text, text, text, text, text, jsonb) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.log_internal_security_event(text, text, jsonb) FROM PUBLIC;

GRANT EXECUTE ON FUNCTION public.log_internal_audit_event(text, text, text, text, jsonb, jsonb, jsonb) TO anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.log_internal_client_error(text, text, text, text, text, jsonb) TO anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.log_internal_security_event(text, text, jsonb) TO anon, authenticated, service_role;

-- ============================================================
-- 5. Read RPCs — owner/admin only (checked server-side)
-- ============================================================
CREATE OR REPLACE FUNCTION public.internal_list_audit_logs(
    p_source_app text DEFAULT NULL,
    p_action     text DEFAULT NULL,
    p_limit      integer DEFAULT 100
)
RETURNS SETOF public.internal_audit_logs
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
    IF NOT public.internal_is_monitor_admin() THEN
        RAISE EXCEPTION 'forbidden: monitor admin only';
    END IF;

    RETURN QUERY
    SELECT l.*
    FROM public.internal_audit_logs l
    WHERE (p_source_app IS NULL OR l.source_app = p_source_app)
      AND (p_action IS NULL OR l.action = p_action)
    ORDER BY l.created_at DESC
    LIMIT LEAST(GREATEST(COALESCE(p_limit, 100), 1), 500);
END;
$$;

CREATE OR REPLACE FUNCTION public.internal_list_error_logs(
    p_source_app text DEFAULT NULL,
    p_severity   text DEFAULT NULL,
    p_limit      integer DEFAULT 100
)
RETURNS SETOF public.internal_error_logs
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
    IF NOT public.internal_is_monitor_admin() THEN
        RAISE EXCEPTION 'forbidden: monitor admin only';
    END IF;

    RETURN QUERY
    SELECT l.*
    FROM public.internal_error_logs l
    WHERE (p_source_app IS NULL OR l.source_app = p_source_app)
      AND (p_severity IS NULL OR l.severity = p_severity)
    ORDER BY l.created_at DESC
    LIMIT LEAST(GREATEST(COALESCE(p_limit, 100), 1), 500);
END;
$$;

CREATE OR REPLACE FUNCTION public.internal_list_security_events(
    p_source_app text DEFAULT NULL,
    p_limit      integer DEFAULT 100
)
RETURNS SETOF public.internal_security_events
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
    IF NOT public.internal_is_monitor_admin() THEN
        RAISE EXCEPTION 'forbidden: monitor admin only';
    END IF;

    RETURN QUERY
    SELECT l.*
    FROM public.internal_security_events l
    WHERE (p_source_app IS NULL OR l.source_app = p_source_app)
    ORDER BY l.created_at DESC
    LIMIT LEAST(GREATEST(COALESCE(p_limit, 100), 1), 500);
END;
$$;

REVOKE ALL ON FUNCTION public.internal_list_audit_logs(text, text, integer) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.internal_list_error_logs(text, text, integer) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.internal_list_security_events(text, integer) FROM PUBLIC, anon;

GRANT EXECUTE ON FUNCTION public.internal_list_audit_logs(text, text, integer) TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.internal_list_error_logs(text, text, integer) TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.internal_list_security_events(text, integer) TO authenticated, service_role;

-- ============================================================
-- 6. DB-side audit triggers — catch sensitive ops no matter which
--    client (platform / vertex / edge function) performed them.
-- ============================================================

-- 6a. Grade / academic_level changes on profiles
CREATE OR REPLACE FUNCTION public.tg_audit_grade_change()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
    IF OLD.academic_level IS DISTINCT FROM NEW.academic_level THEN
        INSERT INTO public.internal_audit_logs
            (source_app, actor_id, action, entity_type, entity_id, before_data, after_data, meta)
        VALUES (
            'platform',
            auth.uid(),
            'grade_change',
            'profile',
            NEW.id::text,
            jsonb_build_object('academic_level', OLD.academic_level),
            jsonb_build_object('academic_level', NEW.academic_level),
            jsonb_build_object('column', 'profiles.academic_level')
        );
    END IF;
    RETURN NEW;
END;
$$;

-- 6b. Community message delete / pin toggles
CREATE OR REPLACE FUNCTION public.tg_audit_community_message()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
    IF NEW.is_deleted IS DISTINCT FROM OLD.is_deleted AND NEW.is_deleted THEN
        INSERT INTO public.internal_audit_logs
            (source_app, actor_id, action, entity_type, entity_id, before_data, after_data, meta)
        VALUES (
            'platform', auth.uid(), 'message_delete', 'community_message', NEW.id::text,
            jsonb_build_object('is_deleted', OLD.is_deleted),
            jsonb_build_object('is_deleted', NEW.is_deleted, 'deleted_by', NEW.deleted_by),
            jsonb_build_object('group_id', NEW.group_id)
        );
    END IF;

    IF NEW.is_pinned IS DISTINCT FROM OLD.is_pinned THEN
        INSERT INTO public.internal_audit_logs
            (source_app, actor_id, action, entity_type, entity_id, before_data, after_data, meta)
        VALUES (
            'platform', auth.uid(),
            CASE WHEN NEW.is_pinned THEN 'message_pin' ELSE 'message_unpin' END,
            'community_message', NEW.id::text,
            jsonb_build_object('is_pinned', OLD.is_pinned),
            jsonb_build_object('is_pinned', NEW.is_pinned, 'pinned_by', NEW.pinned_by),
            jsonb_build_object('group_id', NEW.group_id)
        );
    END IF;

    RETURN NEW;
END;
$$;

-- 6c. Community member moderation (mute / ban / unban)
CREATE OR REPLACE FUNCTION public.tg_audit_community_member()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
    v_action text;
BEGIN
    v_action := NULL;

    IF (OLD.banned_at IS NULL) <> (NEW.banned_at IS NULL) THEN
        v_action := CASE WHEN NEW.banned_at IS NOT NULL THEN 'user_block' ELSE 'user_unblock' END;
    ELSIF (OLD.muted_until IS NULL) <> (NEW.muted_until IS NULL) THEN
        v_action := CASE WHEN NEW.muted_until IS NOT NULL THEN 'user_mute' ELSE 'user_unmute' END;
    ELSIF OLD.role IS DISTINCT FROM NEW.role THEN
        v_action := 'community_role_change';
    END IF;

    IF v_action IS NOT NULL THEN
        INSERT INTO public.internal_audit_logs
            (source_app, actor_id, action, entity_type, entity_id, before_data, after_data, meta)
        VALUES (
            'platform', auth.uid(), v_action, 'community_member',
            NEW.group_id::text || ':' || NEW.user_id::text,
            jsonb_build_object('role', OLD.role, 'banned_at', OLD.banned_at, 'muted_until', OLD.muted_until),
            jsonb_build_object('role', NEW.role, 'banned_at', NEW.banned_at, 'muted_until', NEW.muted_until,
                               'banned_reason', NEW.banned_reason),
            jsonb_build_object('group_id', NEW.group_id, 'user_id', NEW.user_id, 'tg_op', TG_OP)
        );
    END IF;

    RETURN NEW;
END;
$$;

-- 6d. Community join request approvals (staff_approve / staff_reject)
CREATE OR REPLACE FUNCTION public.tg_audit_join_request()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
    IF NEW.status IS DISTINCT FROM OLD.status
       AND NEW.status IN ('approved', 'rejected') THEN
        INSERT INTO public.internal_audit_logs
            (source_app, actor_id, action, entity_type, entity_id, before_data, after_data, meta)
        VALUES (
            'platform', auth.uid(),
            CASE WHEN NEW.status = 'approved' THEN 'staff_approve' ELSE 'staff_reject' END,
            'community_join_request',
            NEW.group_id::text || ':' || NEW.user_id::text,
            jsonb_build_object('status', OLD.status),
            jsonb_build_object('status', NEW.status, 'reviewed_by', NEW.reviewed_by),
            jsonb_build_object('group_id', NEW.group_id, 'user_id', NEW.user_id)
        );
    END IF;
    RETURN NEW;
END;
$$;

-- 6e. New platform admins granted
CREATE OR REPLACE FUNCTION public.tg_audit_admin_grant()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
    INSERT INTO public.internal_audit_logs
        (source_app, actor_id, action, entity_type, entity_id, before_data, after_data, meta)
    VALUES (
        'platform', auth.uid(), 'staff_approve', 'admin_role', NEW.user_id::text,
        NULL,
        jsonb_build_object('role', NEW.role),
        jsonb_build_object('admins_row_id', NEW.id)
    );
    RETURN NEW;
END;
$$;

-- 6f. DM conversation blocked by a participant
CREATE OR REPLACE FUNCTION public.tg_audit_dm_block()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
    IF NEW.status = 'blocked' AND OLD.status IS DISTINCT FROM 'blocked' THEN
        INSERT INTO public.internal_audit_logs
            (source_app, actor_id, action, entity_type, entity_id, before_data, after_data, meta)
        VALUES (
            'platform', auth.uid(), 'user_block', 'dm_conversation', NEW.id::text,
            jsonb_build_object('status', OLD.status),
            jsonb_build_object('status', NEW.status),
            jsonb_build_object('requester_id', NEW.requester_id, 'receiver_id', NEW.receiver_id)
        );
    END IF;
    RETURN NEW;
END;
$$;

-- Attach triggers only when the target tables exist (they all do in prod,
-- but this keeps the migration safe on fresh/local databases).
DO $$
BEGIN
    IF to_regclass('public.profiles') IS NOT NULL THEN
        EXECUTE 'DROP TRIGGER IF EXISTS internal_audit_grade_change ON public.profiles';
        EXECUTE 'CREATE TRIGGER internal_audit_grade_change
                 AFTER UPDATE ON public.profiles
                 FOR EACH ROW EXECUTE FUNCTION public.tg_audit_grade_change()';
    END IF;

    IF to_regclass('public.community_messages') IS NOT NULL THEN
        EXECUTE 'DROP TRIGGER IF EXISTS internal_audit_community_message ON public.community_messages';
        EXECUTE 'CREATE TRIGGER internal_audit_community_message
                 AFTER UPDATE ON public.community_messages
                 FOR EACH ROW EXECUTE FUNCTION public.tg_audit_community_message()';
    END IF;

    IF to_regclass('public.community_group_members') IS NOT NULL THEN
        EXECUTE 'DROP TRIGGER IF EXISTS internal_audit_community_member ON public.community_group_members';
        EXECUTE 'CREATE TRIGGER internal_audit_community_member
                 AFTER INSERT OR UPDATE ON public.community_group_members
                 FOR EACH ROW EXECUTE FUNCTION public.tg_audit_community_member()';
    END IF;

    IF to_regclass('public.community_join_requests') IS NOT NULL THEN
        EXECUTE 'DROP TRIGGER IF EXISTS internal_audit_join_request ON public.community_join_requests';
        EXECUTE 'CREATE TRIGGER internal_audit_join_request
                 AFTER UPDATE ON public.community_join_requests
                 FOR EACH ROW EXECUTE FUNCTION public.tg_audit_join_request()';
    END IF;

    IF to_regclass('public.admins') IS NOT NULL THEN
        EXECUTE 'DROP TRIGGER IF EXISTS internal_audit_admin_grant ON public.admins';
        EXECUTE 'CREATE TRIGGER internal_audit_admin_grant
                 AFTER INSERT ON public.admins
                 FOR EACH ROW EXECUTE FUNCTION public.tg_audit_admin_grant()';
    END IF;

    IF to_regclass('public.dm_conversations') IS NOT NULL THEN
        EXECUTE 'DROP TRIGGER IF EXISTS internal_audit_dm_block ON public.dm_conversations';
        EXECUTE 'CREATE TRIGGER internal_audit_dm_block
                 AFTER UPDATE ON public.dm_conversations
                 FOR EACH ROW EXECUTE FUNCTION public.tg_audit_dm_block()';
    END IF;
END $$;

-- ============================================================
-- 7. Realtime publication (dashboard live feed)
-- ============================================================
DO $$
DECLARE
    t text;
BEGIN
    IF EXISTS (SELECT 1 FROM pg_publication WHERE pubname = 'supabase_realtime') THEN
        FOREACH t IN ARRAY ARRAY[
            'internal_audit_logs',
            'internal_error_logs',
            'internal_security_events'
        ] LOOP
            IF NOT EXISTS (
                SELECT 1 FROM pg_publication_tables
                WHERE pubname = 'supabase_realtime'
                  AND schemaname = 'public'
                  AND tablename = t
            ) THEN
                EXECUTE format('ALTER PUBLICATION supabase_realtime ADD TABLE public.%I', t);
            END IF;
        END LOOP;
    END IF;
END $$;
