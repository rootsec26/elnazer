import { execSync } from 'node:child_process';
import { readFileSync, writeFileSync } from 'node:fs';

// Warm-ify pre-existing cold dark: surface classes in STUDENT files only.
// dark:bg-slate-900 -> dark:bg-card, -800 -> dark:bg-muted, -700 -> dark:bg-white/10
// dark:border-*-800 -> dark:border-border, -700/-600 -> dark:border-white/15
const FAM = '(?:slate|gray|zinc|neutral|stone)';
const out = execSync('rg -l "dark:(bg|border)-(slate|gray|zinc|neutral|stone)-" src/pages src/components -g "*.tsx"', { encoding: 'utf8' }).trim();
const files = (out ? out.split(/\r?\n/) : []).filter((f) => {
  const p = f.replace(/\\/g, '/');
  if (/admin|SuperAdmin|StaffHub|CriticalUnban|GodMode|Impersonation|RoleToggle|SecurityShield|QuizPerformance|TeacherHero|ManageUnit|AddQuiz|AddVideo|AddUnit|AddFile|AddCourse|CreateQuiz|QuizQuestionBuilder|SecretRoomCode|SecretRoomPassword|SecretRoomAdmin|AccessCodeGenerator|ContentAccessManager|AnalyticsHub|Financial|Backlog|UserManagement|Sidebar|Appeals|StudentsManagement|StudentBans|QuizzesTab|CoursesTab|Enrollments|ManageFiles|ManageVideos|NewsTab|PageManagement|PaymentRequests|SecurityAlerts|SummariesTab|UnitsManagement|VocabularyTab|AdminBanner|AdminManagement|WeakPoints|Glossary|ui\/3d|teacher\//i.test(p)) return false;
  return true;
});

const RE = new RegExp(`dark:((?:[a-zA-Z-]+:)*)?(bg|border)-${FAM}-(950|900|800|700|600)(\\/[0-9.]+)?`, 'g');

function rep(_m, mid, kind, shade, alpha) {
  alpha = alpha || '';
  const prefix = `dark:${mid || ''}`;
  if (kind === 'bg') {
    if (shade === '950' || shade === '900') return `${prefix}bg-card${alpha}`;
    if (shade === '800') return `${prefix}bg-muted${alpha}`;
    return `${prefix}bg-white/10`; // 700/600 -> subtle overlay
  }
  // border
  if (shade === '800') return `${prefix}border-border${alpha}`;
  return `${prefix}border-white/15`;
}

let changed = 0;
for (const f of files) {
  const p = f.replace(/\\/g, '/');
  let s = readFileSync(p, 'utf8');
  const o = s;
  s = s.replace(RE, (...args) => rep(args[0], args[1], args[2], args[3], args[4]));
  if (s !== o) { writeFileSync(p, s); changed++; console.log(' ', p); }
}
console.log('changed', changed, 'files');
