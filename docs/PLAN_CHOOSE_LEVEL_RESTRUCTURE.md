# EXECUTION PLAN — إعادة هيكلة قسم "Choose Your Level"

> **الحالة:** خطة فقط — **لم يُنفَّذ أي كود**. لا تعديلات على أي ملف.
> **النطاق:** `src/pages/HomePage.tsx` + الأنظمة الأربعة + التكامل مع Dashboard / Auth / المحتوى.
> **التاريخ:** 2026-10-05

---

## الجزء الأول — تحليل الهيكلية الحالية (As-Is)

### 1.1 بنية قسم "Choose Your Level" داخل `HomePage.tsx`

| الموقع | السطر | ما يفعله |
|---|---|---|
| `levelCards` array | `src/pages/HomePage.tsx:254-300` | **3 بطاقات فقط**، المعرّفات `"1" / "2" / "3"` = أولى/ثانية/ثالثة ثانوي (الثانوية العامة فقط) |
| `handleLevelClick()` | `HomePage.tsx:302-304` | `onNavigate("level", levelId)` |
| `getUserLevelId()` | `HomePage.tsx:306-312` | يقرأ `user.user_metadata.academic_level` → `normalizeAcademicLevel()` → يرجّع `"1"/"2"/"3"` أو `null` |
| قسم العرض | `HomePage.tsx:653-759` | العنوان + `TitleSparkle` (660-683) + شبكة `md:grid-cols-3` (685) + بطاقة زجاجية (686-757) |
| زر البطاقة | `HomePage.tsx:744-754` | "Access Materials" — النقر على البطاقة كلها هو المُشغِّل |

مكونات البطاقة الحالية: `FaintArt` (99-161)، شارة `badge`، أيقونة 3D عائمة، عنوان، وصف، زر سهم.
الأنماط: `border-white/70 bg-white/70 backdrop-blur-xl` + shine sweep + `whileHover={{ y: -10 }}`.

### 1.2 مسار التنقل من البطاقة إلى المحتوى

```
HomePage.handleLevelClick("1")
  └─ onNavigate("level", "1")            HomePage.tsx:303
      └─ App.tsx:301-303  navigate("/level/1")
          └─ <Route path="/level/:levelId">  App.tsx:321
              └─ LevelPage.tsx
                  ├─ LEVEL_CONFIG[levelId].name  → "1st Secondary"   LevelPage.tsx:68-72
                  ├─ getUnitsByGrade(levelName)  → units.secondary_level = levelName
                  │     └─ src/lib/supabase/queries/units.ts:10-45
                  └─ <UnitPage>  →  <UnitContentPage>
                        ├─ course_videos.secondary_level + unit_name  (videos.ts:162-189)
                        ├─ course_summaries.secondary_level + unit_name (UnitContentPage.tsx:326)
                        └─ quizzes: فلترة client-side secondary_level/unit_name (UnitContentPage.tsx:370)
```

مسارات شقيقة تستخدم نفس مفتاح المستوى:
- `SubjectsPage` → `?level=` query param (`App.tsx:328-337`)
- `SubjectSummariesPage` → prop `level` عبر wrapper (`App.tsx:638-654`)، يفلتر `summaries.year` و `quizzes.secondary_level || year`
- `CoursesPage:125-129` → `academic_level` من `user_metadata`
- `AdminDashboard:536,554` → فلتر `year` من `ACADEMIC_LEVELS`

### 1.3 ربط الصفوف بنظام تسجيل الطلاب (Auth / Registration)

| الطبقة | الموقع | القيمة |
|---|---|---|
| مصدر الحقيقة (سيرفر) | `profiles.academic_level` | يُقرأ عبر RPC `SECURITY DEFINER get_user_initial_data` |
| Context state | `AuthContext.academicLevelVerified` (`AuthContext.tsx:46-47, 211-218`) | **fail-closed**: خطأ RPC ⇒ `null` |
| بوابة Onboarding | `App.tsx:179-200` | `academicLevelVerified` فارغ ⇒ فرض فتح `OnboardingModal` |
| كتابة القيمة | `OnboardingModal.tsx:70-107` | كتابة مزدوجة: `auth.updateUser({data:{academic_level}})` + `profiles.upsert` |
| خيارات التسجيل | `OnboardingModal.GRADE_OPTIONS:13-44` | **3 خيارات فقط** (أولى/ثانية/ثالثة ثانوي) |
| العميل | `HomePage.getUserLevelId()` (306-312) | يقرأ `user_metadata` **لا** `academicLevelVerified` |

### 1.4 جداول البيانات المرتبطة بالمستوى

