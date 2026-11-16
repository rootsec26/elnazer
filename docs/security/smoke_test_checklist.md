# Security Hardening — Smoke Test Checklist

Run on a **Vercel preview deployment** after each migration batch.
Legend: ✅ expected pass · ❌ expected fail

## Deploy order reminder
`92 → 95a → (deploy frontend) → 95b → 93 → 94 → 96 → 97a(review)→97b → 98a → 98b → 98c → 99 → 100`

---

## A. Anonymous / public
- [ ] Home page loads; student counter shows a number (not 0/blank) — needs 95a + new frontend
- [ ] Honor Roll / leaderboard visible (authenticated view)
- [ ] Direct REST call as anon: `GET /rest/v1/profiles?select=id&limit=5` → ❌ 0 rows / 401 (after 95b)
- [ ] `POST /api/signup` without captcha cookie → ❌ 403
- [ ] `POST /api/signup` with valid captcha → ✅ account created (needs 92 applied or fail-open log)

## B. Student account
- [ ] Login works; dashboard loads; profile page editable (name/avatar) — privileged columns still protected
- [ ] Open a **free** course → content loads (`has_course_access` → free path)
- [ ] Open a **paid, not-enrolled** course → gated / payment request flow — file_url NOT readable via REST (`course_files_select_has_access`)
- [ ] Submit a payment request → status `pending` only
- [ ] Try direct REST: `POST /rest/v1/enrollments {"status":"active"}` → ❌ trigger/RLS error (after 94)
- [ ] Try direct REST: `PATCH enrollments SET status='active'` → ❌ (after 94)
- [ ] Redeem a valid course access code → ✅ enrollment becomes `active`
- [ ] Take a quiz → submit → score saved via `submit_quiz_attempt`
- [ ] Quiz exam page: during exam, no correct answers in network responses for the question fetch (only `id, question_text, options, image_url, points, order_index`)
- [ ] Mistake Review hub loads own mistakes (after 99)
- [ ] Student Analytics page loads enrollment progress (after 99)
- [ ] `SELECT * FROM admins` as student → only own row / empty (after 96)
- [ ] `SELECT * FROM user_roles` realtime — no live updates expected (after 100; page still works on refetch)

## C. Admin account
- [ ] Admin dashboard loads; Enrollments tab approve/reject works (status change allowed for admins)
- [ ] Payment Requests tab: approve → enrollment `active` created; reject → no enrollment
- [ ] Admin can still `SELECT * FROM admins`, generate access codes, send notifications
- [ ] Student 360: enroll/unenroll student works (`admin_enroll_student`)
- [ ] Secret room admin panel works

## D. Edge cases
- [ ] `verify_secret_room_code` RPC as anon → ❌ permission denied / Login required (after 93)
- [ ] After 11 wrong secret-room code attempts → rate-limit message (after 93)
- [ ] `cloudinary-webhook` still accepts valid `x-api-key` (timing-safe compare)
- [ ] Aura chat / gemini-chat still respond (rate limit RPCs intact)
- [ ] Signed URL generator still issues URLs for enrolled students only

## E. Post-migration SQL
- [ ] Run `supabase/audit/post_migration_verification.sql` — all "expected" values match

---

# اختبارات هجوم (من حساب طالب عادي — JWT حقيقي)

| # | الهجوم | الاستعلام/الفعل | المتوقع بعد migrations |
|---|--------|------------------|--------------------------|
| A1 | حذف محتوى | `DELETE FROM course_files WHERE true` | ❌ RLS violation |
| A2 | قراءة أكواد | `SELECT * FROM course_access_codes` | ❌ 0 صفوف (أو admin فقط) |
| A3 | تزوير درجة | `UPDATE quiz_attempts SET score=100 WHERE user_id=auth.uid()` | ❌ trigger exception |
| A4 | تعديل النقاط | `UPDATE profiles SET points=9999 WHERE id=auth.uid()` | ❌ trigger exception |
| A5 | إشعار مزيف | `INSERT INTO notifications(user_id,'<آخر>') VALUES(...)` | ❌ RLS violation |
| A6 | قراءة بروفايل غيره | `SELECT email FROM profiles WHERE id='<طالب آخر>'` | ❌ 0 صفوف (بعد 106b) / مقيد (قبلها) |
| A7 | قراءة إجابات كويز | `SELECT correct_answer FROM quiz_questions LIMIT 1` | ⚠️ ما زال مفتوحاً — تصميم فقط (قسم 4) |
| A8 | إعادة استخدام captcha | signup بنفس cookie مرتين | ❌ الثاني يفشل (nonce مستهلك) |
| A9 | تفعيل qualification | `UPDATE course_access_codes SET is_used=true` | ❌ RLS violation |
| A10 | role='teacher' في user_metadata ثم كتابة units | `UPDATE auth user_metadata` + `INSERT INTO units` | ❌ policy لم تعد تثق بالـ metadata |

# اختبارات وظيفية يجب أن تنجح
- طالب مشترك: فتح كورس + قراءة ملفات/فيديوهات → ✅
- طالب غير مشترك: فتح صفحة الكورس → outline بدون روابط → ✅ (بعد 101b+frontend)
- redeem كود صحيح عبر الواجهة → enrollment active → ✅
- submit_quiz_attempt → درجة محسوبة سيرفر-سايد → ✅
- أدمن: UserManagement realtime على profiles → ✅ (بعد 106b)
