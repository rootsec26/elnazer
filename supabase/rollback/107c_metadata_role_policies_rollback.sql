-- ROLLBACK for 107c_metadata_role_policies — GENERATED from _db_snapshot (live SELECT dump).
-- VERIFY against live before running: defs/policies may have drifted since snapshot.
-- Run inside a transaction; review output. Generated: 2026-11-16T05:34:10.992Z

DROP POLICY IF EXISTS "secret_room_codes_admin_manage"; -- TODO: add ON <table>
DROP FUNCTION IF EXISTS secret_room_codes_admin_manage;
DROP POLICY IF EXISTS "news_delete_admin_only"; -- TODO: add ON <table>
DROP FUNCTION IF EXISTS news_delete_admin_only;
DROP POLICY IF EXISTS "unit_vocabulary_admin_write"; -- TODO: add ON <table>
DROP FUNCTION IF EXISTS unit_vocabulary_admin_write;
-- recreate original policy "Admins can manage secret room codes" on secret_room_codes — copy USING/CHECK verbatim from _db_snapshot/policies_raw.txt
-- recreate original policy "news_delete_admin_and_super_only" on news — copy USING/CHECK verbatim from _db_snapshot/policies_raw.txt
-- recreate original policy "Teachers can manage vocabulary" on unit_vocabulary — copy USING/CHECK verbatim from _db_snapshot/policies_raw.txt

-- ROLLBACK END