| الجدول/العمود | الموقع | ملاحظة |
|---|---|---|
| `profiles.academic_level` | `supabase/schema.sql:17` | TEXT حر — **لا يوجد CHECK** |
| `units.secondary_level` | `schema.sql:249-257` | `NOT NULL` + UNIQUE(secondary_level, unit_name) |
| `course_videos.secondary_level` | `migrations_manual/04_add_secondary_level_columns.sql` | مصدر الفيديوهات الفعلي |
| `unit_videos.secondary_level` | `database.ts:907` | يُستخدم للعدّ فقط في HomePage:206 |
| `quizzes.secondary_level / year / grade_id` | `database.ts:237-241` | `grade_id` → جدول `grades` |
| `summaries.year` | `schema.sql:50` | **مُعاد توظيفه** كمستوى |
| `courses.academic_level` | `migrations_manual/30` | غير مُدرج في `types/database.ts` (نوع قديم) |
| `grades` (lookup) | `migrations_manual/33_grades_and_quiz_fks.sql:9-20` | مبذور بـ 3 صفوف فقط |
| `subjects` | `schema.sql:33-41` | **لا يوجد عمود مستوى إطلاقاً** —仅有 `show_on_home` |

### 1.5 خريطة الفجوات (Gaps) — حرج

1. **لا يوجد بُعد "نظام تعليمي" في أي مكان.** بحث شامل (`azhar|أزهري|baccalaureate|بكالوريا|preparatory|إعدادي`) ⇒ **صفر نتائج** في الكود و SQL و i18n.
2. **`normalizeAcademicLevel()`** (`constants/academic.ts:15-40`) يقبل `1/1st/first` فقط — لا يقبل العربية ولا `"First Secondary"`.
3. **عدم تطابق مفاتيح metadata**: `api/signup.ts:116` يكتب `academic_year` بينما الجميع يقرأ `academic_level`.
4. **`LevelPage.LEVEL_CONFIG` (68-72)**: الـ `gradeId` **نفس الـ UUID للثلاثة** — خطأ نسخ/لصق.
5. **تكرار الثوابت في 7+ ملفات**: `constants/academic.ts`, `constants/units.ts`, `LevelPage.tsx:20-96`, `UnitContentPage.tsx:97-101`, `OnboardingModal.tsx:13-44`, `SecretRoomEntry.tsx:15-27`, `AddUnitForm.tsx:5-9`, `UnitsManagementTab.tsx:19-23`.
6. **`useSubjects.ts:28-31`** يُثبّت `.eq("name","English")` — 7 مواد مبذورة لا تُعرض أبداً.
7. **`SubjectSummariesPage` تبويب الفيديوهات وهمي** (386-425) — حالة فارغة ثابتة.
8. **أنواع TS قديمة** في `src/types/database.ts` (ينقص `courses.academic_level`, `course_videos`, `grades`...).
9. **`AuthContext.signUp` و `StudentRegistrationForm` بلا مستدعي UI** (كود ميت) — المسار الحي هو Google OAuth + Onboarding.
10. **سطران مختلفان للمستوى**: `summaries.year` مقابل `secondary_level`، يُجسَّران بـ `q.secondary_level === X || (!q.secondary_level && q.year === X)`.

---

## الجزء الثاني — التصميم المستهدف (To-Be)

### 2.1 نموذج النطاق (Scope Model)

```
Scope = { systemId, gradeId }
  systemId ∈ { general | azhari | baccalaureate | preparatory }
  gradeId  ∈ { "1" | "2" | "3" }   (البكالوريا: "2" فقط حسب المتطلبات)

routeId        = `${systemId}-${gradeId}`     // مثال: "azhari-2"
contentLevel   = canonical grade name         // مثال: "2nd Secondary"  (للعام)
                = `${system} ${grade} ...`     // قيم جديدة للأنظمة الأخرى
```

**مبدأ عدم الكسر (Non-breaking):** القيمة القديمة `"1st/2nd/3rd Secondary"` تبقى كما هي تماماً للنظام العام، ويُضاف عمود جديد `system` **قابل للإضافة بقيمة افتراضية** `DEFAULT 'general'` ⇒ كل الاستعلامات القديمة تُرجع نفس النتائج.

### 2.2 مصفوفة الأنظمة الأربعة

