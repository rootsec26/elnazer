#!/usr/bin/env node
// gen_rollback_live.mjs — regenerate rollback files for Phase A+B migrations
// from _db_snapshot/function_defs_raw.txt (current live defs; fingerprint
// unchanged since dump) + live-fetched policy definitions (2026-11-16).
// ACLs: all affected functions currently have proacl
// {=X,postgres=X,anon=X,authenticated=X,service_role=X} → restore EXECUTE
// to PUBLIC, anon, authenticated, service_role.
import { readFileSync, writeFileSync } from 'node:fs';

const outer = JSON.parse(readFileSync('_db_snapshot/function_defs_raw.txt', 'utf8'));
const rows = JSON.parse(outer.result.match(/\[\{[\s\S]*\}\]/)[0]);
const defs = new Map();
for (const r of rows) {
  const nl = r.def.indexOf('\n');
  const key = r.def.slice(0, nl);           // "name|args"
  const body = r.def.slice(nl + 1);         // CREATE OR REPLACE ...
  defs.set(key.split('|')[0], body);
}
const def = (name) => {
  for (const [k, v] of defs) if (k === name) return v;
  throw new Error('def not found: ' + name);
};

const GRANT_ALL = (sig) =>
`REVOKE ALL ON FUNCTION ${sig} FROM PUBLIC, anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION ${sig} TO PUBLIC, anon, authenticated, service_role;`;

const pol = (table, name, cmd, roles, qual, check) => {
  const parts = [`CREATE POLICY "${name}" ON public.${table}`, `FOR ${cmd}`, `TO ${roles}`];
  if (qual) parts.push(`USING (${qual})`);
  if (check) parts.push(`WITH CHECK (${check})`);
  return parts.join('\n    ') + ';';
};

const HDR = (n) => `-- ROLLBACK for ${n} — regenerated 2026-11-16 from live catalog (defs: _db_snapshot/function_defs_raw.txt; policies/proacl: live SELECT).\n-- Run inside a transaction.\n\n`;
const FTR = `\n-- ROLLBACK END\n`;

// ============ live policy expressions (fetched 2026-11-16) ============
const Q = {
  srcAdminManage: `((EXISTS ( SELECT 1
   FROM admins
  WHERE (admins.user_id = auth.uid()))) OR (EXISTS ( SELECT 1
   FROM auth.users
  WHERE ((users.id = auth.uid()) AND ((COALESCE((users.raw_user_meta_data ->> 'admin_role'::text), ''::text) = ANY (ARRAY['admin'::text, 'super_admin'::text, 'doctor'::text, 'viewer'::text])) OR (COALESCE((users.raw_user_meta_data ->> 'role'::text), ''::text) = ANY (ARRAY['admin'::text, 'super_admin'::text, 'doctor'::text, 'viewer'::text])) OR (COALESCE((users.raw_app_meta_data ->> 'admin_role'::text), ''::text) = ANY (ARRAY['admin'::text, 'super_admin'::text, 'doctor'::text, 'viewer'::text])) OR (COALESCE((users.raw_app_meta_data ->> 'role'::text), ''::text) = ANY (ARRAY['admin'::text, 'super_admin'::text, 'doctor'::text, 'viewer'::text])))))))`,
  newsDelete: `(EXISTS ( SELECT 1
   FROM auth.users
  WHERE ((users.id = auth.uid()) AND (((users.raw_app_meta_data ->> 'role'::text) = ANY (ARRAY['admin'::text, 'super-admin'::text, 'super_admin'::text])) OR ((users.raw_user_meta_data ->> 'role'::text) = ANY (ARRAY['admin'::text, 'super-admin'::text, 'super_admin'::text]))))))`,
  teacherMeta: `(EXISTS ( SELECT 1
   FROM auth.users
  WHERE ((users.id = auth.uid()) AND ((users.raw_user_meta_data ->> 'role'::text) = ANY (ARRAY['teacher'::text, 'admin'::text])))))`,
};

const files = {};

// ---------- 101 ----------
files['101_captcha_nonce'] = HDR('101_captcha_nonce') +
`DROP FUNCTION IF EXISTS public.consume_captcha_nonce(text, integer);
DROP TABLE IF EXISTS public.captcha_nonces;
` + FTR;

// ---------- 95a ----------
files['95a_profiles_public_count_rpc'] = HDR('95a_profiles_public_count_rpc') +
`DROP FUNCTION IF EXISTS public.get_public_student_count();
` + FTR;

// ---------- 96 ----------
files['96_admins_select_policy'] = HDR('96_admins_select_policy') +
`DROP POLICY IF EXISTS "admins_select_self_or_admin" ON public.admins;
` + pol('admins', 'admins_select_authenticated', 'SELECT', 'authenticated', 'true', null) + '\n' + FTR;

// ---------- 107c ----------
files['107c_metadata_role_policies'] = HDR('107c_metadata_role_policies') +
`DROP POLICY IF EXISTS "secret_room_codes_admin_manage" ON public.secret_room_codes;
DROP POLICY IF EXISTS "news_delete_admin_only" ON public.news;
DROP POLICY IF EXISTS "unit_vocabulary_admin_write" ON public.unit_vocabulary;
` +
pol('secret_room_codes', 'Admins can manage secret room codes', 'ALL', 'authenticated', Q.srcAdminManage, null) + '\n' +
pol('secret_room_codes', 'Allow all actions for admins', 'ALL', 'authenticated', 'true', 'true') + '\n' +
pol('news', 'news_delete_admin_and_super_only', 'DELETE', 'authenticated', Q.newsDelete, null) + '\n' +
pol('unit_vocabulary', 'Teachers can manage vocabulary', 'ALL', 'public', Q.teacherMeta, null) + '\n' + FTR;

