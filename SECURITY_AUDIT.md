# SECURITY AUDIT — Supabase Project `caueqeklbawrpfahhypr`

**التاريخ:** 2026-11-13
**النطاق:** schema `public` — RLS, policies, grants, views, SECURITY DEFINER functions
**المنهج:** قراءة فقط عبر Supabase MCP (`execute_sql` + `pg_get_functiondef`). مفيش أي تعديل أو DDL اتنفّذ.
**ملاحظة:** كل نتيجة مكتوبة `[مؤكد من الداتابيز الحية]` معناها إنها مقروءة مباشرة من الـ catalog الحي، مش استنتاج.

---

## ملخص تنفيذي

| # | الخطورة | العدد |
|---|---------|-------|
| 1 | Policies تسمح بالوصول الكامل (`true`) على جداول حساسة | ~15 جدول |
| 2 | Policies "System insert" بـ `with_check=true` لـ `public`/`anon` (تزوير سجلات) | ~30 policy |
| 3 | Views بدون `security_invoker` — تتجاوز RLS كـ definer | 23 view |
| 4 | دوال `SECURITY DEFINER` قابلة للتنفيذ بـ `anon` | 192 من 193 |
| 5 | دوال SECDEF بدون `search_path` | 65 |
| 6 | جداول RLS مفعّلة بدون أي policy (deny-all) | 15 جدول |
| 7 | Migration 71 مطبّقة جزئياً | دالتان من 3 + جدول ناقص |

**الحكم العام:** معمارية الأمان مبنية بالكامل على RLS، لكن طبقة الـ grants مفتوحة بالكامل (`ALL` لـ anon/authenticated على كل جدول)، والـ policies فيها تكرار هائل وcontradictions. أي policy permissive واحدة غلط = اختراق كامل.

---

## 1) RLS مفعّلة على كل الجداول ✅

`[مؤكد]` كل الـ 134 جدول في `public` عندهم `relrowsecurity = true`. مفيش جدول بدون RLS.

## 2) جدول WITHOUT policies (RLS deny-all) — 15 جدول

`[مؤكد]` RLS مفعّل لكن **صفر policies** → مفيش حد يقدر يوصل (ما عدا owner/service_role):

```
student_activity_logs, student_mistakes, user_subscriptions, user_progress,
review_details, announcements, shard_config, shard_health,
user_shard_migration_queue, shard_pool_config, registration_logs,
login_attempts, user_meta, course_enrollment_progress, student_notifications
```

### الاستخدام الفعلي في الكود `[مؤكد — grep على src/ و supabase/functions/]`

| الجدول | مستخدم في | الحالة |
|--------|-----------|--------|
| `student_mistakes` | `src/components/MistakeReviewHub.tsx` (سطرين) | معطّل — RLS هيرفض كل الاستعلامات |
| `course_enrollment_progress` | `src/hooks/useStudentAnalytics.ts:132` | معطّل |
| `shard_health` | `src/lib/shardRouter.ts:385` | معطّل (dead feature على الأرجح) |
| `review_details` | `src/hooks/useReviews.ts:15` + `types/database.ts` (كـ **View**) | معطّل لو view؛ لو جدول ميت |
| `login_attempts` | `src/lib/ghost-telemetry.ts:8` (insert صامت) | insert بيفشل silently |
| الباقي (10 جداول) | **مفيش أي استخدام** في `src/` أو `supabase/functions/` | dead tables |

> ملاحظة: `announcements` كجدول مش مستخدم — الكود بيستخدم `unit_announcements` و `news`.

## 3) الـ Views — 23 view كلهم خطر 🔴

`[مؤكد]` كل الـ views عندها `reloptions = null` → **مفيش `security_invoker`** → بتتنفذ بصلاحيات الـ owner (postgres) و**بتتجاوز RLS** على الجداول الأساسية. وكلهم `anon_sel = true`:

```
active_signed_urls, admin_list_view, all_time_leaderboard, all_users_view,
content_analytics, high_risk_students, monthly_leaderboard,
quiz_performance_stats, quizzes_with_ratings, student_badges_detail,
student_full_profiles, student_notes_summary,
student_recommendations_enriched, students_with_last_alert,
summaries_with_ratings, suspicious_video_activity,
teacher_alerts_summary, teacher_recommendations_stats,
top_bandwidth_consumers, unread_alerts_with_student,
video_completion_stats, video_notes_with_reactions, weekly_leaderboard
```