| systemId | الاسم (EN) | الاسم (AR) | الصفوف gradeId | contentLevel (مثال) |
|---|---|---|---|---|
| `general` | General Secondary | الثانوية العامة | 1, 2, 3 | `1st/2nd/3rd Secondary` **(بدون تغيير)** |
| `azhari` | Azhari Secondary | الثانوية الأزهرية | 1, 2, 3 | `Azhari 1st/2nd/3rd Secondary` |
| `baccalaureate` | Baccalaureate | البكالوريا - 2 ثانوي | 2 | `Baccalaureate 2nd Secondary` |
| `preparatory` | Preparatory School | المرحلة الإعدادية | 1, 2, 3 | `1st/2nd/3rd Preparatory` |

---

## الجزء الثالث — الخطة المرحلية

### المرحلة 0 — جرد وقراءة فقط (0.5 يوم) ✅ READ-ONLY

- [ ] جرد المحتوى الفعلي: `SELECT secondary_level, COUNT(*) FROM units/course_videos/course_summaries/quizzes GROUP BY 1`
- [ ] جرد `SELECT year, COUNT(*) FROM summaries GROUP BY 1`
- [ ] تأكيد عدد صفوف `grades` و `profiles.academic_level` غير الفارغة
- [ ] توثيق كل مُستهلك لـ `ACADEMIC_LEVELS` (9 ملفات، موجودة أعلاه)
- [ ] قرار: هل البكالوريا 2 ثانوي فقط؟ هل "الثانوية الأزهرية" لها منهج إنجليزي منفصل؟

**الخرج:** جدول عدّادات يُستخدم لاحقاً للتحقق من عدم فقدان محتوى.

---

### المرحلة 1 — مصدر واحد للحقيقة (Domain Model) — 1 يوم

**ملف جديد: `src/constants/systems.ts`**

```ts
export const ACADEMIC_SYSTEMS = [
  { id: "general",       grades: ["1", "2", "3"],  defaultGrade: "1" },
  { id: "azhari",        grades: ["1", "2", "3"],  defaultGrade: "1" },
  { id: "baccalaureate", grades: ["2"],            defaultGrade: "2" },
  { id: "preparatory",   grades: ["1", "2", "3"],  defaultGrade: "1" },
] as const;

export type SystemId = (typeof ACADEMIC_SYSTEMS)[number]["id"];
export type GradeId  = "1" | "2" | "3";

export const buildRouteId   = (s: SystemId, g: GradeId) => `${s}-${g}`;
export const parseRouteId   = (raw: string): { systemId: SystemId; gradeId: GradeId } | null;
export const isLegacyRouteId= (raw: string) => /^(1|2|3)$/.test(raw);   // توافق رجعي
export const getContentLevel= (s: SystemId, g: GradeId): string;        // قيمة عمود secondary_level
export const getSystemLabels= (s: SystemId, lang: "en"|"ar") => { title, desc, badge };
export const getGradeLabels = (g: GradeId, s: SystemId, lang) => { title, desc, badge };
```

**تعديلات:**
- `src/constants/academic.ts`: إبقاء `ACADEMIC_LEVELS` كما هي، وإضافة `ACADEMIC_LEVELS_BY_SYSTEM: Record<SystemId, AcademicLevel[]>`.
- **لا** نحذف أي تصدير قديم — 9 ملفات تعتمد عليه.

**معايير القبول:**
- `parseRouteId("1")` → legacy → يُعامَل كـ `general-1`
- `parseRouteId("azhari-2")` → `{ azhari, 2 }`
- `getContentLevel("general","3") === "3rd Secondary"` (تطابق 100% مع البيانات القديمة)
- `getContentLevel("preparatory","1") === "1st Preparatory"` (جديد)

---

### المرحلة 2 — ترحيل قاعدة البيانات متوافق مع الرجوع — 1.5 يوم

**ملف SQL جديد: `supabase/migrations_manual/47_academic_systems.sql`**

