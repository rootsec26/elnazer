// One-off codemod: append dark: variants / swap light-identical tokens.
// NEVER changes light-mode output — only adds dark: classes or swaps
// tokens whose light value is identical (bg-white==card, slate-100==muted,
// slate-200==border, slate-500==muted-foreground).
import { readFileSync, writeFileSync } from 'node:fs';
import { execSync } from 'node:child_process';
import path from 'node:path';

const ROOT = process.cwd();

const allFiles = execSync('rg --files -g "*.tsx" -g "*.jsx" src', { cwd: ROOT, encoding: 'utf8' })
  .trim().split('\n').map((f) => f.split(path.sep).join('/'));

const STUDENT_DIR_RE = /^src\/components\/(unit|home|quiz|video|ui|access)\//;
const ADMIN_PAGE_RE = /^src\/pages\/(teacher\/|AdminAnalyticsPage|AdminDashboard|AdminCoursePage|InstructorDashboard)/;
const ADMIN_FILE_RE = /(Admin|SuperAdmin|Management|Sidebar|UserManagement|Financial|Backlog|GodMode|Impersonation|RoleToggle|Shield|SecurityNotif|SecurityShield|CriticalUnban|Builder|Generator|Setter|ContentAccessManager|AccessCodeGenerator|SecretRoomAdminPanel|SecretRoomCodeGenerator|SecretRoomPasswordSetter|StaffHub|StudentOverrideHub|AnalyticsHub|InactiveBacklogRadar|WeakPointsDashboard|QuizPerformanceReport|TeacherHeroWidget)/;
const ADMIN_TAB_RE = /(Tab|Panel|Hub|Dashboard|Report)\.tsx$/;

const files = allFiles.filter((f) => {
  if (f.includes('/ui/3d/')) return false;
  if (STUDENT_DIR_RE.test(f)) return true;
  if (f.startsWith('src/pages/')) {
    if (ADMIN_PAGE_RE.test(f)) return false;
    const base = path.basename(f);
    if (ADMIN_FILE_RE.test(base)) return false;
    return true;
  }
  if (/^src\/components\/[^/]+\.tsx$/.test(f)) {
    const base = path.basename(f);
    if (ADMIN_FILE_RE.test(base)) return false;
    if (ADMIN_TAB_RE.test(base)) return false; // root *Tab/*Panel/*Hub/*Dashboard are admin
    return true;
  }
  return false;
});

// ---- rules ----------------------------------------------------------------
const DIRECT = [
  [/\bbg-white\b/g, 'bg-card'],
  [/\bbg-slate-100\b/g, 'bg-muted'],
  [/\bborder-slate-200\b/g, 'border-border'],
  [/\btext-slate-500\b/g, 'text-muted-foreground'],
  [/\bdivide-slate-200\b/g, 'divide-border'],
];

const CHROMATIC = ['amber','yellow','orange','red','rose','pink','fuchsia','purple','violet','indigo','blue','sky','cyan','teal','emerald','green','lime'];

function darkFor(utility) {
  let m;
  // placeholder:text-slate-400
  if ((m = utility.match(/^placeholder:text-(slate|gray|zinc|neutral|stone)-(\d{2,3})$/))) {
    return 'dark:placeholder:text-muted-foreground';
  }
  // neutral families
  if ((m = utility.match(/^(bg|text|border|ring|divide)-(slate|gray|zinc|neutral|stone)-(\d{2,3})(\/[\d.[\]]+)?$/))) {
    const [, kind, fam, shade, alpha] = m;
    const a = alpha || '';
    const n = parseInt(shade, 10);
    if (kind === 'bg') {
      if (n <= 100) return `dark:bg-muted${a}`;
      if (n === 200) return `dark:bg-white${a || '/10'}`;
      if (n === 300) return `dark:bg-white${a || '/15'}`;
      return null; // dark fills (400+) stay dark
    }
    if (kind === 'text') {
      if (n <= 300) return `dark:text-slate-200${a}`;
      if (n <= 700) return `dark:text-muted-foreground${a}`;
      return `dark:text-foreground${a}`;
    }
    if (kind === 'border' || kind === 'ring' || kind === 'divide') {
      if (n <= 200) return `dark:${kind}-border${a}`;
      if (n <= 400) return `dark:${kind}-white${a || '/15'}`;
      return null;
    }
    return null;
  }
  // chromatic families
  for (const c of CHROMATIC) {
    let mm;
    if ((mm = utility.match(new RegExp(`^bg-${c}-(\\d{2,3})(\\/[\\d.[\\]]+)?$`)))) {
      const n = parseInt(mm[1], 10); const a = mm[2] || '';
      if (n === 50) return `dark:bg-${c}-500${a || '/10'}`;
      if (n === 100) return `dark:bg-${c}-500${a || '/15'}`;
      if (n === 200) return `dark:bg-${c}-500${a || '/20'}`;
      return null;
    }
    if ((mm = utility.match(new RegExp(`^text-${c}-(\\d{2,3})(\\/[\\d.[\\]]+)?$`)))) {
      const n = parseInt(mm[1], 10); const a = mm[2] || '';
      if (n <= 400) return `dark:text-${c}-300${a}`;
      if (n <= 700) return `dark:text-${c}-400${a}`;
      return `dark:text-${c}-300${a}`;
    }
    if ((mm = utility.match(new RegExp(`^border-${c}-(\\d{2,3})(\\/[\\d.[\\]]+)?$`)))) {
      const n = parseInt(mm[1], 10); const a = mm[2] || '';
      if (n === 200) return `dark:border-${c}-500${a || '/30'}`;
      if (n === 300) return `dark:border-${c}-500${a || '/40'}`;
      return null;
    }
  }
  return null;
}

const UTILITY_RE = /((?:[a-zA-Z0-9_-]+:)*)((?:bg|text|border|ring|divide|placeholder:text|caret|accent|outline|decoration)-(?:slate|gray|zinc|neutral|stone|amber|yellow|orange|red|rose|pink|fuchsia|purple|violet|indigo|blue|sky|cyan|teal|emerald|green|lime)-(?:\d{2,3}|white)(?:\/[\d.[\]]+)?)/g;

function insertDark(prefixes) {
  if (!prefixes) return 'dark:';
  const parts = prefixes.split(':').filter(Boolean);
  let i = 0;
  while (i < parts.length && /^(sm|md|lg|xl|2xl|max-[a-z0-9[\]().-]+|min-[a-z0-9[\]().-]+)$/.test(parts[i])) i++;
  parts.splice(i, 0, 'dark');
  return parts.join(':') + ':';
}

let changedFiles = 0;
const report = [];

for (const f of files) {
  const abs = path.join(ROOT, f);
  let src = readFileSync(abs, 'utf8');
  const orig = src;

  for (const [re, rep] of DIRECT) src = src.replace(re, rep);

  src = src.replace(UTILITY_RE, (whole, prefixes, utility) => {
    if (prefixes.includes('dark:')) return whole;
    const darkU = darkFor(utility);
    if (!darkU) return whole;
    const utilDark = darkU.replace(/^dark:/, '');
    return `${whole} ${insertDark(prefixes)}${utilDark}`;
  });

  if (src !== orig) {
    writeFileSync(abs, src);
    changedFiles++;
    report.push(f);
  }
}

console.log(`Changed ${changedFiles} files:`);
report.forEach((f) => console.log('  ' + f));
