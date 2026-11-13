import { execSync } from 'node:child_process';
import { readFileSync, writeFileSync } from 'node:fs';

const out = execSync('rg -l "bg-card/" src -g "*.tsx"', { encoding: 'utf8' }).trim();
const files = out ? out.split(/\r?\n/) : [];
let n = 0;
for (const f of files) {
  const p = f.replace(/\\/g, '/');
  let s = readFileSync(p, 'utf8');
  const o = s;
  s = s.replace(/bg-card\/(5|10|15|20|25|30)\b/g, 'bg-white/$1');
  if (s !== o) { writeFileSync(p, s); n++; }
}
console.log('reverted in', n, 'files');