```sql
-- 1) عمود جديد قابل للإضافة، لا يكسر أي استعلام قديم
ALTER TABLE public.units            ADD COLUMN IF NOT EXISTS system TEXT NOT NULL DEFAULT 'general';
ALTER TABLE public.course_videos    ADD COLUMN IF NOT EXISTS system TEXT NOT NULL DEFAULT 'general';
ALTER TABLE public.course_summaries ADD COLUMN IF NOT EXISTS system TEXT NOT NULL DEFAULT 'general';
ALTER TABLE public.course_files     ADD COLUMN IF NOT EXISTS system TEXT NOT NULL DEFAULT 'general';
ALTER TABLE public.unit_videos      ADD COLUMN IF NOT EXISTS system TEXT NOT NULL DEFAULT 'general';
ALTER TABLE public.unit_files       ADD COLUMN IF NOT EXISTS system TEXT NOT NULL DEFAULT 'general';
ALTER TABLE public.quizzes          ADD COLUMN IF NOT EXISTS system TEXT NOT NULL DEFAULT 'general';
ALTER TABLE public.summaries        ADD COLUMN IF NOT EXISTS system TEXT NOT NULL DEFAULT 'general';
ALTER TABLE public.courses          ADD COLUMN IF NOT EXISTS system TEXT NOT NULL DEFAULT 'general';
ALTER TABLE public.profiles         ADD COLUMN IF NOT EXISTS academic_system TEXT NOT NULL DEFAULT 'general';

-- 2) قيود سلامة
DO $$ BEGIN
  ALTER TABLE public.profiles ADD CONSTRAINT chk_academic_system
    CHECK (academic_system IN ('general','azhari','baccalaureate','preparatory'));
EXCEPTION WHEN duplicate_object THEN NULL; END $$;
-- (نفس القيد على جداول المحتوى)

-- 3) توسعة جدول grades
ALTER TABLE public.grades ADD COLUMN IF NOT EXISTS system TEXT NOT NULL DEFAULT 'general';
INSERT INTO public.grades (name, system) VALUES
  ('Azhari 1st Secondary','azhari'), ('Azhari 2nd Secondary','azhari'), ('Azhari 3rd Secondary','azhari'),
  ('Baccalaureate 2nd Secondary','baccalaureate'),
  ('1st Preparatory','preparatory'), ('2nd Preparatory','preparatory'), ('3rd Preparatory','preparatory')
ON CONFLICT (name) DO NOTHING;

-- 4) فهارس
CREATE INDEX IF NOT EXISTS idx_units_system_level ON public.units(system, secondary_level);
CREATE INDEX IF NOT EXISTS idx_course_videos_system_level ON public.course_videos(system, secondary_level);
CREATE INDEX IF NOT EXISTS idx_quizzes_system_level ON public.quizzes(system, secondary_level);
CREATE INDEX IF NOT EXISTS idx_summaries_system_year ON public.summaries(system, year);

-- 5) تحديث RPC ليُرجع academic_system
--    (نُسخة جديدة من get_user_initial_data تضيف academic_system إلى profile_data)
```

**أخطاء موجودة تُصلَح في نفس المرحلة:**
- `LevelPage.tsx:69-71` → استبدال `gradeId` المكرر بـ UUID فعلي لكل صف في `grades`.
- `types/database.ts` → إضافة الأعمدة الجديدة + `courses.academic_level` + `course_videos` + `grades`.

**معايير القبول:**
- بعد الترحيل: `SELECT COUNT(*) FROM units` **لم يتغير**.
- استعلام قديم بدون `system` يُرجع **نفس صفوف** ما قبل الترحيل.
- `npx tsc --noEmit` نظيف.

---

### المرحلة 3 — واجهة المستوىين في HomePage — 2.5 يوم

**استخراج مكوّن: `src/components/home/ChooseLevelSection.tsx`**

يُنقل إليه `HomePage.tsx:653-759` + `FaintArt` + `levelCards` + `handleLevelClick`.

**الحالة المحلية:**

```ts
type Step = "system" | "grade";
const [step, setStep] = useState<Step>("system");
const [selectedSystem, setSelectedSystem] = useState<SystemId | null>(null);
```

**المستوى الأول — `step === "system"`:**

| البطاقة | systemId | الأيقونة المقترحة | اللون |
|---|---|---|---|
| الثانوية العامة | `general` | `School3DGlass` | `sky/blue` |
| الثانوية الأزهرية | `azhari` | `Book3DGlass` | `emerald/green` |
| البكالوريا - 2 ثانوي | `baccalaureate` | `GraduationCap3DGlass` | `amber/orange` |
| المرحلة الإعدادية | `preparatory` | `Paper3DGlass` | `violet/purple` |

- شبكة: `grid-cols-1 sm:grid-cols-2 lg:grid-cols-4`
- إعادة استخدام نفس نمط البطاقة الزجاجية الحالي 100% (FaintArt، shine sweep، badge، زر)
- عند النقر: `setSelectedSystem(id); setStep("grade")` — **بدون تنقل**

**المستوى الثاني — `step === "grade"`:**

- **زر رجوع** أعلى اليسار: `ArrowLeft` + `t("home.backToSystems")` → `setStep("system")`
- عنوان فرعي: اسم النظام المختار + `t("home.chooseGradeDesc")`
- شبكة درجات: `grid-cols-1 sm:grid-cols-2 lg:grid-cols-3` (تتكيّف مع `ACADEMIC_SYSTEMS.find(s=>s.id===selectedSystem).grades` ⇒ البكالوريا تعرض **بطاقة واحدة فقط**)
- عند النقر: `onNavigate("level", buildRouteId(selectedSystem, gradeId))`