**النتيجة:** `anon` (زائر بدون تسجيل) يقدر يقرأ `all_users_view`, `student_full_profiles`, `admin_list_view`, `high_risk_students`, `suspicious_video_activity`, `top_bandwidth_consumers` — ده exposure مباشر لبيانات طلاب وأدمنز وسلوكيات. `[مؤكد من صلاحيات الـ view نفسها؛ محتوى الـ view يتحدد بـ definer rights]`

**الإصلاح:** `ALTER VIEW ... SET (security_invoker = true)` لكل view، أو إعادة كتابتها كـ RPCs.

## 4) Table Grants — مفتوحة بالكامل 🔴

`[مؤكد]` `has_table_privilege` رجّع `true` لـ **anon و authenticated على SELECT/INSERT/UPDATE/DELETE لكل جدول وview وmatview** في public (زي `secret_room_quiz_answers` نفسها — رغم إن migration 71 قالت "no grants").

يعني **RLS هو الحاجز الوحيد**. أي policy permissive غلط = full table access. المطلوب: `REVOKE ALL ON ALL TABLES IN SCHEMA public FROM anon, authenticated` ثم `GRANT` انتقائي.

## 5) Policies خطيرة — `true` على عمليات كتابة 🔴

`[مؤكد]` كل الـ policies دي `PERMISSIVE` وبـ `qual`/`with_check = true`:

### ALL — أي حد (أو authenticated) يملك كل حاجة
| الجدول | Policy | Roles | الأثر |
|--------|--------|-------|-------|
| `quiz_results` | `Allow all` | `{public}` | **anon** يقرأ/يكتب/يمسح كل نتائج الكويزات |
| `quiz_results` | `Allow public insert` + `Enable insert for all` | `{public}` | anon يزوّر نتائج |
| `signed_url_tokens` | `Signed URL tokens: System only` | `{public}` | anon يتحكم في التوكنز الموقّعة |
| `admin_sessions` | `Admin sessions: System manage` | `{public}` | anon يقرأ/ينشئ/يمسح جلسات الأدمن |
| `access_code_verifications` | `System only` | `{public}` | anon يتحكم في تحققات الأكواد |
| `api_rate_limits` | `Rate limits: Service role manage` | `{public}` | anon يعطّل/يلعب بالـ rate limiting |
| `course_files` | `files_all` | `{authenticated}` | أي طالب يرفع/يمسح ملفات الكورسات |
| `course_videos` | `videos_all` | `{authenticated}` | أي طالب يتحكم في فيديوهات الكورسات |
| `summaries` | `summaries_all` | `{authenticated}` | أي طالب يتحكم في الملخصات |
| `secret_room_codes` | `Allow all actions for admins` | `{authenticated}` | **أي طالب** يقرأ/يكتب/يمسح أكواد الغرفة السرية |

### INSERT بـ `with_check=true` لـ `{public}` — تزوير السجلات 🟠
`[مؤكد]` ~30 policy "System insert" بتسمح لـ **anon** يكتب في:

```
teacher_alerts, student_analytics, admin_action_verifications,
video_engagement_progress→video_engagement_reports, notifications,
security_bans, security_events, student_bans, security_threats,
security_alerts, security_audit_logs, user_2fa_attempts, user_2fa_log,
system_logs, password_history, user_sessions, user_devices,
watermark_sessions, signed_url_ip_mismatches, upload_logs,
video_access_logs, bandwidth_usage, super_admin_audit_log,
ai_monitoring_logs, ai_monitoring_alerts, user_violation_bans,
lecture_access_logs, lecture_code_attempts, device_switch_tracking,
account_logout_tracking, lecture_violations, admin_audit_trail,
audit_log, audit_logs, admin_sessions, access_code_verifications
```

**الأثر:** أي زائر يقدر يزرع سجلات أمان/تدقيق مزيفة (log forging) — يبوّظ الـ audit trail ويعمل noise في أنظمة كشف التهديدات.

### UPDATE بـ `qual=true`
- `platform_stats` → `System update` `{public}` qual=true — anon يعدّل إحصائيات المنصة.
- `courses` → `Admins can delete courses` `{authenticated}` qual=true — **أي مستخدم مسجل يحذف كورسات** (اسم الـ policy بيكدب).

### SELECT `qual=true` لـ anon/public — 30 policy
`[مؤكد]` أغلبها محتوى تعليمي مقصود، لكن الخطير:

