-- =====================================================================
-- PROPOSAL ONLY — NOT APPLIED. Review before running in Supabase SQL Editor.
--
-- Purpose: atomic, DB-backed rate limiting for the Vercel serverless
-- endpoints (api/signup, api/captcha/check, api/recaptcha/verify) that
-- currently rely on a per-instance in-memory Map (unreliable on
-- serverless: each cold start / instance has its own counter).
--
-- Uses a fixed-window counter keyed by (key, window_start) so the
-- check-and-increment is a single atomic INSERT ... ON CONFLICT.
-- =====================================================================

CREATE TABLE IF NOT EXISTS public.api_rate_limit_counters (
    bucket_key   TEXT        NOT NULL,           -- e.g. 'signup:1.2.3.4'
    window_start TIMESTAMPTZ NOT NULL,           -- floor(now / window)
    window_secs  INTEGER     NOT NULL,
    hits         INTEGER     NOT NULL DEFAULT 0,
    PRIMARY KEY (bucket_key, window_start, window_secs)
);

-- Service-role / edge functions only. No anon/authenticated access.
ALTER TABLE public.api_rate_limit_counters ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.api_rate_limit_counters FROM anon, authenticated;

-- Atomic check-and-increment. Returns allowed + remaining.
-- p_max: max hits per window. p_window_seconds: window length.
CREATE OR REPLACE FUNCTION public.check_ip_rate_limit(
    p_key             TEXT,
    p_max             INTEGER,
    p_window_seconds  INTEGER DEFAULT 60
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $$
DECLARE
    v_window_start TIMESTAMPTZ;
    v_hits INTEGER;
BEGIN
    v_window_start := to_timestamp(
        floor(extract(epoch FROM now()) / p_window_seconds) * p_window_seconds
    );

    INSERT INTO public.api_rate_limit_counters (bucket_key, window_start, window_secs, hits)
    VALUES (p_key, v_window_start, p_window_seconds, 1)
    ON CONFLICT (bucket_key, window_start, window_secs)
    DO UPDATE SET hits = api_rate_limit_counters.hits + 1
    RETURNING hits INTO v_hits;

    -- Housekeeping: ~1% of calls purge counter rows older than 1 day.
    IF random() < 0.01 THEN
        DELETE FROM public.api_rate_limit_counters
        WHERE window_start < now() - interval '1 day';
    END IF;

    IF v_hits > p_max THEN
        RETURN jsonb_build_object(
            'allowed', false,
            'retry_after_seconds', p_window_seconds
        );
    END IF;

    RETURN jsonb_build_object(
        'allowed', true,
        'remaining', p_max - v_hits
    );
END;
$$;

-- Only service role may execute (edge functions / Vercel api/ use it).
REVOKE ALL ON FUNCTION public.check_ip_rate_limit(TEXT, INTEGER, INTEGER) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.check_ip_rate_limit(TEXT, INTEGER, INTEGER) TO service_role;

-- Manual cleanup if the probabilistic purge is not enough:
-- DELETE FROM public.api_rate_limit_counters
-- WHERE window_start < now() - interval '1 day';
