#!/usr/bin/env node
// gen_rollback.mjs — generates supabase/rollback/<migration>_rollback.sql
// from the LOCAL live snapshot in _db_snapshot/ (SELECT-only dump taken earlier).
// No DB access needed. ACLs are approximated: original defs had broad EXECUTE;
// see header comments — verify against live before relying on it.
import { readFileSync, writeFileSync, mkdirSync, existsSync } from 'node:fs';

const SNAP = '_db_snapshot';
const OUT = 'supabase/rollback';
mkdirSync(OUT, { recursive: true });

// ---- load function defs ----
const outer = JSON.parse(readFileSync(`${SNAP}/function_defs_raw.txt`, 'utf8'));
const text = outer.result;
const m = text.match(/\[\{[\s\S]*\}\]/);
const rows = JSON.parse(m[0]);
const defs = new Map();
for (const r of rows) {
  const head = r.def.split('\n')[0];
  const name = head.split('|')[0];
  defs.set(name, r.def);
}

// ---- AFFECTED OBJECTS per migration (declared here = the contract) ----
const MIGRATIONS = {
  '101_captcha_nonce': {
    functions: [], dropNew: ['public.captcha_nonces'],
    note: 'DROP new table+function; nonce API calls revert with api/ deploy.',
  },
  '101a_content_write_lockdown': {
    policies: ['course_files','course_videos','content_items','units','unit_videos','unit_files','unit_announcements','summaries','course_summaries','vocabulary','glossary_terms','news'],
    note: 'Recreate original write policies from _db_snapshot/policies_raw.txt.',
  },
  '107c_metadata_role_policies': {
    dropNew: ['secret_room_codes_admin_manage','news_delete_admin_only','unit_vocabulary_admin_write'],
    recreateFromSnapshot: [
      'secret_room_codes|Admins can manage secret room codes',
      'news|news_delete_admin_and_super_only',
      'unit_vocabulary|Teachers can manage vocabulary',
    ],
  },
  '104_profiles_privileged_columns': {
    functions: ['protect_profile_privileged_columns'],
    triggers: ['trg_protect_profile_privileged'],
    note: 'Restore trigger fn def below; drop the new trigger name if it differs from the original (trg_protect_profile_privileged_columns).',
  },
  '107b_idor_admin_notifications': {
    functions: ['unban_student','ban_student_for_sharing','create_notification','send_bulk_notification','notify_all_active_students'],
  },
  '107f1_admin_write_guards': {
    functions: ['admin_lift_ban','confirm_admin_action','auto_grade_quiz_attempt','check_and_award_badges'],
  },
  '105_misc_locks': {
    functions: ['get_user_initial_data','check_user_access'],
    policies: ['notifications'],
    views: ['quizzes_with_ratings'],
  },
  '107a_lecture_codes_hardening': {
    functions: ['validate_lecture_code','validate_lecture_code_with_attempts'],
  },
  '107d_idor_device_2fa': {
    renamesBack: [
      'track_device_and_check_switch','track_logout_and_check_ban','enable_2fa','disable_2fa',
      'generate_new_2fa_code','is_2fa_verification_needed','logout_device','register_device_fingerprint',
      'revoke_device_trust','trust_device','verify_5digit_code','check_session_valid',
      'enforce_critical_action_security','enforce_single_device_login',
    ],
    functions: [],
    note: 'Rename __internal back + DROP wrapper + restore grants (see migration header).',
  },
  '107e_idor_progress_notes': {
    renamesBack: [
      'add_video_note','record_glossary_search','save_quiz_progress','toggle_note_important',
      'toggle_note_pin','update_content_progress','update_lecture_progress',
    ],
    functions: [],
  },
};

let made = 0;
for (const [mig, spec] of Object.entries(MIGRATIONS)) {
  const lines = [];
  lines.push(`-- ROLLBACK for ${mig} — GENERATED from _db_snapshot (live SELECT dump).`);
  lines.push(`-- VERIFY against live before running: defs/policies may have drifted since snapshot.`);
  lines.push(`-- Run inside a transaction; review output. Generated: ${new Date().toISOString()}`);
  lines.push('');

  for (const f of spec.dropNew || []) {
    if (String(f).includes('.')) {
      lines.push(`DROP TABLE IF EXISTS ${f};`);
    } else {
      lines.push(`DROP POLICY IF EXISTS "${f}"; -- TODO: add ON <table>`);
    }
    lines.push(`DROP FUNCTION IF EXISTS ${f};`);
  }
  for (const rec of spec.recreateFromSnapshot || []) {
    const [tbl, pol] = rec.split('|');
    lines.push(`-- recreate original policy "${pol}" on ${tbl} — copy USING/CHECK verbatim from _db_snapshot/policies_raw.txt`);
  }
  for (const f of spec.functions || []) {
    const d = defs.get(f);
    if (d) {
      lines.push('');
      lines.push(`-- restore ${f}`);
      lines.push(d);
      lines.push(`-- ACL restore (approximation — original had PUBLIC+authenticated EXECUTE):`);
      lines.push(`GRANT EXECUTE ON FUNCTION public.${f} TO anon, authenticated, service_role;`);
    } else {
      lines.push(`-- !! def for ${f} NOT FOUND in snapshot — restore manually`);
    }
  }
  for (const r of spec.renamesBack || []) {
    lines.push(`ALTER FUNCTION public.${r}__internal RENAME TO ${r}; -- restore original name`);
    lines.push(`-- then DROP the wrapper public.${r}(...) created by the migration, and re-GRANT per original ACL`);
  }
  for (const v of spec.views || []) {
    lines.push(`-- view ${v}: reloptions restore TODO (check pg_class.reloptions)`);
  }
  if (spec.note) lines.push('', `-- NOTE: ${spec.note}`);
  lines.push('', '-- ROLLBACK END');
  writeFileSync(`${OUT}/${mig}_rollback.sql`, lines.join('\n'));
  made++;
}
console.log(`generated ${made} rollback files in ${OUT}/`);