| الجدول | Policies | الملاحظة |
|--------|----------|----------|
| `profiles` | **5+ policies SELECT بـ true** (`Allow public read access`, `profiles_public_select`, `Profiles are viewable/readable by everyone`...) | PII لكل الطلاب متاحة لـ **anon** بدون تسجيل |
| `analytics` | `analytics_public_select` `{public}` true | إحصائيات المنصة للكل |
| `user_telemetry_logs` | `Allow admins to read logs` `{public}` true | اسمها admin بس بتسمح للكل |
| `guardians` | `Guardians viewable by everyone` `{public}` true | بيانات أولياء أمور للكل |
| `secret_*` (documents/flashcards/quizzes/tips/videos/settings) | `Everyone can read` `{public}` true | محتوى "الغرفة السرية" مكشوف للزوار — يمكن مقصود كـ teaser |
| `leaderboard_*`, `badges`, `achievements`, `subjects`, `units`, `unit_vocabulary`, `content_items`, `teacher_profile`, `global_banner`, `quiz_results`, `reviews`, `student_badges` | SELECT true | غالبًا مقصود |

## 6) تصعيد الصلاحيات — هل الطالب يقدر يبقى أدمن؟ 🟡

`[مؤكد]`

- **`profiles.role`**: موجود كـ `text`، والـ UPDATE policies (`auth.uid() = id`) **مش بتقيّد الأعمدة** — BUT فيه trigger `trg_protect_profile_privileged_columns` → `protect_profile_privileged_columns()` بيرفض تغيير `role` و `is_banned` لغير الأدمن، وبيفرض `role='student'` عند INSERT. ✅ محمي.
  - **لكن:** نفس الـ trigger **مش بيحمي `points`, `level`, `streak_days` عند UPDATE** → أي طالب يقدر يعمل `UPDATE profiles SET points=999999, level=99 WHERE id=auth.uid()` ويزوّر نقاطه مباشرة. 🔴
- **`admins`**: SELECT `true` لأي authenticated (كشف قائمة الأدمنز — info disclosure)، لكن INSERT/UPDATE/DELETE مقيّدة بـ `is_super_admin(auth.uid())`. ✅ الكتابة محمية.
- **`user_roles`**: فيه `user_roles_select_own_or_admin` بـ `qual=true` لأي authenticated (قراءة كل الأدوار)، والكتابة super_admin فقط. 🟡
- **`is_admin()`** نفسها بتقرأ من `admins` table بس (مش `profiles.role`) — كويس. لكن **في policies كتير بتثق في `profiles.role`** (زي `course_files`/`course_videos` INSERT/UPDATE `with_check`) — لو أي مسار يقدر يعدّل `profiles.role` (مثلًا عبر `assign_user_role` RPC أو bug في trigger depth) بيبقى escalation. الـ trigger هو الخط الدفاعي الوحيد.

## 7) الغرفة السرية 🟡

`[مؤكد]`

- **`secret_room_quiz_answers`**: RLS admin-only (`is_admin`) — ✅ منطقياً محمي. **لكن الـ grants الكاملة لـ anon/authenticated موجودة فعلاً** (عكس ماMigration 71 توصف) — RLS هو الحاجز الوحيد.
- **`secret_room_content`**: SELECT `true` لأي authenticated (×2 policies متكررة) + policy مقيدة بـ `is_active`/`visible_only_to`. الـ fallback جوّا `submit_secret_room_quiz` بيقرأ `content_data->>'quiz_correct_answer'` للصفوف غير المُرحّلة.
- **`secret_room_codes`**: `Allow all actions for admins` = `true` لأي authenticated 🔴 (مذكور فوق).
- **`content_data ? 'quiz_correct_answer'`**: `still_has_answer=0, total=0` — الجدول فاضي حاليًا،means مفيش content اتعمله backfill لسه (أو مفيش quizzes).
- **`submit_secret_room_quiz` — ثغرة مؤكدة 🔴🔴**: الدالة بترجّع `'correct_answer'` في الـ response **حتى لما الإجابة غلط**. أي طالب يقدر:
  1. ي-submit إجابة عشوائية → ياخد `correct_answer` في الرد
  2. يعيد submit بالإجابة الصح → ياخد النقاط
  
  الـ replay guard بيمنع التكرار **بعد** إجابة صحيحة بس، فالمحاولة الغلط مسموحة بلا حد. `[مؤكد من pg_get_functiondef الحية — مطابقة للملف]`

## 8) SECURITY DEFINER Functions 🔴

`[مؤكد]` **193 دالة** SECDEF في public:

- **192 قابلة للتنفيذ بـ `anon`** (proacl PUBLIC execute — default).
- **65 بدون `search_path`** → عرضة لـ search_path hijacking.
- **136 دالة** مفيهاش `auth.uid()` في النص وanon يقدر ينفذها (قائمة كاملة في الـ appendix). ده فلتر اسمي — اللي يتأكد خطورته الحقيقية هو غياب check جوّا جسم الدالة.

