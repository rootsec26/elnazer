#!/usr/bin/env node
// gen_roundtrip.mjs — build BEGIN...ROLLBACK round-trip test SQL per migration.
// Usage: node scripts/gen_roundtrip.mjs <migration_stem>
// Output: _db_snapshot/rt_<stem>.sql  (execute via MCP execute_sql verbatim)
import { readFileSync, writeFileSync } from 'node:fs';

const stem = process.argv[2];
const migFile = `supabase/migrations_manual/${stem}.sql`;
const rbFile = `supabase/rollback/${stem}_rollback.sql`;

const FUNC_MD5 = (names) => `(SELECT md5(coalesce(string_agg(p.proname||'|'||pg_get_function_identity_arguments(p.oid)||'|'||pg_get_functiondef(p.oid)||'|'||coalesce(p.proacl::text,''),E'\\n' ORDER BY p.proname, pg_get_function_identity_arguments(p.oid)),'')) FROM pg_proc p JOIN pg_namespace n ON n.oid=p.pronamespace WHERE n.nspname='public' AND p.proname IN (${names.map(n=>`'${n}'`).join(',')}))`;
const POL_MD5 = (tables) => `(SELECT md5(coalesce(string_agg(tablename||'|'||policyname||'|'||cmd||'|'||roles::text||'|'||coalesce(qual,'')||'|'||coalesce(with_check,'')||'|'||permissive,E'\\n' ORDER BY tablename,policyname),'')) FROM pg_policies WHERE schemaname='public' AND tablename IN (${tables.map(t=>`'${t}'`).join(',')}))`;
const TBL_MD5 = (names) => `(SELECT md5(coalesce(string_agg(c.relname||'|'||c.relkind::text||'|'||c.relrowsecurity||'|'||coalesce(c.relacl::text,''),E'\\n' ORDER BY c.relname),'')) FROM pg_class c JOIN pg_namespace n ON n.oid=c.relnamespace WHERE n.nspname='public' AND c.relname IN (${names.map(t=>`'${t}'`).join(',')}))`;
const VIEW_MD5 = `(SELECT coalesce((SELECT reloptions::text FROM pg_class c JOIN pg_namespace n ON n.oid=c.relnamespace WHERE n.nspname='public' AND c.relname='quizzes_with_ratings'),''))`;

const SPECS = {
  '101_captcha_nonce': `md5(${FUNC_MD5(['consume_captcha_nonce'])} || '|' || ${TBL_MD5(['captcha_nonces'])})`,
  '95a_profiles_public_count_rpc': `md5(${FUNC_MD5(['get_public_student_count'])})`,
  '96_admins_select_policy': `md5(${POL_MD5(['admins'])})`,
  '107c_metadata_role_policies': `md5(${POL_MD5(['secret_room_codes','news','unit_vocabulary'])})`,
  '101a_content_write_lockdown': `md5(${POL_MD5(['course_files','course_videos','content_items','units','unit_videos','unit_files','unit_announcements','summaries'])} || '|' || ${FUNC_MD5(['is_course_instructor'])})`,
  '105_misc_locks': `md5(${FUNC_MD5(['get_user_initial_data','check_user_access'])} || '|' || ${POL_MD5(['notifications'])} || '|' || ${VIEW_MD5})`,
  '107b_idor_admin_notifications': `md5(${FUNC_MD5(['unban_student','ban_student_for_sharing','create_notification','send_bulk_notification','notify_all_active_students'])})`,
  '107f1_admin_write_guards': `md5(${FUNC_MD5(['admin_lift_ban','confirm_admin_action','auto_grade_quiz_attempt','check_and_award_badges'])})`,
  '107f2_confirmed_guards': `md5(${FUNC_MD5(['get_security_alerts','analyze_login_attempt'])})`,
};

const snap = SPECS[stem];
if (!snap) { console.error('no spec for', stem); process.exit(1); }

const mig = readFileSync(migFile, 'utf8');
const rb = readFileSync(rbFile, 'utf8');

const sql = `BEGIN;
SET LOCAL lock_timeout='3s'; SET LOCAL statement_timeout='120s';
CREATE TEMP TABLE _rt(m1 text, m2 text);
INSERT INTO _rt SELECT ${snap};
${mig}
${rb}
UPDATE _rt SET m2 = ${snap};
SELECT m1, m2, CASE WHEN m1=m2 THEN 'ROUNDTRIP_OK' ELSE 'ROLLBACK_MISMATCH' END AS verdict FROM _rt;
ROLLBACK;
`;
writeFileSync(`_db_snapshot/rt_${stem}.sql`, sql);
console.log(`wrote _db_snapshot/rt_${stem}.sql (${sql.length} bytes)`);
