# خطة جاهزية البيع (Sales Readiness Plan)

**التاريخ:** 2026-11-22
**الهدف:** رفع المنصة من ~7.5/10 إلى منتج مكتمل ومُوثّق وقابل للنقل إلى مشترٍ.
**آخر تحديث للحالة:** شوف جدول التقدم تحت كل مرحلة.

## المراحل

### المرحلة 0 — توثيق وقاعدة عمل (جارية)
- [x] كتابة هذه الخطة
- [ ] إنشاء `AGENTS.md` بأوامر البناء/الفحص
- [ ] تحديث `TODO.md` و `FEATURES.md` بعد كل مرحلة

### المرحلة 1 — تنظيف المستودع (أولوية قصوى قبل أي عرض)
**السبب:** ملفات حساسة/ناتجة عن أدوات محلية متتبعة في git أو غير متجاهلة.

| الملف/المجلد | المشكلة | الإجراء |
|---|---|---|
| `_db_snapshot/` | dump للدوال والـ policies و `profiles.json.txt` | `git rm -r --cached` + إضافة لـ `.gitignore` + حذف محليًا بعد التأكد |
| `_cleanup_quarantine/` | فيه `env.local` و logs | موجود في `.gitignore` بالفعل؛ حذف محليًا |
| `test-data/` | seed test users | نقل إلى `src/` كسكربت seed أو حذفه من الجذر |
| `structure.txt` (الجذر) | ناتج عن أداة | حذفه من git، والإبقاء على `docs/structure.txt` فقط |
| `.gitignore` | فيه `\.env*` عام (قد يتجاهل ملفات مطلوبة) | استبداله بقائمة صريحة |
| `nul` | ملف Windows غريب | حذفه |
| الصور PNG الكبيرة في الجذر (~15MB) | أصول تسويقية في الجذر | نقل إلى `public/assets/marketing/` أو حذف |

**معيار النجاح:** `git ls-files` لا يحتوي على أي ملف يحوي أسرار/PII/لقطات DB.
**ملاحظة:** `git rm --cached` لا يحذف من التاريخ. إذا كانت الأسرار (service role key, passwords) دخلت تاريخ git سابقًا → عمل **history rewrite** (git-filter-repo) أو **rotate لكل المفاتيح** قبل البيع.

### المرحلة 2 — جودة الكود (TypeScript + ESLint)
- [ ] `npm run typecheck` → 0 أخطاء (حاليًا 62)
- [ ] `npm run lint` → 0 أخطاء (حاليًا 151)
- [ ] إضافة `typecheck` و `lint` كخطوة CI على كل PR
- [ ] إضافة حد أدنى من الاختبارات لـ `src/` + اختبارات E2E (Playwright) للمسارات الحرجة:
  login → فتح كورس → بدء امتحان → submit → رفع إثبات دفع

### المرحلة 3 — إغلاق الميزات المقطوعة
- [ ] `TODO.md`: QuizPlayer لا ينشئ `quiz_attempts` عند البدء (server-side timer + cheat tracking)
- [ ] `FEATURES.md` `[-]`: AI chat page و AI assistant upload page — إعادة تنفيذ أو حذف من القائمة
- [ ] 2FA
- [ ] Certificates لإتمام الكورسات
- [ ] Teacher analytics: subject performance + class average (بدل placeholder)
- [ ] Adaptive recommendations
- [ ] Offline sync / PWA offline كامل

### المرحلة 4 — الأمان (Supabase)
**متطلب:** صلاحيات Supabase MCP (`SUPABASE_ACCESS_TOKEN`) — حاليًا Unauthorized.
- [ ] إعادة تشغيل تدقيق SECURITY_AUDIT على الداتابيز الحية بعد migrations 95–118
- [ ] التأكد من إغلاق: table grants المفتوحة، الـ 23 view بدون `security_invoker`، دوال SECDEF المكشوفة لـ anon
- [ ] `SECURITY_AUDIT.md` محدث بتاريخ النتيجة الجديدة
- [ ] اختبار يدوي لـ RLS لكل دور (student/instructor/admin)

### المرحلة 5 — التشغيل والمراقبة
- [ ] Error tracking (Sentry) + analytics (PostHog أو ما يعادلها)
- [ ] Uptime monitoring + تنبيهات
- [ ] Backup تلقائي للداتابيز + اختبار استعادة
- [ ] Runbook للحوادث (`docs/INCIDENT_RUNBOOK.md`)

### المرحلة 6 — التسليم (Handover)
- [ ] `docs/HANDOVER.md`: نقل Supabase (project + migrations + Edge Functions + secrets)، Cloudinary، Vercel، EmailJS، Gemini API key، reCAPTCHA
- [ ] `.env.example` محدث ومطابق لكل المتغيرات المستخدمة
- [ ] حسابات المشتري: لا يبقى أي اعتماد على حسابات البائع
- [ ] تحديث `FEATURES.md` و `SECURITY_AUDIT.md` و `TODO.md` — كلها مؤرخة 2026-06/11 وتضر بالبيع لو قديمة
- [ ] قرار نهائي: **Asset sale** (كود + DB) مقابل **SaaS sale** (الاشتراكات) — يحدد السعر بناءً على MRR/users الفعليين

## ترتيب التنفيذ المعتمد
1 → 2 → 3 → 4 → 5 → 6. المراحل 1 و 2 لا تحتاج Supabase. المرحلة 4 محجوبة على صلاحية MCP.

## جدول التقدم

| المرحلة | الحالة | التاريخ |
|---|---|---|
| 0 توثيق | جارية | 2026-11-22 |
| 1 تنظيف المستودع | لم تبدأ | — |
| 2 جودة الكود | لم تبدأ | — |
| 3 إغلاق الميزات | لم تبدأ | — |
| 4 الأمان | محجوبة (MCP) | — |
| 5 التشغيل | لم تبدأ | — |
| 6 التسليم | لم تبدأ | — |