### دوال حرجة — الكود الفعلي

- **`is_admin(uuid)`**: بتقرأ `admins` بس، `search_path` مظبوط. ✅ آمنة منطقياً (بس هي information disclosure لوحدها — أي حد يسأل "هل uuid X أدمن؟").
- **`assign_user_role(uuid,text)`**: فيها check `auth.uid()` في `admins` + حماية super admin hardcoded. ✅
- **`admin_ban_student(uuid,text,text,int)`**: بتتأكد إن `auth.uid()` موجود في `admins` بأدوار مسموحة. ✅
- **`decrypt_sensitive_data(text,text)`**: 🔴 **anon ينفّذها**، بتقبل `p_key` من المتصل أو `app.encryption_key` من الـ config — أي حد معاه ciphertext يقدر يفكّه (مثلًا من `admin_notes_encrypted` لو قدر يقراه).

### دوال من غير `auth.uid()` في النص تستحق مراجعة فورية (أخطرها بالاسم)

```
accept_admin_invitation, admin_lift_ban, create_admin_invitation,
enable_2fa(p_user_id), disable_2fa(p_user_id), unban_student(p_student_id),
get_secret_room_password, set_secret_room_password(p_password),
get_decrypted_note, store_encrypted_note, get_platform_analytics,
get_all_banned_students, generate_lecture_codes, get_lecture_codes_admin,
get_lecture_codes_by_custom_id, validate_lecture_code_with_attempts
  (بياخد p_correct_code كـ parameter — المتصل بيدّي الإجابة الصح!),
send_bulk_notification, notify_all_active_students,
create_student_profile, professional_signin(email,password,ip),
authenticate_user(email,password), encrypt/decrypt_sensitive_data,
can_manage_table, has_admin_permission, check_content_access,
check_student_ban_status, is_2fa_verification_needed...
```

> `validate_lecture_code_with_attempts(p_student_id, p_lecture_id, p_entered_code, p_correct_code, ...)` — لو مفيش check داخلي، المتصل بيحدد الإجابة الصحيحة بنفسه. **يحتاج فحص جسم الدالة فوراً.**

## 9) Migration 71 — مطبّقة جزئياً ⚠️

`[مؤكد]`

| العنصر | الحالة |
|--------|--------|
| `submit_secret_room_quiz(uuid,text)` | ✅ موجودة — **الجسم مطابق حرفياً** لـ `migrations_manual/71_secret_room_quiz_rpc.sql` (diff بالمقارنة النصية) |
| `admin_publish_secret_room_quiz(text,text,jsonb,text,int,text)` | ✅ موجودة — مطابقة |
| `admin_issue_certificate` | ❌ **مش موجودة** |
| `public.issued_certificates` | ❌ **الجدول مش موجود** (`to_regclass` = null) |

يعني جزء الـ certificates (لو كان مفروض في نفس الـ migration أو migration لاحقة) **مش متطبّق** — أو متخطّى عمداً. كمان ملاحظة: الـ migration بتقول `GRANT EXECUTE ... TO authenticated` بس الـ live proacl فيه `anon=X` كمان (PUBLIC default) — الدوال نفسها بتعمل check `auth.uid()` فالمخاطرة محدودة، لكن المبدأ مكسور.

## 10) تكرار الـ Policies 🔴

`[مؤكد]` الـ policies متراكمة من migrations متعددة:

- `profiles`: ~10 SELECT policies متداخلة (`true` × 5+) — صيانة كابوس.
- `news`: 3 SELECT policies شبه مكررة.
- `secret_room_content`: policy `true` للمحتوى "المقيد" بيُلغي فعلياً الـ `visible_only_to` gate (لأن PERMISSIVE policies بتتجمع بـ OR).
- `courses`: policies بنفس المعنى من أسماء مختلفة (`Admins can delete` + `Only admins can delete`).

---

## التوصيات (بالأولوية)

