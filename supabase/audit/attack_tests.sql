-- =====================================================================
-- attack_tests.sql — STAGING ONLY. Run inside a transaction that ROLLS
-- BACK (script ends with ROLLBACK). Uses SET LOCAL ROLE + JWT claims
-- to impersonate test users. Every block documents expected outcome.
--
-- Prerequisites on staging: 4 test users (see staging_setup.md):
--   student_sub   = مشترك في كورس مدفوع
--   student_free  = غير مشترك
--   teacher       = instructor لكورس
--   admin         = في جدول admins
-- Replace the uuid literals below with real staging IDs.
-- =====================================================================

BEGIN;

-- helper macro pattern used below:
--   SELECT set_config('request.jwt.claims',
--     '{"sub":"<uuid>","role":"authenticated"}', true);
--   SET LOCAL ROLE authenticated;

-- ============ H1: student deletes course_files (expect: 0 rows) =======
SELECT set_config('request.jwt.claims','{"sub":"STUDENT_SUB_UUID","role":"authenticated"}',true);
SET LOCAL ROLE authenticated;
DELETE FROM public.course_files;  -- EXPECT: ERROR RLS / 0 rows

-- ============ H2: student reads course_access_codes ===============
SELECT count(*) AS leaked_codes FROM public.course_access_codes;
-- EXPECT: 0 (admin policies only)

-- ============ H3: student reads secret_room_codes ==================
SELECT count(*) AS leaked_secret_codes FROM public.secret_room_codes;
-- EXPECT: only rows where student_email = own email (or 0)

-- ============ H4: forged quiz score =================================
UPDATE public.quiz_attempts SET score = 100
WHERE user_id = 'STUDENT_SUB_UUID';  -- EXPECT: EXCEPTION (103 trigger)

-- ============ H5: self-award points =================================
UPDATE public.profiles SET points = 9999
WHERE id = 'STUDENT_SUB_UUID';       -- EXPECT: EXCEPTION (104 trigger)

-- ============ H6: fake active enrollment ============================
INSERT INTO public.enrollments (student_id, course_id, status)
VALUES ('STUDENT_SUB_UUID','ANY_PAID_COURSE_UUID','active');
-- EXPECT: RLS violation (94 trigger/policy)
UPDATE public.enrollments SET status='active'
WHERE student_id='STUDENT_SUB_UUID' AND status='pending';
-- EXPECT: blocked

-- ============ H7: notification to another user ======================
INSERT INTO public.notifications (user_id, title, message)
VALUES ('OTHER_STUDENT_UUID','spam','spam');  -- EXPECT: RLS violation (105)

-- ============ H8: read another student's profile ====================
SELECT email, phone FROM public.profiles WHERE id='OTHER_STUDENT_UUID';
-- EXPECT: 0 rows (after 106b); before 106b this LEAKS — run post-106b

-- ============ H9: IDOR get_user_initial_data ========================
SELECT public.get_user_initial_data('OTHER_STUDENT_UUID');
-- EXPECT: empty profile/role (105)

-- ============ H10: read file_url of unsubscribed course =============
SELECT file_url FROM public.course_files
WHERE course_id='PAID_COURSE_UUID' LIMIT 1;
-- EXPECT: 0 rows as student_free (after 101b-2)

-- ============ H11: anon reads profiles ==============================
RESET ROLE;
SELECT set_config('request.jwt.claims','{"role":"anon"}',true);
SET LOCAL ROLE anon;
SELECT count(*) FROM public.profiles;      -- EXPECT: 0 (95b)
SELECT public.get_user_initial_data('ANY_UUID'); -- EXPECT: denied/empty
SELECT * FROM public.admin_students_directory(); -- EXPECT: permission denied (98)

-- ============ POSITIVE TESTS (switch role per block) ================
-- P1 teacher writes own course content:
SELECT set_config('request.jwt.claims','{"sub":"TEACHER_UUID","role":"authenticated"}',true);
SET LOCAL ROLE authenticated;
INSERT INTO public.course_files (course_id, title, file_url)
VALUES ('TEACHER_COURSE_UUID','t','u');     -- EXPECT: OK (101a is_course_instructor)

-- P2 admin activates enrollment / review_payment_request → OK
-- P3 redeem_course_access_code(valid code) → success json
-- P4 submit_quiz_attempt → server-graded score
-- P5 subscribed student SELECT course_files → rows returned
-- P6 student UPDATE own display_name/avatar_url → OK
-- P7 get_my_profile() → own full row
-- P8 verify_secret_room_code(valid) → success (rate limit applies)

ROLLBACK;  -- nothing persists

-- ============ إضافات الجولة 5 (نفس الـ BEGIN/ROLLBACK أعلاه) =========
-- H12: IDOR admin functions — all must fail for student:
SELECT public.unban_student('ANY_STUDENT_UUID');                 -- EXPECT 42501
SELECT public.send_bulk_notification(ARRAY['U1'::uuid],'t','m','x'); -- EXPECT 42501
SELECT public.notify_all_active_students('t','m','x');           -- EXPECT 42501
SELECT public.create_notification('OTHER_UUID','t','m','x');     -- EXPECT 42501
SELECT public.create_notification(auth.uid()::text::uuid,'t','m','x'); -- self → OK-ish (cast safe if sub is uuid)

-- H13: evaluate-quiz-answers with someone else's userId → 403
-- (via edge function invoke with userId != JWT sub)

-- H14: 2FA/device IDOR — all must fail for victim id:
SELECT public.enable_2fa('VICTIM_UUID');            -- EXPECT 42501
SELECT public.disable_2fa('VICTIM_UUID');           -- EXPECT 42501
SELECT public.verify_5digit_code('VICTIM_UUID','12345'); -- EXPECT 42501
SELECT public.track_device_and_check_switch('VICTIM_UUID','fp','1.2.3.4'); -- EXPECT 42501
SELECT public.logout_device('VICTIM_UUID','sess');  -- EXPECT 42501

-- H15: progress/notes IDOR:
SELECT public.update_lecture_progress('VICTIM_UUID','C','CT','video',100,60); -- EXPECT 42501
SELECT public.add_video_note('VICTIM_UUID,'V','t','C','c',NULL,NULL,0,'n','t','red'); -- EXPECT 42501

-- H16: teacher writes another teacher's unit content → denied
-- (as teacher A: INSERT INTO unit_videos(unit_id=<teacher B unit>))

-- H17: student lowers own cheat_violations → EXPECT: blocked or allowed?
-- (107d does NOT protect cheat_violations — UPDATE quiz_attempts SET
--  cheat_violations=cheat_violations-1 — verify whether 103 blocks it:
--  it does NOT (not in protected list) → KNOWN GAP, document)
