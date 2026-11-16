-- DRY-RUN 101_captcha_nonce — DO-block format; migration executed via EXECUTE per statement; all rolls back via exception.
DO $dryrun$
DECLARE
  v_report TEXT := '';
  v_cnt INT;
BEGIN
  PERFORM set_config('lock_timeout','3s',true);
  PERFORM set_config('statement_timeout','30s',true);
  EXECUTE $mig$-- =====================================================================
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
)$mig$;
  EXECUTE $mig$ALTER TABLE public.captcha_nonces ENABLE ROW LEVEL SECURITY$mig$;
  EXECUTE $mig$-- No policies: deny-all for anon/authenticated. service_role bypasses RLS.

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
$$$mig$;
  EXECUTE $mig$REVOKE ALL ON FUNCTION public.consume_captcha_nonce(TEXT, INTEGER) FROM PUBLIC, anon, authenticated$mig$;
  EXECUTE $mig$GRANT EXECUTE ON FUNCTION public.consume_captcha_nonce(TEXT, INTEGER) TO service_role$mig$;
  EXECUTE $mig$-- service_role needs table privileges for the REST insert the Vercel
-- endpoint performs (RLS is bypassed for this role).
GRANT SELECT, INSERT, DELETE ON public.captcha_nonces TO service_role$mig$;

  -- ===== role-aware probes =====
  PERFORM set_config('request.jwt.claims', json_build_object('sub','6393511e-d8ac-482d-b2aa-377da1f85852','role','authenticated')::text, true);
  EXECUTE 'SET LOCAL ROLE authenticated';
  v_report := v_report || format('IDENTITY student cur=%s uid=%s\n', current_user, auth.uid());
  BEGIN PERFORM public.consume_captcha_nonce('probe-nonce',300); v_report:=v_report||'A1 consume_nonce authenticated NO-ERROR -> FAIL'||E'\n'; EXCEPTION WHEN OTHERS THEN v_report:=v_report||'A1 consume_nonce denied PASS ('||SQLERRM||')'||E'\n'; END;
  BEGIN INSERT INTO public.captcha_nonces(nonce,expires_at) VALUES('probe',now()+interval '1 hour'); v_report:=v_report||'A2 insert nonce NO-ERROR -> FAIL'||E'\n'; EXCEPTION WHEN OTHERS THEN v_report:=v_report||'A2 insert nonce denied PASS ('||SQLERRM||')'||E'\n'; END;
  BEGIN SELECT count(*) INTO v_cnt FROM public.captcha_nonces; v_report:=v_report||format('A3 select nonce n=%s %s\n',v_cnt,CASE WHEN v_cnt=0 THEN 'PASS (RLS hides rows)' ELSE 'FAIL' END); EXCEPTION WHEN OTHERS THEN v_report:=v_report||'A3 select nonce denied PASS ('||SQLERRM||')'||E'\n'; END;
  BEGIN IF has_function_privilege('anon','public.consume_captcha_nonce(text,integer)','EXECUTE')=false AND has_function_privilege('authenticated','public.consume_captcha_nonce(text,integer)','EXECUTE')=false AND has_function_privilege('service_role','public.consume_captcha_nonce(text,integer)','EXECUTE')=true THEN v_report:=v_report||'PRIV consume_captcha_nonce PASS'||E'\n'; ELSE v_report:=v_report||'PRIV consume_captcha_nonce FAIL'||E'\n'; END IF; EXCEPTION WHEN OTHERS THEN v_report:=v_report||'PRIV consume -> '||SQLERRM||E'\n'; END;
  BEGIN IF (SELECT relrowsecurity FROM pg_class WHERE oid='public.captcha_nonces'::regclass)=true AND has_table_privilege('service_role','public.captcha_nonces','SELECT')=true THEN v_report:=v_report||'PRIV captcha_nonces RLS+service_role PASS'||E'\n'; ELSE v_report:=v_report||'PRIV captcha_nonces table FAIL'||E'\n'; END IF; EXCEPTION WHEN OTHERS THEN v_report:=v_report||'PRIV table -> '||SQLERRM||E'\n'; END;
  EXECUTE 'RESET ROLE';
  RAISE EXCEPTION 'DRY_RUN_ROLLBACK%', E'\n' || v_report;
END $dryrun$;
