# Live Apply Log — ما اتطبّق فعلياً على مشروع Supabase الحي

> مصدر الحقيقة للتنفيذ: `docs/security/STATE.md`. الملف ده سجل مختصر قابل للمراجعة.
> كل التطبيق كان جوه `BEGIN … SET LOCAL lock_timeout='3s' … COMMIT` — كذا كذا أو لا شيء.

## المرحلة A (الجولة 11)

| الترتيب | Migration | النتيجة | التحقق |
|---|---|---|---|
| 1 | `101` captcha nonce | ✅ مطبّق | `captcha_nonces` + `consume_captcha_nonce` موجودين؛ anon/auth EXECUTE=false؛ service_role=true |
| 2 | `95a` public student count | ✅ مطبّق | `get_public_student_count()` ترجع 52 لـ anon وauthenticated |

## المرحلة B (الجولة 11)

| الترتيب | Migration | النتيجة | التحقق |
|---|---|---|---|
| 3 | `107c` metadata-role policies | ✅ مطبّق | secret_room_codes/news/unit_vocabulary policies بقت `is_admin()`-based |
| 4 | `101a` content write lockdown | ✅ مطبّق | `is_course_instructor` + policies على unit_files/videos/vocabulary/announcements/news؛ admin CRUD=1 row، student مرفوض/0 rows، student SELECT=28 |
| 5 | `96` admins SELECT | ✅ مطبّق | student=0 rows، admin=4 rows |
| 6 | `107b` IDOR notifications | ✅ مطبّق | self-notif OK؛ other/bulk/unban=DENIED؛ admin bulk=OK |
| 7 | `105` misc locks | ✅ مطبّق | `get_user_initial_data` self-only؛ notifications self-or-admin |
| 8 | `107f1` write guards | ✅ مطبّق | lift/confirm/grade forbidden للطالب؛ admin alerts OK |
| 9 | `107f2` confirmed guards | ✅ مطبّق | student alerts/analyze DENIED؛ admin alerts OK |

## الجولة 12 — 107c-2

| Migration | النتيجة | التحقق |
|---|---|---|
| `107c-2` access codes lockdown | ✅ مطبّق | policies 474→461 (−16 مسموحة للطالب/anon +3 `*_admin_all`)؛ student SELECT/INSERT/UPDATE/DELETE=0/مرفوض على الجداول الثلاثة؛ admin CRUD=1 على SRC+LEC؛ CAC admin coverage جزئي (courses فاضية)؛ student RPCs (DEFINER) لسه OK؛ fingerprint باقي الأجزاء ثابت |

## fingerprint النهائي بعد كل التطبيق

- functions: **261** (`543f2f7a…`)
- policies: **461** (`0a734ec2…`) — بعد 107c-2
- rls_tables: **170** (`6d46260f…`)
- triggers: **63** (`b56803a2…`)
- views: **23** (`6a9cbd05…`)

## ملفات rollback

`supabase/rollback/` — متولّدة من الكتالوج الحي. 107c-2 rollback مكتوب يدوياً من نصوص `pg_policies` الحية (16 policy verbatim + drop الـ3 الجديدة).

## ملاحظات مفتوحة

- `course_access_codes` admin INSERT/UPDATE/DELETE على صفوف حقيقية = PARTIAL (جدول `courses` فاضي → مفيش FK صالح لصف تجريبي). السياسة نفسها (`FOR ALL is_admin`) متحققة SELECT+UPDATE+DELETE بدون أخطاء.
- `check_user_access` (`u.grade_id` غير موجود)، `check_and_award_badges` (`badge_id` ambiguous)، `track_device_and_check_switch` (`switch_count` ambiguous)، `auto_grade_quiz_attempt` (`quiz_answers` مفقود) — عيوب قديمة موثقة، لم تُصلح.
- كود frontend ميت: `src/lib/secretRoom.ts` و`useSecretRoom.ts:81` بيستخدموا أعمدة مش موجودة (`is_active`, `generated_at`, `max_uses`, `system`, `grade`) — مش متأثر بالـ lockdown لكنه مكسور أصلاً.
