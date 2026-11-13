# AuraAI — AI English Tutor

Secure, text-first (plus optional voice) Socratic English tutor for Egyptian
Thanaweya Amma students. **The student explains first; AuraAI never lectures.**
All AI judgement is grounded ONLY in teacher-authored lesson specs.

## Architecture

```
Student browser (/aura, /aura/history)
   │  supabase.functions.invoke('aura-chat' | 'aura-admin')   [verify_jwt ON]
   ▼
aura-chat edge function (service role)
   ├─ verifyUser → isBanned → aura_settings.enabled (kill switch)
   ├─ aura_user_pauses (auto-pause) → aura_ai_calls global 24h cap
   ├─ actions: start | send | verdict | transcribe
   ├─ guardLogic.ts: sanitize / injection / gibberish / leak / copy-paste
   ├─ Gemini (gemini-3-flash-preview) with key rotation
   │     keys: GEMINI_API_KEY, GENERAL_API_KEY_1..3 (hashes in exhausted_api_keys)
   └─ writes: aura_messages, aura_turn_analysis, aura_flags, aura_verdicts (via RPC)

aura-admin edge function
   └─ action generate_spec {topic, level, notes} → draft lesson + inactive badge
      (never approves; 10 generations/day/admin; same kill switch + global cap)

Admin UI: AdminDashboard → sidebar "AuraAI" (super_admin/admin only)
   lessons table · spec editor · approve/unapprove (+badge sync) · preview
   as student (/aura?lesson=<id>) · sessions · flags · pauses · analytics ·
   kill switch · generate-draft form
```

## Database objects (all additive; aura_* are ours)

| Object | Purpose |
|---|---|
| `aura_lesson_specs` | lesson content + hidden answer key; cols: is_approved, badge_id, source, reviewed_by/at, review_notes |
| `aura_sessions` | one active/awaiting_verdict session per user+lesson (unique partial index) |
| `aura_messages` | chat turns (RLS: own rows only) |
| `aura_turn_analysis` | per-turn AI analysis JSON (service role only) |
| `aura_verdicts` | final scores/feedback/badge flag (RLS: own rows) |
| `aura_settings` | single-row kill switch: enabled, global_daily_ai_calls_cap (1500), voice_enabled |
| `aura_ai_calls` | one row per Gemini attempt → global rolling-24h cost counter |
| `aura_flags` | abuse flags: spec_leak, copy_paste, injection_attempt, gibberish, rate_abuse |
| `aura_user_pauses` | auto-pause rows (5+ abuse flags/24h → 24h pause) |
| `exhausted_api_keys` | Gemini key-rotation pool (SHA-256 hashes only, 15-min TTL) |

### RPCs (all SECURITY DEFINER, editor check = active super_admin/admin)

`aura_list_lessons()` · `aura_admin_is_editor()` · `aura_admin_list_lessons()`
· `aura_admin_get_lesson(uuid)` · `aura_admin_set_lesson_approved(uuid,bool,bool)`
(3rd arg = teacher-review tick; required for `source='ai_generated'`)
· `aura_admin_list_sessions(int)` · `aura_admin_usage()`
· `aura_admin_get_settings()` · `aura_admin_set_settings(bool,int,bool)`
· `aura_admin_list_flags(text,int)` · `aura_admin_review_flag(uuid)`
· `aura_admin_list_pauses()` · `aura_admin_lift_pause(uuid)`
· `aura_admin_analytics()` · `aura_finalize_verdict(...)` (service_role only;
idempotent; awards badge+points ONLY for approved lessons, `preview` flag for drafts)

## Edge functions & actions

**aura-chat** (verify_jwt ON): `start` (lesson+persona+mode; drafts = editors only;
10 sessions/day/user; 10-min verdict cooldown per lesson) · `send` (1500 chars,
5 turns/session, 60 msgs/day, quality gates, spec-leak filter, copy detection,
injection flagging, paste_ratio advisory) · `verdict` (≥3 rounds, ≥60 words,
3 verdicts/day/lesson; ONE structured Gemini call; score/overall/unresolved/badge
decision all computed in CODE) · `transcribe` (audio ≤2MB, mime whitelist
webm/mp4/ogg/wav, 20/day/user, voice_enabled gate; transcript returned for
student editing — never stored).

**aura-admin** (verify_jwt ON): `generate_spec` (10/day/admin; strict JSON
schema validation, one retry; saves `is_approved=false, source='ai_generated'`
+ inactive badge).

## Secrets (names only — never commit values)

`GEMINI_API_KEY` · `GENERAL_API_KEY_1` · `GENERAL_API_KEY_2` · `GENERAL_API_KEY_3`
— Edge Function secrets only. Frontend never sees them.

## Limits & caps

1500 chars/msg · 5 student turns/session · 60 msgs/day/user · 10 sessions/day/user
· 3 verdicts/day/lesson · verdict needs ≥3 rounds & ≥60 words · 10-min cooldown
after verdict · 20 transcriptions/day/user · 10 AI generations/day/admin
· global 1500 AI calls/rolling-24h (configurable) · kill switch `enabled`
· auto-pause: 5+ abuse flags/24h → 24h pause · Gemini timeout 25s · model
`gemini-3-flash-preview`.

## Runbooks

**Turn AuraAI off:** Admin → AuraAI tab → uncheck ON (writes aura_settings).
Instant for all users. Voice-only off: uncheck Voice.

**Approve a lesson:** Admin → AuraAI → lessons table → ✔. For AI-generated
lessons the modal requires the "qualified teacher reviewed" tick (records
reviewed_by/at). Approving also activates the badge; unapproving deactivates it.

**Rollback migrations** (SQL in each file footer):
75 verdicts · 76 lesson list · 77 finalize-v2 · 78 admin RPCs · 79 kill-switch/
flags/review-gate · 80 seed lessons. Tags `aura-pre-<n>` mark pre-migration state.

**Rotate Gemini key:** Dashboard → Edge Functions → Secrets → update
`GEMINI_API_KEY` (or add to GENERAL_API_KEY_n pool). No redeploy needed;
exhausted keys self-heal after 15 min. Never put keys in client env.

## Known limitations

- n-gram leak/copy detection is heuristic (thresholds may need tuning).
- `paste_ratio` is client-reported advisory only (stored, never trusted).
- Analytics "top critical rules" counts wrong+critical claims per rule label
  (not full resolution tracking).
- Pause lift requires the full user UUID via `aura_admin_lift_pause(uuid)`
  (admin UI shows paused users; lift via RPC/SQL).
- Voice transcription depends on browser MediaRecorder support.
- `gemini-chat` tombstone (410) still deployed — delete it in Dashboard →
  Edge Functions (MCP has no delete tool).
