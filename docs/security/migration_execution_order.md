# ترتيب التنفيذ النهائي على القاعدة الحية

> كل الملفات في `supabase/migrations_manual/` — **لم يُنفذ أي منها**.
> القاعدة: لا migration تُطبق قبل مراجعة الـ dry-run الخاص بها.

## التبعيات

```
92_atomic_ip_rate_limit
   └─ شرط مسبق لـ: api/signup.ts (الـ endpoint مبني عليها — fail-open لو مش موجودة)

95a_profiles_public_count_rpc
   └─ شرط مسبق لـ: نشر frontend الجديد على Vercel
        └─ 95b_profiles_anon_lockdown  (يُطبق بعد النشر فقط)

97a_search_path_dry_run  (SELECT فقط — مراجعة قبل أي تطبيق)
   └─ 97_security_definer_search_path

98a_revoke_anon_admin_rpcs
98b_revoke_anon_ops_rpcs
   └─ 98c_revoke_verification (SELECT فقط — بعد التطبيق)

93 / 94 / 96 / 99 / 100  — مستقلون، أي ترتيب بعد 92
```

## الخطوات المقترحة

| # | الخطوة | النوع | ملاحظة |
|---|--------|-------|--------|
| 1 | مراجعة `97a` dry-run output | SELECT | اتأكد إن القائمة منطقية |
| 2 | تطبيق `92` | DDL | يفعّل DB rate limit في signup |
| 3 | تطبيق `95a` | DDL | آمن — إضافة فقط |
| 4 | نشر frontend (Vercel) | deploy | HomePage RPC + signup captcha + fallback |
| 5 | smoke test Section A | UI | تأكد عدّاد الطلاب + signup |
| 6 | تطبيق `95b` | DDL | قفل anon SELECT على profiles |
| 7 | تطبيق `93`, `94`, `96` | DDL | 독립 — اختبر enrollments يدوياً |
| 8 | تطبيق `97b` | DDL | بعد مراجعة 97a |
| 9 | تطبيق `98a` ثم `98b` | DDL | دفعات منفصلة |
| 10 | تشغيل `98c` | SELECT | تحقق anon_exec=false للكل |
| 11 | تطبيق `99`, `100` | DDL | policies + realtime cleanup |
| 12 | تشغيل `post_migration_verification.sql` | SELECT | كل القيم المتوقعة |
| 13 | smoke test كامل | UI | docs/security/smoke_test_checklist.md |

## قرارات مطلوبة قبل التنفيذ (خارج الـ migrations)

- **Supabase Dashboard → Auth**: قرار بشأن `/auth/v1/signup` المباشر
  (يتجاوز /api/signup + captcha + rate limit). الخيارات:
  a) قبوله مؤقتاً — حسابات يتيمة تُحذف في AuthCallbackPage فقط إذا مرت بالواجهة؛
  b) Auth Hook "before user created" يرفض signups بدون metadata marker
     (يتطلب تمييز admin.createUser — يحتاج تحقق إضافي)؛
  c) تعطيل email signup نهائياً والاعتماد على /api/signup فقط —
     لا يمكن دون كسر Google OAuth بنفس المفتاح، يحتاج تحقق من Supabase docs.
- **ملفات مقترحة لاحقة (لم تُكتب — تحتاج موافقة)**:
  - توسيع `protect_profile_privileged_columns` ليشمل points/level/streak_days/device_count/certificates على UPDATE.
  - `verify_access_code` له نفس ثغرة `p_user_email` + لا rate limit.
  - `redeem_course_access_code` لا rate limit على تخمين الأكواد.
  - `course_files`/`course_videos` policies `files_all`/`videos_all`
    (authenticated ALL true) تتجاوز `has_course_access` — تسريب URLs للمدفوع.
  - `content_items` نفس النمط (select/insert/update/delete للكل).
  - `quiz_questions.correct_option/explanation` مقروءة لأي authenticated —
    تسريب الإجابات قبل التسليم (الواجهة لا تعرضها أثناء الامتحان لكن
    الـ API يكشفها).
  - `get_user_initial_data(p_user_id)` لا يتحقق أن p_user_id = auth.uid() — IDOR.
  - `notifications` policy "System can insert notifications" with_check=true
    → أي authenticated يدرج إشعارات لأي user_id (spam/phishing).
  - `course_access_codes`: "Students can read unused codes" SELECT
    is_used=false → أي طالب يقرأ كل الأكواد غير المستخدمة.

---

# الجولة 3 — الترتيب الجديد (101 → 106b)

## مجموعة "أقفال سريعة" — آمنة تتنفذ أولاً (بدون نشر واجهة)

| الترتيب | الملف | الوصف | اعتماديات | آمن في الازدحام |
|---------|-------|-------|-----------|------------------|
| 1 | `101_captcha_nonce` | جدول nonce + RPC استهلاك ذرية | مطلوب قبل نشر api/signup الجديد | ✅ إضافة فقط |
| 2 | `101a_content_write_lockdown` | قفل كتابة المحتوى + is_course_instructor | — | ✅ آمن (يمنع كتابات غير مصرّحة فقط) |
| 3 | `102_access_codes_lockdown` | إخفاء الأكواد + rate limit + verify_access_code | 101 (check_rate_limit موجود من 92) | ✅ آمن |
| 4 | `103_quiz_attempts_grade_guard` | trigger حماية الدرجات | submit_quiz_attempt يعمل (owner postgres) | ✅ آمن |
| 5 | `104_profiles_privileged_columns` | توسيع أعمدة الحماية | يعتمد على trigger الموجود — يحل محله | ✅ آمن |
| 6 | `105_misc_locks` | IDOR + notifications + view security_invoker | 106a ليس مطلوباً | ✅ آمن |
| 7 | `105b_revoke_dangerous_privileges` | REVOKE TRUNCATE/REFERENCES/TRIGGER | — | ✅ آمن |
| 8 | `student_bans` (القسم 103 القديم — لم يُكتب كملف مستقل؛ تغطية داخل 103/105) | — | — | — |