**الانتقال بين المستويين:**

```tsx
<AnimatePresence mode="wait">
  {step === "system"
    ? <motion.div key="system" initial={{opacity:0,x:-24}} animate={{opacity:1,x:0}} exit={{opacity:0,x:-24}} ...>
    : <motion.div key="grade"  initial={{opacity:0,x:24}}  animate={{opacity:1,x:0}} exit={{opacity:0,x:24}}  ...>
</AnimatePresence>
```

**التمييز الذكي (تلوين اختيار الطالب):**
- مقارنة `scopeFromVerifiedProfile()` (من `academicLevelVerified` + `academicSystemVerified`) مع بطاقة النظام/الصف → إضافة شارة "مستواك" `ring-2 ring-amber-400`.

**معايير القبول:**
- 4 بطاقات تظهر على `lg`، 2 على `sm`، 1 على `mobile`
- زر الرجوع يعمل ويحافظ على `scrollY`
- زر "رجوع" في المتصفح يستعيد المستوى الأول
- لا يوجد أي `console.error`

---

### المرحلة 4 — التوجيه وتوافق `LevelPage` — 1 يوم

**التعديلات:**

1. `src/App.tsx:321` — **لا يتغير** (يبقى `/level/:levelId`)
2. `src/pages/LevelPage.tsx`:
   ```ts
   const scope = parseRouteId(levelId!) ?? { systemId: "general", gradeId: "1" };  // legacy fallback
   // زر رجوع للمستوى الثاني داخل الصفحة نفسها
   ```
3. `fetchUnits()` → `getUnitsByGrade(getContentLevel(scope.systemId, scope.gradeId))` **+** `.eq("system", scope.systemId)`
4. الهيدر: شارة النظام + شارة الصف + زر `navigate("/")` أو `navigate(-1)`
5. `LevelPage.tsx:173-188` (حالة "مستوى غير صالح") → تعديل الرسالة لتشمل النظام غير المدعوم

**التوافق الرجعي (إلزامي):**
- `/level/1`, `/level/2`, `/level/3` القديمة تعمل **نفس ما كانت تعمل** (تُعامَل كـ `general-*`)
- يمكن استخدام `<Navigate>` للاستعادة الدائمة من الـ path القديم إلى الجديد (اختياري)

**المسارات الشقيقة:**
- `UnitPage` / `UnitContentPage` → استخدام `parseRouteId(levelId)` بدل `LEVEL_ID_MAP` الثابت (`UnitContentPage.tsx:97-101`)
- `SubjectsPage` → قراءة `?system=` إضافة إلى `?level=`

**معايير القبول:**
- فتح `/level/1` مباشرة ⇒ نفس المحتوى قبل التعديل
- فتح `/level/azhari-2` ⇒ وحدات النظام الأزهري فقط
- زر العودة داخل LevelPage يعمل

---

### المرحلة 5 — آلية التكامل مع المحتوى (Backend & Dashboard) — 2 يوم

**ملف جديد: `src/lib/contentScope.ts`** — نقطة الت filtration المركزية الوحيدة:

```ts
export interface ContentScope { systemId: SystemId; gradeId: GradeId }

export function scopeToUnitFilters(scope: ContentScope) {
  return { system: scope.systemId, secondary_level: getContentLevel(scope.systemId, scope.gradeId) };
}
export function scopeToSummaryFilters(scope: ContentScope) { /* system + year */ }
export function scopeToQuizFilters(scope: ContentScope)     { /* system + secondary_level (+ grade_id) */ }
export function applyScope<T>(query: PostgrestFilterBuilder, scope?: ContentScope): same;
```

**قاعدة ذهبية:** كل دالة تأخذ `scope?: ContentScope` — **إذا كان `undefined` لا يُطبَّق أي فلتر جديد** ⇒ كل المسارات القديمة تعمل كما هي.

| المكوّن | التعديل | الملف |
|---|---|---|
| `useSummaries` | معامل خياري `scope` → `.eq("system",...)` + `.eq("year",...)` | `hooks/useSummaries.ts:41-46` |
| `useQuizzes` | إضافة `system` للاستعلام | `hooks/useQuizzes.ts:66-83` |
| `useSubjects` | **إصلاح**: إزالة `.eq("name","English")` + دعم فلترة حسب النظام | `hooks/useSubjects.ts:28-31` |
| `UnitContentPage` | تمرير scope من `levelId` | `pages/UnitContentPage.tsx:326,333,370` |
| `SubjectSummariesPage` | قراءة `?system=` | `pages/SubjectSummariesPage.tsx:41-54,111-119` |
| `getVideosByLevelAndUnit` | إضافة `system` معامل خياري | `lib/supabase/queries/videos.ts:162-189` |

