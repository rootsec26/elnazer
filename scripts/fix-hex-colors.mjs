import { execSync } from 'node:child_process';
import { readFileSync, writeFileSync } from 'node:fs';

// Append a dark: variant after specific light-hex utility classes.
// (?<!:) skips classes already prefixed by a variant (sm:, dark:, hover:...).
const MAP = [
  [/text-\[#1E1B4B\]/g, 'text-[#1E1B4B] dark:text-slate-100'],
  [/text-\[#92400E\]/g, 'text-[#92400E] dark:text-amber-300'],
  [/text-\[#4B5563\]/g, 'text-[#4B5563] dark:text-muted-foreground'],
  [/text-\[#1F2937\]/g, 'text-[#1F2937] dark:text-foreground'],
  [/text-\[#0F172A\]/g, 'text-[#0F172A] dark:text-foreground'],
  [/text-\[#8E44AD\]/g, 'text-[#8E44AD] dark:text-purple-300'],
  [/text-\[#16A34A\]/g, 'text-[#16A34A] dark:text-green-400'],
  [/bg-\[#FAF8F5\]/g, 'bg-[#FAF8F5] dark:bg-background'],
  [/bg-\[#FAF9F6\]/g, 'bg-[#FAF9F6] dark:bg-card'],
  [/bg-\[#fffdf7\]/g, 'bg-[#fffdf7] dark:bg-background'],
  [/bg-\[#F4F5F7\]/g, 'bg-[#F4F5F7] dark:bg-card'],
  [/bg-\[#f8fafc\]/g, 'bg-[#f8fafc] dark:bg-muted'],
];

const out = execSync('rg -l "#[0-9A-Fa-f]{6}" src/pages src/components -g "*.tsx"', { encoding: 'utf8' }).trim();
const files = out ? out.split(/\r?\n/) : [];
let changed = 0;
for (const f of files) {
  const p = f.replace(/\\/g, '/');
  let s = readFileSync(p, 'utf8');
  const o = s;
  for (const [re, rep] of MAP) {
    s = s.replace(new RegExp(`(?<!:)${re.source}`, 'g'), rep);
  }
  if (s !== o) { writeFileSync(p, s); changed++; console.log(' ', p); }
}
console.log('changed', changed, 'files');
