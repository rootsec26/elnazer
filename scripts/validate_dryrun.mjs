#!/usr/bin/env node
// validate_dryrun.mjs — static checks for supabase/audit/dryrun_*.sql
// Usage: node scripts/validate_dryrun.mjs
import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';

const dir = 'supabase/audit';
const files = readdirSync(dir).filter(f => /^dryrun_.*\.sql$/.test(f)).sort();
const BANNED = [
  [/\bcommit\b/i, 'COMMIT'], [/\brollback\b(?!%)?/i, 'ROLLBACK cmd'],
  [/\bsavepoint\b/i, 'SAVEPOINT'], [/\bbegin\s*;/i, 'BEGIN;'],
  [/concurrently/i, 'CONCURRENTLY'], [/alter\s+system/i, 'ALTER SYSTEM'],
  [/dblink|http_|pg_net|net\.http/i, 'network fn'],
  [/\b(insert\s+into|update|delete\s+from|truncate)\s+auth\.users\b|auth\.users\s+(insert|update|delete)/i, 'auth.users write'],
];
// Files allowed to contain auth.users writes INSIDE the DO probe block
// (rolled back by the final exception). Documented per user approval.
const AUTH_USERS_WRITE_ALLOWED = new Set([
  'dryrun_101a_content_write_lockdown.sql', // forged-metadata probe (sec.2 requirement)
]);
let allOk = true;
for (const f of files) {
  const src = readFileSync(join(dir, f), 'utf8');
  const issues = [];
  // strip line comments for structural checks
  const code = src.split('\n').filter(l => !l.trim().startsWith('--')).join('\n');
  const doBlocks = code.match(/DO\s+\$dryrun\$[\s\S]*?\$dryrun\$\s*;/g) || [];
  const outside = code.replace(/DO\s+\$dryrun\$[\s\S]*?\$dryrun\$\s*;/g, '').trim();
  if (doBlocks.length !== 1) issues.push(`DO blocks=${doBlocks.length} (want 1)`);
  if (outside) issues.push('content outside DO block: ' + outside.slice(0, 60));
  if (!/RAISE\s+EXCEPTION\s+'DRY_RUN_ROLLBACK%'/.test(code)) issues.push('missing DRY_RUN_ROLLBACK raise');
  const raiseIdx = code.search(/RAISE\s+EXCEPTION\s+'DRY_RUN_ROLLBACK%'/);
  const endIdx = code.lastIndexOf('END $dryrun$');
  if (raiseIdx === -1 || endIdx === -1 || raiseIdx > endIdx) issues.push('RAISE not before final END');
  for (const [re, label] of BANNED) {
    if (re.test(code) && !(label === 'auth.users write' && AUTH_USERS_WRITE_ALLOWED.has(f))) issues.push('banned: ' + label);
  }
  // SET LOCAL ROLE must be followed by RESET ROLE before next DDL-ish stmt
  const roleSets = [...code.matchAll(/SET\s+LOCAL\s+ROLE/gi)];
  const resets = [...code.matchAll(/RESET\s+ROLE/gi)];
  if (roleSets.length && resets.length < roleSets.length) issues.push(`SET LOCAL ROLE=${roleSets.length} but RESET ROLE=${resets.length}`);
  const ok = issues.length === 0;
  if (!ok) allOk = false;
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${f}${ok ? '' : '  -> ' + issues.join('; ')}`);
}
process.exit(allOk ? 0 : 1);