## مجموعة محتاجة نشر واجهة قبلها

| الملف | الوصف | خطوة النشر المطلوبة |
|-------|-------|---------------------|
| `95b_profiles_anon_lockdown` | قفل anon SELECT | HomePage يستخدم get_public_student_count (منشور في الجولة 2) |
| `101b_content_read_lockdown` | قفل قراءة المحتوى + outline RPC | نشر الواجهة المحدّثة التي تستخدم `get_course_content_outline` في صفحات المعاينة — **مطلوب قبل التطبيق** وإلا صفحات الكورس غير المشترك ستظهر فارغة |
| `106b_profiles_select_restrict` | تقييد SELECT على profiles | نشر الواجهة التي تقرأ الطلاب الآخرين عبر `public_profiles_safe`/`get_my_profile` — **مطلوب قبل التطبيق** وإلا القوائم/الصدارة ستتعطل |

## مجموعة محتاجة مراجعة dry-run

| الملف | الوصف |
|-------|-------|
| `97_security_definer_search_path` | ينتظر مراجعة مخرجات `97a_search_path_dry_run.sql` |

## ملاحظات تنفيذ

- `101` يجب أن يُطبق **قبل** نشر `api/signup.ts` الجديد (يحتاج `consume_captcha_nonce`). النشر بدون الـ migration = كل signup يرفض (fail-closed). الترتيب الآمن: طبّق 101 → انشر Vercel.
- `102` يحذف سياسة "Students can redeem unused codes" — التأكد أن الواجهة تستدعي `redeem_course_access_code` RPC فقط (مؤكد: CourseDetailPage.tsx:126 يقرأ الكود للمسارات القديمة لكن redemption عبر RPC).
- `106a` آمن للتطبيق في أي وقت (إضافات فقط) — يمكن تطبيقه مبكراً.

---

# الجولة 5 — إضافات

| الملف | النوع | الاعتماديات | آمن بالازدحام |
|-------|-------|-------------|----------------|
| `101` (محدّثة) | consume_captcha_nonce +p_max_age_seconds | قبل نشر api/ | ✅ |
| api captcha/signup/verify | deploy | بعد 101 | — |
| `evaluate-quiz-answers` edge | deploy | مستقل | ✅ |
| `101a2` | instructor unit writes | بعد 101a | ✅ |
| `107a` lecture codes | أقفال | — | ✅ |
| `107b` admin/notifications IDOR | أقفال | — | ✅ |
| `107c` metadata policies | أقفال | — | ✅ |
| `107d` device/2FA IDOR | أقفال | — | ✅ (rename+wrapper) |
| `107e` progress/notes IDOR | أقفال | — | ✅ |
| `105b-1` revoke فقط | أقفال | — | ✅ |
| `105b-2` default ACL | مؤجل | قرار | — |

**معلق**: IDOR read-only getters (get_student_notes وغيرها) + بقية
الـ ~60 دالة → دفعات 107f+ لاحقة. B2 frontend + 101b frontend → جولة
مخصصة. cheat_violations lowering gap → موثق في attack_tests H17.

## Round-7 update (2025-… snapshot verified)

Priority order confirmed: `101 → deploy api+frontend → 101a → 104 → 107b → 105 → 107a → 107c → 107d → 107e → 107f+ → 106a → 95a → 105b-1 → 94 → 102 → 103 last`.
Deferred pending Section-2 decision: `101a-2` (units.uuid_id join fixed), `101b`, `106b`, `95b`.

New facts (live, SELECT-only):
- `units.id` INTEGER vs `unit_*.unit_id` UUID → join key is `units.uuid_id`.
- Live content: 0 courses/units/quizzes/enrollments; 27 unit_files (9 units × notes/homework/worksheet).
- IDOR inventory: docs/security/idor_inventory.csv — 221 SECURITY DEFINER fns; ~69 write-fns without identity check still open (107f+ batches).
- Dry-run format: all dryrun_*.sql are single DO blocks (EXECUTE per statement, RAISE EXCEPTION rollback). Run dryrun_000_canary.sql FIRST and compare schema_fingerprint before/after.

## Round-8 update

Order: `101 (+deploy api/) → 101a + 107c → 107b → 104 → 105 → 107a → 107d → 107e → 107f* → 106a → 95a → 105b-1 → 94 → 102 → 103 last`.
- `101b` ملغي (content is intentionally readable by any authenticated user — see unit_files SELECT policies `USING: true`).
- `101a-2` مؤجل (units table empty; unit_files are orphans — see report).
- Deploy branch to Vercel **Preview** (env vars → staging project only) before merging to main.
- `api/captcha/check.ts` on the LIVE deployment still deletes Google accounts when the captcha cookie expires — merging this branch stops that (check.ts no longer deletes users; returns captcha_required).
- 107f-1: admin_lift_ban / confirm_admin_action / auto_grade_quiz_attempt / check_and_award_badges guards.
- Canary verified: dryrun DO-block rollback confirmed on live (fingerprints identical, 0 leftover objects).
