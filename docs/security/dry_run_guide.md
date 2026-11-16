# Dry-Run Guide — اختبار الـ migrations بدون staging

لا يوجد Docker ولا مشروع staging. البديل: كل migration لها ملف
`supabase/audit/dryrun_<name>.sql` ينفّذ الـ migration + probes هجوم +
rollback داخل معاملة واحدة — **لا يغيّر شيئاً نهائياً**.

## قاعدة التنفيذ (لمن ينفّذ)

1. قبل أي dry-run: نفّذ `SELECT current_setting('request.jwt.claims')`
   واطبع/تأكد من **project ref** المتصل — أرِني الـ ref وانتظر كلمتي.
2. خذ backup (Dashboard → Database → Backups) — مطلوب من المستخدم.
3. نفّذ ملفاً واحداً كل مرة في SQL Editor على **مشروع تجريبي أو staging**،
   وليس على الحي — إلا بإذني الصريح.
4. راقب مخرجات `RAISE NOTICE` (PASS/FAIL) و`SQLERRM`.
5. `supabase/audit/schema_fingerprint.sql` قبل وبعد — لازم يتطابق
   (إثبات إن الـ ROLLBACK نظّف كل شيء).

## الملفات

| dryrun | migration | يختبر |
|--------|-----------|-------|
| dryrun_101_captcha_nonce | 101 | nonce table/RPC + probes عامة |
| dryrun_101a_content_write_lockdown | 101a | حذف course_files مرفوض |
| dryrun_101a2_instructor_unit_writes | 101a-2 | unit writes |
| dryrun_102_access_codes_lockdown | 102 | قراءة الأكواد مرفوضة |
| dryrun_103_quiz_attempts_grade_guard | 103 | تزوير score مرفوض |
| dryrun_104_profiles_privileged_columns | 104 | points مرفوضة |
| dryrun_105_misc_locks | 105 | notification لغيرك مرفوضة |
| dryrun_105b_revoke_dangerous_privileges | 105b-1 | TRUNCATE مرفوض |
| dryrun_106a_profiles_safe_view | 106a | view آمن |
| dryrun_107a_lecture_codes_hardening | 107a | p_correct_code مُتجاهل |
| dryrun_107b_idor_admin_notifications | 107b | unban/notify IDOR |
| dryrun_107c_metadata_role_policies | 107c | metadata role مرفوض |
| dryrun_107d_idor_device_2fa | 107d | 2FA/device IDOR |
| dryrun_107e_idor_progress_notes | 107e | progress/notes IDOR |
| dryrun_94_enrollments_status_guard | 94 | active enrollment مرفوض |
| dryrun_95a_profiles_public_count_rpc | 95a | count RPC |

## ملاحظات

- كل ملف: `BEGIN; …migration… …probes… ROLLBACK;` — آمن.
- probes تستخدم أول profile كطالب عادي عبر `request.jwt.claims`.
-positive tests (مدرس/أدمن ينجحون) موثقة داخل كل migration كتعليقات —
  تتطلب uuids تجريبية؛ أضفها per-run عند الحاجة.
