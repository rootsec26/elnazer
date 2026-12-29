-- ============================================================
-- Device & Session Telemetry (owner-monitor backend)
--
-- One row per (user, browser session): device type, OS, browser,
-- screen resolution and last_seen heartbeat. Used by the local
-- Owner Monitor page (?tab=owner-monitor) to spot shared accounts
-- and see what devices students use.
--
-- Hard rules:
--   * Users can ONLY write their own row (auth.uid() = user_id) and
--     only bump last_seen_at — a trigger freezes every other column
--     on UPDATE so fingerprints cannot be rewritten.
--   * SELECT is limited to the ghost owner (public.is_ghost_owner()).
--   * No DELETE policy/grant — rows are never removed by clients.
-- ============================================================

CREATE TABLE IF NOT EXISTS public.user_session_telemetry (
    id                uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id           uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    session_key       text NOT NULL,
    device_type       text,
    os_name           text,
    browser_name      text,
    screen_resolution text,
    user_agent        text,
    created_at        timestamptz NOT NULL DEFAULT now(),
    last_seen_at      timestamptz NOT NULL DEFAULT now()
);

-- One row per user per browser session (session_key lives in
-- sessionStorage, so a new tab/browser = a new session).
CREATE UNIQUE INDEX IF NOT EXISTS user_session_telemetry_user_session_idx
    ON public.user_session_telemetry (user_id, session_key);

CREATE INDEX IF NOT EXISTS user_session_telemetry_user_idx
    ON public.user_session_telemetry (user_id);
CREATE INDEX IF NOT EXISTS user_session_telemetry_last_seen_idx
    ON public.user_session_telemetry (last_seen_at DESC);

ALTER TABLE public.user_session_telemetry ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON public.user_session_telemetry FROM PUBLIC, anon;
GRANT SELECT, INSERT, UPDATE ON public.user_session_telemetry TO authenticated;
GRANT ALL ON public.user_session_telemetry TO service_role;

-- Owner-only read (ghost owner configured via owner_config — never hardcoded).
DROP POLICY IF EXISTS user_session_telemetry_select_owner ON public.user_session_telemetry;
CREATE POLICY user_session_telemetry_select_owner
    ON public.user_session_telemetry
    FOR SELECT TO authenticated
    USING (public.is_ghost_owner());

-- Users write only their own session row.
DROP POLICY IF EXISTS user_session_telemetry_insert_own ON public.user_session_telemetry;
CREATE POLICY user_session_telemetry_insert_own
    ON public.user_session_telemetry
    FOR INSERT TO authenticated
    WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS user_session_telemetry_update_own ON public.user_session_telemetry;
CREATE POLICY user_session_telemetry_update_own
    ON public.user_session_telemetry
    FOR UPDATE TO authenticated
    USING (auth.uid() = user_id)
    WITH CHECK (auth.uid() = user_id);

-- Freeze the fingerprint columns on UPDATE: only last_seen_at may change.
CREATE OR REPLACE FUNCTION public.tg_user_session_telemetry_guard()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = ''
AS $$
BEGIN
    NEW.user_id           := OLD.user_id;
    NEW.session_key       := OLD.session_key;
    NEW.device_type       := OLD.device_type;
    NEW.os_name           := OLD.os_name;
    NEW.browser_name      := OLD.browser_name;
    NEW.screen_resolution := OLD.screen_resolution;
    NEW.user_agent        := OLD.user_agent;
    NEW.created_at        := OLD.created_at;
    RETURN NEW;
END;
$$;

REVOKE ALL ON FUNCTION public.tg_user_session_telemetry_guard() FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS user_session_telemetry_guard ON public.user_session_telemetry;
CREATE TRIGGER user_session_telemetry_guard
    BEFORE UPDATE ON public.user_session_telemetry
    FOR EACH ROW EXECUTE FUNCTION public.tg_user_session_telemetry_guard();