1. **فوري:** شيل `correct_answer` من response بتاع `submit_secret_room_quiz` (أو ارجعه بعد المحاولة الصحيحة بس) — ثغرة مؤكدة تسمح بغش مضمون.
2. **فوري:** `REVOKE` الـ policies الـ `true` على `quiz_results`, `signed_url_tokens`, `admin_sessions`, `access_code_verifications`, `api_rate_limits`, `course_files`, `course_videos`, `summaries`, `secret_room_codes`, `platform_stats`, `courses(DELETE)`.
3. **فوري:** الـ 23 views → `security_invoker=on` أو تحويلها لـ RPCs بصلاحيات محدودة.
4. **عالي:** `REVOKE ALL` من anon/authenticated على مستوى الجدول ثم re-GRANT انتقائي — متعتمدش على RLS لوحدها.
5. **عالي:** مراجعة الـ 136 دالة SECDEF بدون `auth.uid()` — خصوصاً `validate_lecture_code_with_attempts`, `decrypt_sensitive_data`, `*_2fa`, `admin_lift_ban`, `set_secret_room_password`.
6. **عالي:** حماية `points/level/streak_days` في `protect_profile_privileged_columns` (UPDATE path).
7. **متوسط:** قرار بشأن الـ 15 جدول بدون policies — إما إضافة policies أو حذف الجداول الميتة.
8. **متوسط:** استكمال أو إلغاء الجزء الناقص من migration 71 (`admin_issue_certificate`, `issued_certificates`).
9. **منظومة:** دمج الـ policies المكررة في migrations تنظيف واحدة — الـ sprawl هو سبب الـ contradictions.

---

## Appendix A — Queries المستخدمة

كلها `SELECT` على `pg_class`, `pg_namespace`, `pg_policies`, `pg_proc`, `information_schema`, `pg_trigger`, `pg_get_functiondef`. القائمة الكاملة في transcript الجلسة.

## Appendix B — دوال SECDEF بدون auth.uid() وقابلة لـ anon (136)

```
accept_admin_invitation, add_video_note, admin_lift_ban,
analyze_login_attempt, authenticate_user, auto_grade_quiz_attempt,
ban_student_for_sharing, calculate_risk_score, can_manage_table,
check_admin_session_timeout, check_and_award_badges, check_api_rate_limit(×2),
check_content_access, check_guardian_number_exists, check_lecture_access,
check_lecture_code_id_exists, check_rate_limit_database, check_session_valid,
check_student_ban_status, check_student_number_exists, check_user_access,
cleanup_expired_admin_sessions, cleanup_old_alerts, cleanup_old_notifications,
cleanup_old_rate_limits, confirm_admin_action, create_admin_invitation,
create_admin_session, create_grade_drop_alert, create_guardian_if_not_exists,
create_inactivity_alert, create_notification, create_risk_alert,
create_student_profile, create_teacher_alert, decrypt_sensitive_data,
detect_grade_anomaly, disable_2fa, enable_2fa, encrypt_sensitive_data,
end_watermark_session, enforce_critical_action_security,
enforce_single_device_login, find_glossary_terms_in_content,
generate_admin_totp_secret, generate_lecture_codes,
generate_lecture_codes_by_custom_id, generate_new_2fa_code,
generate_quiz_signature, generate_unique_code, get_admin_analytics_summary,
get_admin_role, get_all_banned_students, get_all_courses_progress,
get_all_students_for_selection, get_banned_users_list, get_course_video_stats,
get_daily_user_activity, get_decrypted_note, get_financial_dashboard_stats,
get_glossary_term_with_examples, get_lecture_codes_admin,
get_lecture_codes_by_custom_id, get_monthly_leaderboard,
get_notes_at_timestamp, get_platform_analytics, get_platform_summary,
get_quiz_detailed_results, get_recent_admin_actions, get_recent_audit_entries,
get_record_audit_log, get_risk_level, get_secret_room_password,
get_security_alerts, get_security_stats, get_shard_for_email,
get_student_course_remaining, get_student_glossary_history,
get_student_note_stats, get_student_notes, get_student_rank_info,
get_student_violations_summary, get_system_setting, get_target_audit_trail,
get_user_initial_data, get_video_engagement_report,
get_videos_with_lecture_codes, get_violation_statistics, has_admin_permission,
invalidate_admin_session, is_2fa_verification_needed, is_admin,
is_ai_user_banned, is_student_banned, is_super_admin, is_user_banned,
log_admin_action, logout_device, notify_all_active_students,
process_all_student_alerts, professional_signin, purge_old_audit_logs,
record_glossary_search, record_login_attempt, record_watermark_session,
regenerate_codes_on_content_change, register_device_fingerprint,
request_admin_action_verification, revoke_device_trust, sanitize_input,
save_quiz_progress, search_glossary_terms, search_video_notes,
send_bulk_notification, set_secret_room_password, store_encrypted_note,
toggle_note_important, toggle_note_pin, track_device_and_check_switch,
track_logout_and_check_ban, trust_device, unban_student,
update_admin_session_activity, update_content_progress,
update_leaderboard_cache, update_lecture_progress, update_student_analytics,
validate_lecture_code, validate_lecture_code_with_attempts,
verify_5digit_code, verify_critical_action_confirmation,
verify_device_fingerprint, verify_quiz_signature, verify_reauth_required,
verify_totp_code
```