// ---------- 101a ----------
const NEW_POLICIES_101A = [
  ['course_files','course_files_insert_instructor'],['course_files','course_files_update_instructor'],['course_files','course_files_delete_instructor'],
  ['course_videos','course_videos_insert_instructor'],['course_videos','course_videos_update_instructor'],['course_videos','course_videos_delete_instructor'],
  ['content_items','content_items_insert_instructor'],['content_items','content_items_update_instructor'],['content_items','content_items_delete_instructor'],
  ['units','units_write_owner_or_admin'],
  ['unit_videos','unit_videos_admin_write'],['unit_files','unit_files_admin_write'],
  ['unit_announcements','unit_announcements_write_owner_or_admin'],
];
files['101a_content_write_lockdown'] = HDR('101a_content_write_lockdown') +
NEW_POLICIES_101A.map(([t,p]) => `DROP POLICY IF EXISTS "${p}" ON public.${t};`).join('\n') + '\n' +
`DROP FUNCTION IF EXISTS public.is_course_instructor(uuid);
` +
pol('course_files','files_all','ALL','authenticated','true','true') + '\n' +
pol('course_videos','videos_all','ALL','authenticated','true','true') + '\n' +
pol('content_items','content_items_insert_auth','INSERT','public',null,'(auth.uid() IS NOT NULL)') + '\n' +
pol('content_items','content_items_update_auth','UPDATE','public','(auth.uid() IS NOT NULL)',null) + '\n' +
pol('content_items','content_items_delete_auth','DELETE','public','(auth.uid() IS NOT NULL)',null) + '\n' +
pol('summaries','summaries_all','ALL','authenticated','true',null) + '\n' +
pol('unit_videos','Teachers can manage videos','ALL','public',Q.teacherMeta,null) + '\n' +
pol('unit_files','Teachers can manage files','ALL','public',Q.teacherMeta,null) + '\n' +
pol('unit_announcements','Teachers can manage announcements','ALL','public',Q.teacherMeta,null) + '\n' + FTR;

// ---------- 105 ----------
files['105_misc_locks'] = HDR('105_misc_locks') +
`-- restore get_user_initial_data
` + def('get_user_initial_data') + '\n' + GRANT_ALL('public.get_user_initial_data(uuid)') + '\n\n' +
`-- restore check_user_access
` + def('check_user_access') + '\n' + GRANT_ALL('public.check_user_access(uuid, uuid)') + '\n\n' +
`DROP POLICY IF EXISTS "notifications_insert_self_or_admin" ON public.notifications;
` + pol('notifications','System can insert notifications','INSERT','authenticated',null,'true') + '\n' +
`ALTER VIEW public.quizzes_with_ratings RESET (security_invoker);
` + FTR;

// ---------- 107b ----------
const F107B = [
  ['unban_student','public.unban_student(uuid)'],
  ['ban_student_for_sharing','public.ban_student_for_sharing(uuid, uuid, text, uuid, text, text)'],
  ['create_notification','public.create_notification(uuid, text, text, text, text, text, text, text, text, text, uuid, text, text, text)'],
  ['send_bulk_notification','public.send_bulk_notification(uuid[], text, text, text, text, text, uuid, text, text)'],
  ['notify_all_active_students','public.notify_all_active_students(text, text, text, text, text, uuid, text, text)'],
];
files['107b_idor_admin_notifications'] = HDR('107b_idor_admin_notifications') +
F107B.map(([n,s]) => `-- restore ${n}\n` + def(n) + '\n' + GRANT_ALL(s)).join('\n\n') + '\n' + FTR;

// ---------- 107f1 ----------
const F107F1 = [
  ['admin_lift_ban','public.admin_lift_ban(uuid, uuid, boolean)'],
  ['confirm_admin_action','public.confirm_admin_action(uuid, text, text, text, uuid)'],
  ['auto_grade_quiz_attempt','public.auto_grade_quiz_attempt(uuid)'],
  ['check_and_award_badges','public.check_and_award_badges(uuid)'],
];
files['107f1_admin_write_guards'] = HDR('107f1_admin_write_guards') +
F107F1.map(([n,s]) => `-- restore ${n}\n` + def(n) + '\n' + GRANT_ALL(s)).join('\n\n') + '\n' + FTR;

// ---------- 107f2 ----------
files['107f2_confirmed_guards'] = HDR('107f2_confirmed_guards') +
`-- restore get_security_alerts
` + def('get_security_alerts') + '\n' + GRANT_ALL('public.get_security_alerts(integer, integer, text, boolean, text)') + '\n\n' +
`-- restore analyze_login_attempt
` + def('analyze_login_attempt') + '\n' + GRANT_ALL('public.analyze_login_attempt(uuid, text, inet, text, jsonb, text)') + '\n' + FTR;

for (const [n, sql] of Object.entries(files)) {
  writeFileSync(`supabase/rollback/${n}_rollback.sql`, sql);
  console.log('wrote', n, sql.length, 'bytes');
}
