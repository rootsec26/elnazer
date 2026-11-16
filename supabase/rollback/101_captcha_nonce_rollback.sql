-- ROLLBACK for 101_captcha_nonce — GENERATED from _db_snapshot (live SELECT dump).
-- VERIFY against live before running: defs/policies may have drifted since snapshot.
-- Run inside a transaction; review output. Generated: 2026-11-16T05:34:10.989Z

DROP TABLE IF EXISTS public.captcha_nonces;
DROP FUNCTION IF EXISTS public.captcha_nonces;

-- NOTE: DROP new table+function; nonce API calls revert with api/ deploy.

-- ROLLBACK END