**لوحة التحكم (Admin) — إضافة فلتر النظام:**

| الملف | الموقع الحالي | الإضافة |
|---|---|---|
| `AdminDashboard.tsx` | `globalFilters.year` (120-123, 529-540) | `globalFilters.system` + `<select>` |
| `AddSummaryPage.tsx` | `ACADEMIC_LEVELS` (240, 270) | اختيار النظام ثم الصفوف المقابلة |
| `AddVideoForm.tsx` | `secondary_level` (32) | `system` |
| `CreateQuizModal.tsx` | `grade_id` (97) | `system` |
| `UnitsManagementTab.tsx` | `ACADEMIC_LEVELS` محلي (19-23) | استيراد المركزية + `system` |
| `AddUnitForm.tsx` | `ACADEMIC_LEVELS` محلي (5-9) | استيراد المركزية + `system` |
| `ManageVideosTab.tsx` | `secondary_level` (40, 157) | `system` |

**لوحة الطالب:**
- `StudentDashboard` → لا يستقبل level حالياً ⇒ إضافة scope من `profiles.academic_system + academic_level` عبر Context
- `QuizDashboardPage.tsx:82` → `.eq("grade_id", ...)` يصبح حسب النظام

**معايير القبول:**
- **عدم الكسر:** تشغيل كل المسارات القديمة بعد التعديل ⇒ نفس النتائج (لا فلتر ⇒ سلوك قديم)
- إضافة scope ⇐ نتائج مُفلترة صحيحة
- إضافة اختبار: `applyScope` لا يُغيّر الاستعلام عند `scope === undefined`

---

### المرحلة 6 — Auth / Registration / Onboarding — 1.5 يوم

| # | التعديل | الملف | مخاطر |
|---|---|---|---|
| 1 | إضافة `academicSystemVerified` إلى Context | `AuthContext.tsx:46-47` | منخفض — إضافة فقط |
| 2 | قراءته من RPC المحدَّث | `AuthContext.tsx:211-218` | يتطلب SQL المرحلة 2 |
| 3 | **خطوة 1:** اختيار النظام (4 بطاقات) | `OnboardingModal.tsx:13-44` | متوسط — إعادة تصميم UI |
| 4 | **خطوة 2:** اختيار الصف (ديناميكي حسب النظام) | `OnboardingModal.tsx` | متوسط |
| 5 | كتابة `academic_system` + `academic_level` (مكتبية) | `OnboardingModal.tsx:79-95` | منخفض |
| 6 | بوابة `App.tsx:179-200` → تقبل `academicLevelVerified \|\| academicSystemVerified` | `App.tsx` | **حرج** — لا نُغلق البوابة على مستخدمي النظام الحالي |
| 7 | إصلاح تطابق `academic_year` ↔ `academic_level` | `AuthContext.tsx:764` + `api/signup.ts:116` | ميت حالياً لكن يُصلَح |
| 8 | `HomePage.getUserLevelId()` → `getUserScope()` يقرأ من **`academicLevelVerified`** لا `user_metadata` | `HomePage.tsx:306-312` | منخفض — تحسين أمان |

**ملاحظة أمان:** الانتقال من قراءة `user_metadata` (قابل للتلاعب عبر DevTools) إلى `academicLevelVerified` (من RPC `SECURITY DEFINER`) يُزيل ثغرة تجاوز الـ onboarding الموثّقة في `App.tsx:191-193`.

**معايير القبول:**
- مستخدم قديم (له `academic_level` بدون `academic_system`) ⇒ `academic_system='general'` تلقائياً ⇒ **لا يُطلب منه إعادة Onboarding**
- مستخدم جديد ⇒ يمر بخطوتين
- مستخدم من `general` ⇐ يرى محتواه القديم بالضبط

---

### المرحلة 7 — التوطين (i18n) — 0.5 يوم

**الملف:** `src/contexts/LanguageContext.tsx` (ملف واحد، قاموس مسطّح، **يجب التعديل في 3 أماكن**):

1. **`TranslationKey` union** (الأسطر 17-418) — إضافة المفاتيح
2. **قاموس `en`** (423-866)
3. **قاموس `ar`** (868-1296)

