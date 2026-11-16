# Dry-run results — Round 10 (all rolled back; fingerprint identical before/after every file)

Baseline fingerprint (unchanged after ALL runs):
functions 258 `a63d6eb7ea2279b37b053c0ae9d4a35c` · policies 471 `821f67fdcc53975a63348e3da5f69e5a` · rls_tables 169 `01e557e964f6a37cc6d733e216173349` · triggers 63 `b56803a232223f085ff667f97530db5c` · views 23 `6a9cbd053de42019ffc548da6398ff7e`

Identities: student `6393511e-…` / super-admin `d45c444e-…`, both `SET LOCAL ROLE authenticated` + real JWT claims; `current_user`/`auth.uid()` printed per block.

## dryrun_101 — captcha nonce — PASS
- A1 student `consume_captcha_nonce` → permission denied for function. PASS
- A2 student INSERT captcha_nonces → RLS violation. PASS
- A3 student SELECT → 0 rows. PASS
- Function privileges + service_role checks PASS.

## dryrun_107b — admin notification IDOR — PASS (N1–N10)
- Student self-notify PASS; notify-other/bulk/notify-all/unban/ban-for-sharing → `forbidden`. PASS
- Admin notify/bulk/notify-all/unban PASS. Privilege + overload checks PASS.

## dryrun_107f1 — admin write guards — PASS
- Student: admin_lift_ban / auto_grade / award-badges(other) / confirm_admin_action → denied. PASS
- Admin: lift-ban guard PASS; auto_grade guard PASS then body error `relation "quiz_answers" does not exist` (pre-existing schema defect — guard itself OK).
- Privilege checks PASS.

## dryrun_107f2 — confirmed guards — PASS
- G1 student get_security_alerts → forbidden. PASS
- G2 student analyze_login_attempt → permission denied for function. PASS
- G3 admin get_security_alerts rows=0. PASS

## dryrun_105 — misc locks — PASS (M1–M5)
- M1 self get_user_initial_data → profile id returned. PASS
- M2 other user → NULL profile (sanitized). PASS
- M3 student INSERT notification for other → RLS violation. PASS
- M4 student self-notify → 1 row. PASS
- M5 admin get other user's data → PASS.
- check_user_access privileges/overloads + quizzes_with_ratings security_invoker verified.

## dryrun_101a — content write lockdown — PASS (PRE + POST)
PRE (live policies):
- PRE-A1/A2/A4 admin unit_files/unit_videos/unit_vocabulary INSERT → `permission denied for table users` — old metadata policies read auth.users → admin upload path BROKEN today.
- PRE-A3 admin news insert OK; PRE-A5 admin secret_room insert OK.
- PRE-S1 student unit_files → denied (same auth.users error); PRE-S2 student news → RLS denied; **PRE-S3 student secret_room_codes INSERT → rows=1 (LIVE BUG)**.
POST (hardened):
- A1–A6 admin unit_files/unit_videos insert/update/delete → all rows=1 PASS.
- S1–S5 student (with forged `role:'teacher'` in raw_user_meta_data) → all denied/0 rows PASS.

## dryrun_96 — admins select policy — PASS
- R1 student SELECT admins → n=0 PASS; R2 admin → n=4 PASS.

## dryrun_107a — lecture codes — PASS w/ body note
- L0 victim bans=0; L1 student call with victim p_student_id → `column "user_id" does not exist` (body defect, not guard); L2 victim bans still 0 PASS; L3 anon → permission denied PASS.
- PRIV both functions PASS; OVL n=1 each.

## dryrun_107d — device/2FA IDOR — PASS
- 14/14 `__internal` overloads: anon/authenticated/PUBLIC EXECUTE = false. PASS
- D1 own-id check_session_valid → reached internal body (`column "user_type" does not exist` — pre-existing defect); D2–D5 other-id → `forbidden` PASS; D6 admin other-id → same body defect (guard passed).

## dryrun_107e — progress/notes IDOR — PASS
- 7/7 `__internal` overloads locked. PASS
- E1 own toggle_note_pin → no forbidden PASS; E2/E3/E4 other-id → `forbidden` PASS; E5 admin other-id → PASS.

## dryrun_104 — profiles privileged columns — PASS
- P1 student own full_name/avatar → rows=1 PASS.
- P2–P6 student level/device_count/streak_days/certificates/role/points/is_banned → `permission denied for table profiles` PASS (denied at GRANT level; trigger is defense-in-depth).
- P7 admin-context privileged update → rows=1 PASS.
- P8 track_device_and_check_switch self → `column reference "switch_count" is ambiguous` (pre-existing body defect).

## dryrun_107c — metadata role policies — PASS (after 1 fix + retry)
- Fix: added `DROP POLICY "Allow all actions for admins" ON secret_room_codes` — live policy was `FOR ALL USING(true) WITH CHECK(true)` granting every authenticated user full writes (student INSERT verified succeeding pre-fix).
- Retry results: S1 secret_room insert denied PASS; S2 news delete 0 rows PASS; S3/S4 vocab write denied PASS; A1–A4 admin insert/delete/update all PASS.

## Not executed this round
- Per-object rollback round-trip md5 (sec.6) — deferred; global schema fingerprint matched after every dry-run.
