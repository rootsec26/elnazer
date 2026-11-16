-- =====================================================================
-- Migration 101: captcha nonce single-use consumption
--
-- Problem: the `captcha_ok` cookie was a stateless HMAC(exp) — valid for
-- 10 minutes and REPLAYABLE: one solved captcha could create unlimited
-- accounts within the window.
--
-- Fix: /api/recaptcha/verify now stores a random nonce in this table and
-- embeds it in the cookie. /api/signup (and /api/captcha/check) call the
-- atomic consume_captcha_nonce() RPC — the nonce is deleted on first
-- use, so the cookie works exactly once.
--
-- Table has RLS enabled with NO policies → only service_role (which
-- bypasses RLS and is the only role granted EXECUTE on the RPC) can
-- touch it. anon/authenticated get nothing.
-- =====================================================================

CREATE TABLE IF NOT EXISTS public.captcha_nonces (
    nonce       TEXT PRIMARY KEY,
    created_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
    expires_at  TIMESTAMPTZ NOT NULL
);

ALTER TABLE public.captcha_nonces ENABLE ROW LEVEL SECURITY;
-- No policies: deny-all for anon/authenticated. service_role bypasses RLS.

-- Atomic consume: returns true exactly once per nonce.
-- Housekeeping: expired rows purged lazily ~1% of calls (same pattern
-- as migration 92).
CREATE OR REPLACE FUNCTION public.consume_captcha_nonce(p_nonce TEXT)
RETURNS BOOLEAN
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $$
DECLARE
    v_deleted INT;
BEGIN
    IF random() < 0.01 THEN
        DELETE FROM public.captcha_nonces WHERE expires_at < now() - interval '1 day';
    END IF;

    DELETE FROM public.captcha_nonces
    WHERE nonce = p_nonce
      AND expires_at > now();
    GET DIAGNOSTICS v_deleted = ROW_COUNT;
    RETURN v_deleted > 0;
END;
$$;

REVOKE ALL ON FUNCTION public.consume_captcha_nonce(TEXT) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.consume_captcha_nonce(TEXT) TO service_role;

-- service_role needs table privileges for the REST insert the Vercel
-- endpoint performs (RLS is bypassed for this role).
GRANT SELECT, INSERT, DELETE ON public.captcha_nonces TO service_role;

-- =====================================================================
-- ROLLBACK
-- =====================================================================
-- DROP FUNCTION IF EXISTS public.consume_captcha_nonce(TEXT);
-- DROP TABLE IF EXISTS public.captcha_nonces;
