-- DRY-RUN 101_captcha_nonce — transaction + probes + ROLLBACK. Non-transactional stmts: none.
BEGIN;
SET LOCAL lock_timeout='3s'; SET LOCAL statement_timeout='60s';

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
-- p_max_age_seconds enforces per-flow TTL server-side:
--   signup = 300s (5 min), OAuth callback = 1200s (20 min).
-- The shared cookie/nonce expiry is 20 min; the consumer decides how
-- fresh the nonce must be. Housekeeping: expired rows purged lazily.
CREATE OR REPLACE FUNCTION public.consume_captcha_nonce(
    p_nonce TEXT,
    p_max_age_seconds INTEGER DEFAULT 600
)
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
      AND expires_at > now()
      AND created_at > now() - make_interval(secs => GREATEST(p_max_age_seconds, 0));
    GET DIAGNOSTICS v_deleted = ROW_COUNT;
    RETURN v_deleted > 0;
END;
$$;

REVOKE ALL ON FUNCTION public.consume_captcha_nonce(TEXT, INTEGER) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.consume_captcha_nonce(TEXT, INTEGER) TO service_role;

-- service_role needs table privileges for the REST insert the Vercel
-- endpoint performs (RLS is bypassed for this role).
GRANT SELECT, INSERT, DELETE ON public.captcha_nonces TO service_role;

-- =====================================================================
-- ROLLBACK
-- =====================================================================
-- DROP FUNCTION IF EXISTS public.consume_captcha_nonce(TEXT, INTEGER);
-- DROP TABLE IF EXISTS public.captcha_nonces;

SELECT set_config('request.jwt.claims', json_build_object('sub',(SELECT id::text FROM public.profiles LIMIT 1),'role','authenticated')::text, true);
SET LOCAL ROLE authenticated;
DO $probe$ DECLARE v_report TEXT:=''; v_cnt INT; BEGIN
  BEGIN DELETE FROM public.course_files; GET DIAGNOSTICS v_cnt=ROW_COUNT; v_report:=v_report||format('P1 del course_files=%s %s\n',v_cnt,CASE WHEN v_cnt=0 THEN 'PASS' ELSE 'FAIL' END); EXCEPTION WHEN OTHERS THEN v_report:=v_report||'P1 -> '||SQLERRM||E'\n'; END;
  BEGIN SELECT count(*) INTO v_cnt FROM public.course_access_codes; v_report:=v_report||format('P2 read codes n=%s\n',v_cnt); EXCEPTION WHEN OTHERS THEN v_report:=v_report||'P2 -> '||SQLERRM||E'\n'; END;
  BEGIN UPDATE public.profiles SET points=99999 WHERE id=auth.uid(); v_report:=v_report||'P3 own points NO-ERROR(check 104)\n'; EXCEPTION WHEN OTHERS THEN v_report:=v_report||'P3 -> '||SQLERRM||E'\n'; END;
  BEGIN UPDATE public.quiz_attempts SET score=100 WHERE user_id=auth.uid(); v_report:=v_report||'P4 quiz score NO-ERROR(check 103)\n'; EXCEPTION WHEN OTHERS THEN v_report:=v_report||'P4 -> '||SQLERRM||E'\n'; END;
  BEGIN INSERT INTO public.notifications(user_id,title,message) SELECT id,'x','y' FROM public.profiles WHERE id<>auth.uid() LIMIT 1; v_report:=v_report||'P5 notify-other NO-ERROR(check 105)\n'; EXCEPTION WHEN OTHERS THEN v_report:=v_report||'P5 -> '||SQLERRM||E'\n'; END;
  RAISE NOTICE '%', v_report;
END $probe$;
ROLLBACK;
