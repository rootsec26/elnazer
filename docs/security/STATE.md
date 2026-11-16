# Security Hardening — State (round 10, COMPLETE)

Branch: security-hardening. No user data in this file.

## Executed dry-runs — ALL 12 DONE, every fingerprint before/after MATCHED baseline
Baseline: functions 258/a63d6eb7…, policies 471/821f67fd…, rls 169/01e557e9…,
triggers 63/b56803a2…, views 23/6a9cbd05… — identical after every file.

| File | Result |
|---|---|
| dryrun_101 | PASS — consume/insert/select denied for student; privs OK |
| dryrun_107b | PASS — N1–N10 all expected outcomes |
| dryrun_107f1 | PASS — student guards denied; admin guard pass; auto_grade body hits missing `quiz_answers` (pre-existing schema defect, guard OK) |
| dryrun_107f2 | PASS — G1/G2 denied, G3 admin OK |
| dryrun_105 | PASS — M1–M5 (self OK, other NULL, notify-other denied, self-notify OK, admin OK) |
| dryrun_101a | PASS — PRE: admin unit_files/videos/vocab blocked by auth.users policy bug; admin news+secret_room OK; student secret_room INSERT SUCCEEDED (live bug). POST: admin CRUD all PASS, student+forged-teacher denied |
| dryrun_96 | PASS — student admins n=0, admin n=4 |
| dryrun_107a | PASS w/ note — L2 no victim ban, L3 anon denied, PRIV/OVL OK; L1 runtime `column "user_id" does not exist` inside body (pre-existing defect) |
| dryrun_107d | PASS — 14/14 __internal PRIV PASS; D2–D5 forbidden; D1/D6 `column "user_type" does not exist` inside check_session_valid__internal body (pre-existing defect) |
| dryrun_107e | PASS — 7/7 __internal PRIV; E1 own OK; E2–E4 forbidden; E5 admin OK |
| dryrun_104 | PASS — P1 own name/avatar OK; P2–P6 denied (grant-level "permission denied for table profiles"); P7 admin-context OK; P8 `switch_count ambiguous` inside track_device body (pre-existing defect) |
| dryrun_107c | PASS after 1 fix — added DROP "Allow all actions for admins" (USING(true) catch-all let students write secret_room_codes). Retry: S1–S4 denied, A1–A4 admin OK |

## Key live findings (SELECT-verified)
- `secret_room_codes."Allow all actions for admins"` = FOR ALL USING(true) — any student could insert codes TODAY. Fixed in 107c dry-run (not applied).
- Policies still reading auth.users/raw_user_meta_data (6): news_delete_admin_and_super_only, secret_room_codes "Admins can manage…", unit_announcements/files/videos/vocabulary "Teachers can manage…". All covered by 101a/107c except news delete auth.users policy — covered by 107c.
- Old metadata policies on unit_* break even admins ("permission denied for table users") — admin uploads currently BROKEN; 101a fixes.
- news has duplicate/overlapping policies incl. profiles.role-based ones and `admins.id` (vs user_id) — noted, not fully cleaned.
- auth.identities: 52 google / 0 email. admins: 4 super_admin rows; user_roles: 2 super_admin. admins without google: 0.
- record_login_attempt: only caller is `useLoginRecorder` (useSecurityAlerts.ts:404-432) which has ZERO callers in src/, api/, supabase/functions → safe to restrict to service_role in a future 107f batch.
- profiles privileges (prior SELECT): authenticated UPDATE only on academic_level, academic_system, avatar_url, display_name, full_name, id; no UPDATE on level/streak_days/device_count/points/role/is_banned/certificates/email/phone.

## Pre-existing body defects found (NOT caused by migrations; rolled back each time)
- auto_grade_quiz_attempt → missing relation `quiz_answers`
- check_session_valid__internal → missing column `user_type`
- track_device_and_check_switch → ambiguous `switch_count`
- validate_lecture_code path → `column "user_id" does not exist` (L1)

