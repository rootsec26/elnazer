-- ROLLBACK for 101_captcha_nonce — regenerated 2026-11-16 from live catalog (defs: _db_snapshot/function_defs_raw.txt; policies/proacl: live SELECT).
-- Run inside a transaction.

DROP FUNCTION IF EXISTS public.consume_captcha_nonce(text, integer);
DROP TABLE IF EXISTS public.captcha_nonces;

-- ROLLBACK END