**المفاتيح المطلوبة (~40):**

```
home.systemsTitle / home.systemsHighlight / home.systemsDesc
home.systemGeneral / home.systemGeneralDesc / home.systemGeneralBadge
home.systemAzhari   / home.systemAzhariDesc   / home.systemAzhariBadge
home.systemBaccalaureate / home.systemBaccalaureateDesc / home.systemBaccalaureateBadge
home.systemPreparatory   / home.systemPreparatoryDesc   / home.systemPreparatoryBadge
home.chooseGrade / home.chooseGradeDesc / home.backToSystems
home.grade1 / home.grade2 / home.grade3
home.gradePrep1 / home.gradePrep2 / home.gradePrep3
home.yourLevelBadge  (شارة "مستواك")
```

**ملاحظة:** `t()` لديه fallback لـ `translations.en` ثم `String(key)` (`LanguageContext.tsx:1348-1365`) ⇒ مفتاح ناقص لا يُسقط الصفحة لكنه يعرض المفتاح خاماً. **يجب فحص وضع DEV.**

---

### المرحلة 8 — التحقق والاختبار — 1.5 يوم

**اختبارات وحدة (إن وُجد إطار اختبار):**
- `parseRouteId` / `buildRouteId` / `getContentLevel` round-trip
- legacy `isLegacyRouteId`
- `applyScope(undefined)` ⇒ استعلام متطابق

**مصفوفة يدوية (QA Checklist):**

| # | الحالة | متوقع |
|---|---|---|
| 1 | `/` غير مُسجّل | 4 بطاقات أنظمة |
| 2 | نقر عام → رجوع | يعمل |
| 3 | نقر عام → صف 3 → زر رجوع في المتصفح | يعود للمستوى الثاني |
| 4 | `/level/1` (رابط قديم) | نفس المحتوى القديم |
| 5 | `/level/general-1` | مطابق لـ `/level/1` |
| 6 | `/level/azhari-2` | وحدات أزهرية فقط |
| 7 | `/level/baccalaureate-2` | بطاقة/صف واحدة |
| 8 | `/level/baccalaureate-1` | صفحة "مستوى غير صالح" |
| 9 | `/level/preparatory-1` | محتوى إعدادي |
| 10 | مسجّل قديم (`academic_level` بدون system) | لا يظهر له Onboarding |
| 11 | مستخدم جديد | خطوتان في Onboarding |
| 12 | `ar` / `en` | كل النصوص مترجمة، لا `home.systemX` خام |
| 13 | mobile 360px | لا يوجد horizontal overflow |
| 14 | `/subjects?level=...` القديم | يعمل |
| 15 | Admin: إضافة فيديو بـ system جديد | يظهر في `UnitContentPage` |
| 16 | `npx tsc --noEmit` + `npm run lint` | نظيف |

**عدم الكسر (Regression Gate):**
```sql
-- بعد كل مرحلة
SELECT 'units' t, system, secondary_level, COUNT(*) FROM units GROUP BY 1,2,3;
-- يجب أن تطابق جرد المرحلة 0 للصفوف ذات system='general'
```

---

## الجزء الرابع — ملخص الملفات المتأثرة

### جديد (9 ملفات)
```
src/constants/systems.ts
src/lib/contentScope.ts
src/components/home/ChooseLevelSection.tsx
src/components/home/SystemCard.tsx
src/components/home/GradeCard.tsx
supabase/migrations_manual/47_academic_systems.sql
src/constants/systems.test.ts        (اختياري)
docs/PLAN_CHOOSE_LEVEL_RESTRUCTURE.md  (هذا الملف)
```

### معدَّل (24 ملفاً)
```
src/pages/HomePage.tsx            (استخراج 653-759، getUserLevelId → getUserScope)
src/pages/LevelPage.tsx           (parseRouteId، إصلاح gradeId المكرر، زر رجوع)
src/pages/UnitContentPage.tsx     (LEVEL_ID_MAP → parseRouteId)
src/pages/UnitPage.tsx
src/pages/SubjectsPage.tsx        (?system=)
src/pages/SubjectSummariesPage.tsx
src/pages/AdminDashboard.tsx      (فلتر النظام)
src/pages/AddSummaryPage.tsx
src/components/OnboardingModal.tsx (خطوتان)
src/components/admin/AddUnitForm.tsx
src/components/UnitsManagementTab.tsx
src/components/AddVideoForm.tsx
src/components/ManageVideosTab.tsx
src/components/CreateQuizModal.tsx
src/contexts/AuthContext.tsx      (+academicSystemVerified، إصلاح academic_year)
src/contexts/LanguageContext.tsx  (3 أماكن)
src/hooks/useSummaries.ts
src/hooks/useQuizzes.ts
src/hooks/useSubjects.ts          (إزالة eq("name","English"))
src/lib/supabase/queries/videos.ts
src/lib/supabase/queries/units.ts
src/types/database.ts
src/App.tsx                       (بوابة Onboarding فقط)
api/signup.ts                     (إصلاح academic_year)
```

