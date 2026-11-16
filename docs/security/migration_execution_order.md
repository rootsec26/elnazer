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