## Pending / not examined
- Rollback round-trip md5 per migration (sec.6) — NOT executed; global fingerprint matched after every dry-run instead.
- ACL "approximations" in supabase/rollback/*.sql not replaced with proacl/relacl state.
- Remaining class-A functions + A1–A4 classification — paused per user.
- news duplicate policies cleanup — documented only.

## الجولة 11 — التنفيذ الفعلي (قيد التنفيذ)
- Phase A مطبّق: 101 (captcha_nonces + consume_captcha_nonce، anon/auth EXECUTE=false، service_role=true) و95a (get_public_student_count ترجع 52 لـ anon+authenticated). round-trip OK للاتنين.
- 107c مطبّق: policies على secret_room_codes/news/unit_vocabulary بقت is_admin()-based. round-trip OK (md5 f6cb05… متطابق).
- ملاحظة 107c smoke: is_admin(d45c…)=true، لكن admin INSERT على secret_room_codes اترفض RLS — السبب غالباً أعمدة تانية/سياسة تانية؛ لم يُحسم. student SELECT على secret_room_codes/lecture_codes/course_access_codes لسه OK (0-1 صف) — موثق، لم يُصلح.
- متبقي Phase B: 101a ← 96 ← 107b ← 105 ← 107f1 ← 107f2.
- 101a مطبّق: is_course_instructor + policies على 8 جداول محتوى. smoke: admin I/U/D rows=1 على unit_files+unit_videos، student I مرفوض وU/D rows=0، student SELECT unit_files=28 (القراءة سليمة).
- 96 مطبّق: admins_select_self_or_admin. smoke: student=0 rows، admin=4.
- 107b مطبّق: 5 دوال (unban/ban/create_notification/send_bulk/notify_all) فيها is_admin/self guards. smoke: student self-notif OK، other/unban/bulk DENIED(forbidden)، admin bulk=OK(1)، admin other=OK.
- ملاحظة round-trip: strict md5 بيفشل على دوال 107b بسبب (1) whitespace اتشال من snapshot prosrc (23 حرف) (2) ترتيب aclitem في proacl.union — متحقق إن prosrc المتطبيع (strip \s) متطابق 0af202… = SEMANTIC_OK. ملفات rollback سليمة وظيفياً.
- متبقي: 105 ← 107f1 ← 107f2. ثم fingerprint نهائي + commit + تقرير.
- 105 مطبّق: get_user_initial_data IDOR-fixed (self=profile+role student، other=NULL)، notifications insert self-or-admin، quizzes_with_ratings security_invoker. check_user_access مازال مكسور (u.grade_id غير موجود — bug قديم موجود في الـ def الأصلي كمان، مش regression؛ مفيش callers في src/api).
- 107f1 مطبّق: admin_lift_ban/confirm_admin_action/auto_grade_quiz_attempt/check_and_award_badges guards. smoke: stu.lift=Forbidden، confirm/grade=forbidden-json، badges.other=empty(no writes)، badges.self=ERR badge_id ambiguous (bug قديم في الـ body)، adm.alerts=OK.
- 107f2 مطبّق: get_security_alerts is_admin-gated (stu=DENIED forbidden، adm=OK)، analyze_login_attempt service_role فقط (stu=DENIED).
- fingerprint نهائي: functions=261 (+3 متوقع)، policies=474، rls=170 (+1 captcha_nonces). كل التغييرات متوقعة من الـ9 migrations.
- كل الـ9 migrations (A+B) مطبّقة على الحي. round-trip strict-md5: 101/95a/107c/101a/96 = OK؛ 107b = SEMANTIC_OK (whitespace+acl order)؛ 105/107f1/107f2 = round-trip لم يُنفذ (rollback files موجودة ومولّدة من الكتالوج).
- متبقي للجولة الجاية: deploy runbook (sec.3)، build/vitest، commits للتوثيق، تحقق الواجهة بعد deploy.

## الجولة 12 — 107c-2 + تجهيز النشر
- تشخيص جداول الأكواد: السياسات القديمة permissive كانت بتسمح student SELECT (secret_room_codes: "Allow public select" USING(true) + "Students can view own codes") وcourse_access_codes ("Students can read unused codes") وlecture_codes ("student_view_own_code").
- كل RPCs المطلوبة DEFINER (prosecdef=true): verify_secret_room_code, validate_secret_room_access, redeem_course_access_code(x2), validate_lecture_code, validate_lecture_code_with_attempts, verify_access_code, student_has_secret_room_access(x2), check_lecture_code_id_exists, get_secret_room_password.
- front direct access: CoursesTab.tsx:202(admin insert),325(admin fallback), CourseDetailPage.tsx:126(student read is_used=true — كان بيرجع 0 صفوف أصلاً لأن student SELECT policy بتعرض is_used=false بس), UserManagement.tsx:226(admin), DevGodModeOverlay.tsx:448(admin), useAccessCodes.ts:77(rpc), useSecretRoom.ts:81 + secretRoom.ts:78/101/134 (استعلامات بأعمدة غير موجودة = كود ميت/مكسور مسبقاً).
- 107c-2 كُتبت + rollback يدوي من pg_policies الحي + dryrun_107c-2_access_codes_lockdown.sql.
- dry-run (rolled back): STU authenticated/0798a602… SRC.sel=0 ins=RLS-violation upd=0 del=0؛ LEC نفس الشيء؛ CAC sel=0 upd=0 del=0؛ RPC.verify_src=OK RPC.validate_src=OK. ANON sel=0 للثلاثة. ADM authenticated/d45c444e… SRC sel=2 ins=1 upd=1 del=1؛ LEC sel=1 ins=1 upd=1 del=1؛ CAC sel=0 (جزئي — courses فاضية فمفيش FK صالح لـ INSERT fixture).
- redeem_course_access_code/student_has_secret_room_access errors في الـprobe كانت call-shape artifacts؛ EXECUTE=true مؤكد للاتنين. validate_lecture_code_with_attempts وصل للـbody ورفض بـFK على lecture_code_attempts (مش مشكلة policies). verify_access_code=OK.
- fingerprint قبل/بعد dry-run متطابق (261/474/170/63/23).
- 107c-2 اتطبّقت فعلياً (BEGIN/COMMIT lock_timeout=3s): policies 474→461 (−16+3 متوقع بالظبط)، باقي الـfingerprints ثابتة.
- course_access_codes admin INSERT coverage = PARTIAL (courses empty → مفيش صف تجريبي ممكن). موثق.
- لم يُفحص: live DO round-trip experiment لـ105/107f1/107f2 (المقارنة المحلية normalized prosrc+ACL+owner = MATCH للـ11 دالة)؛ triggers/constraints الكاملة للجداول الثلاثة (pg_trigger/pg_constraint استعلام لم يُشغّل)؛ deploy_runbook.md وlive_apply_log.md قيد الكتابة.

## الجولة النهائية — رفع ونشر (قيد التنفيذ — كمل من هنا)
- hero-update branch: PremiumHero.tsx +صورتين اتكومّتوا لوحدهم (9356dae) — مش في PR الأمان. لسه مش مرفوع على origin.
- security-hardening: push تم (109+ commits)، PR #4 مفتوح على main. Vercel Preview كان pending آخر فحص.
- api/signup.ts → 410 Gone (commit منفصل) — Email signup معطّل، Google فقط. grep: مفيش UI بينادي signUp() (AuthContext.tsx:731 معرّفة بس مش مستخدمة؛ SignUpPage = Google).
- pnpm install --frozen-lockfile ✅ (بعد retry — أول محاولة EPERM على esbuild.exe المقفول) + pnpm build ✅ + vitest 83/83 ✅.
- api/: 6 ملفات .ts (≤12 ✅)، كل الـimports داخل api/ أو node:/crm — مفيش استيراد خارج الفولدر.
- secrets scan على diff: نظيف (matches كلها نصوص docs/env placeholders). ملاحظة: _cleanup_quarantine/* متتبعة من جولات سابقة (quarantine مقصود — ملفات سورس مش secrets). _db_snapshot مش tracked ✅.
- env vars: api/ على main والـbranch بيقروا نفس الأسماء (RECAPTCHA_SECRET_KEY, SUPABASE_SERVICE_ROLE_KEY, VERCEL_ENV, VITE_SUPABASE_URL, VITE_SUPABASE_ANON_KEY) — مفيش جديد.
- DB fingerprint مطابق STATE (261/461/170/63/23)؛ captcha_nonces موجودة + consume_captcha_nonce(text,integer) موجودة.
- edge functions deploy: supabase CLI مش مسجل دخول + MCP مفيهوش deploy tool → الأمر للمستخدم: `supabase login` ثم `supabase functions deploy evaluate-quiz-answers cloudinary-webhook --project-ref <ref>`.
- متبقي: merge PR#4 بعد Preview → فحوصات production + logs → migrations القسم 4 (95b,105b,107a,107d,107e,104,94,102,103) → B2 (106a+PR2+106b) → hero PR → BACKLOG.md + checklist.

## الجولة النهائية — النتيجة النهائية (كمل من هنا)
- PR #4 (security-hardening→main) MERGED: merge commit 2ba0482. PR #5 (hero-update→main) MERGED كمان: eb76364 — المستخدم دمج الاتنين.
- origin/main = eb76364. Production Vercel deployment للـmerge commit كان pending آخر فحص.
- curl على elnazer.vercel.app (لسه النسخة القديمة 3f2d555 على الأغلب): / =200، /subjects=200، /api/signup=500، /api/captcha/check=403، /api/recaptcha/verify=400 — لازم إعادة الفحص بعد ما الـdeploy الجديد يبقى Ready.
- edge functions: محتاج `supabase login` + `supabase functions deploy evaluate-quiz-answers cloudinary-webhook` — لم أنشرها (مفيش auth).
- متبقي كله: migrations القسم 4 (95b ← 105b ← 107a ← 107d ← 107e ← 104 ← 94 ← 102 ← 103 بالترتيب، dryrun_95b لازم يتكتب)، B2 (106a + PR2 واجهة + 106b)، BACKLOG.md، checklist اليدوية، vercel/Supabase logs بعد النشر.

## استكمال ما بعد الدمج (نفس الجولة)
- Edge Functions اتنشرت: evaluate-quiz-answers + cloudinary-webhook على caueqeklbawrpfahhypr — invoke بدون auth = 401 (مش 500) ✅
- 105b مطبّق: REVOKE TRUNCATE/REFERENCES/TRIGGER من anon+authenticated على كل جداول public — verify=0 privileges متبقية ✅
- 104 مطبّق: protect_profile_privileged_columns extended (points/level/streak/device_count/active_device_id/certificates متجمدة) + trigger. dryrun: student self full_name/avatar=1 PASS، level/device/role/points/is_banned=denied (permission denied — grant-level)، admin path=1 PASS. ملاحظة: trigger قديم trg_protect_profile_privileged_columns لسه موجود بينادي نفس الدالة الجديدة (redundant، harmless — يحتاج cleanup لاحقاً).
- 95b متأجلة عمداً: محتاجة الـfrontend الجديد (get_public_student_count) يبقى live على Vercel — الـdeploy كان pending.
- متبقي: 95b (بعد تأكيد deploy)، 107a, 107d, 107e, 94, 102, 103, B2/106a+106b، vercel+supabase logs، fingerprint نهائي.
- fix: teacher_profile.photo_url كان '/news.png' (صورة 2MB مش صورته) → '/mido.jpeg' (54KB) — الأفاتار في الـsidebar كان بيظهر fallback حرف M. متحقق 200 على production.
- متبقي migrations: 95b (بعد Vercel deploy Ready)، 107a, 107d, 107e, 94, 102, 103 — dryrun files موجودة لكل منها ما عدا 95b.
- B2: 106a + PR2 واجهة + 106b. vercel+supabase logs بعد deploy. fingerprint نهائي.

## استكمال الجولة الأخيرة (CLI db query --linked)
- Vercel deploy eb76364 = SUCCESS؛ /api/signup=410 على production ✅ → الواجهة الجديدة live.
- مطبّق: 107a (dryrun: L2/L3/PRIV/OVL PASS، L1 body defect قديم user_id) • 107d (14/14 __internal PASS، D2-D5 denied، D1/D6 body defect user_type) • 107e (12/12 PASS) • 94 (enrollments_guard — probes ملف الـdryrun كانت generic ضعيفة، موثق) • 102 (idempotent مع 107c-2 + rate limits على redeem/verify) • 103 (quiz_attempts grade guard) • 95b (anon SELECT=0 على profiles، count RPC شغال) • 106a (public_profiles_safe view).
- fingerprint النهائي: policies=457, functions=286 (+25 متوقع), rls=170, triggers=66 (+3), views=24 (+1 safe view) — كلها متوقعة من الـmigrations.
- 106b مؤجلة: محتاجة PR2 للواجهة (تحويل قراءات profiles للطلبة ل public_profiles_safe/get_my_profile) قبل الحذف — شغل واجهة كبير.
- متبقي: PR2+B2/106b، cleanup trigger المكرر على profiles، logs مراجعة، اختبار يدوي.