### غير معدَّل (ممنوع اللمس — حماية عدم الكسر)
```
supabase/schema.sql                  (الجداول القائمة — ALTER فقط في ملف migration جديد)
src/constants/academic.ts            (ACADEMIC_LEVELS تبقى كما هي)
src/constants/units.ts               (SECONDARY_LEVELS تبقى)
صفوف البيانات القائمة في: units, course_videos, quizzes, summaries, profiles
```

---

## الجزء الخامس — المخاطر والتخفيف

| # | الخطر | الخطورة | التخفيف |
|---|---|---|---|
| R1 | كسر المحتوى الحالي بسبب فلتر `system` جديد | **عالية** | `DEFAULT 'general'` + `scope?` اختياري في كل دالة |
| R2 | فرض Onboarding جديد على مستخدمين قديمين | **عالية** | بوابة `App.tsx:194` تقبل الغياب القديم |
| R3 | تضارب `/level/1` (عام) مع النظام الأزهري | متوسطة | معرّفات **مركّبة** `system-grade` + fallback صريح |
| R4 | نسيان إضافة مفتاح i18n لـ 3 أماكن | منخفضة | checklist + فحص DEV warnings |
| R5 | RLS policies لا تعرف العمود الجديد | متوسطة | مراجعة `course_videos_rls_update.sql` + `setup_registration_and_content_linking.sql:101-131` |
| R6 | أنواع TS قديمة تسبب أخطاء بناء | متوسطة | تحديث `database.ts` في المرحلة 2 قبل أي كود |
| R7 | `grades.gradeId` المكرر يبقى | منخفضة | إصلاح ضمن المرحلة 2 |
| R8 | `.eq("name","English")` يخفي المواد | موجود مسبقاً | إصلاح ضمن المرحلة 5 |
| R9 | `summaries.year` مقابل `secondary_level` | موجود مسبقاً | توحيد خلف `contentScope` تدريجياً |

---

## الجزء السادس — الترتيب الزمني والتبعيات

```
المرحلة 0  جرد              ──┐
المرحلة 1  constants/systems ──┼──► الأساس (بلا اعتماديات)
                               │
المرحلة 2  SQL + types  ◄──────┘   ★ بوابة إلزامية قبل أي كود
   │
   ├─► المرحلة 7  i18n            (مستقلة، يمكن توازيها)
   │
   ├─► المرحلة 3  HomePage UI     (تعتمد على 1)
   │       └─► المرحلة 4  Routing/LevelPage  (تعتمد على 3)
   │               └─► المرحلة 5  Content Scope  (تعتمد على 4) ★
   │
   └─► المرحلة 6  Auth/Onboarding  (تعتمد على 2)
                       └─► المرحلة 8  QA  (تغطي الكل)
```

**إجمالي التقديري:** ~10.5 أيام عمل
- المرحلة 0: 0.5
- المرحلة 1: 1
- المرحلة 2: 1.5  ← **بوابة حرجة**
- المرحلة 3: 2.5
- المرحلة 4: 1
- المرحلة 5: 2
- المرحلة 6: 1.5
- المرحلة 7: 0.5
- المرحلة 8: 1.5  (تقاطع مع البقية)

---

## الجزء السابع — قواعد العمل (Guardrails)

1. **لا يُكتب أي كود قبل موافقة صريحة على هذه الخطة.**
2. **لا migration مباشرة على الإنتاج** — ملف SQL جديد فقط، مع أخذ نسخة احتياطية.
3. **كل scope اختياري** — أي دالة جديدة تأخذ `scope?:` وتتصرف كما كانت عند `undefined`.
4. **لا حذف لأي تصدير قديم** في `constants/` قبل التأكد من صفر مستهلكين (`rg` على كل رمز).
5. **`ACADEMIC_LEVELS` يبقى `["1st Secondary","2nd Secondary","3rd Secondary"]`** — القيم القديمة لا تتغير إطلاقاً.
6. تشغيل `npx tsc --noEmit` و `npm run lint` بعد كل مرحلة.
7. أي انحراف عن الخطة ⇒ توثيق في هذا الملف قبل التنفيذ.
