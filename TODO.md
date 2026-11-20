# TODO Tracker

## P1 — QuizPlayer: no server-side attempt row during the exam

**Status:** open
**Found:** batch-2 review, 2026-11-20

`src/components/QuizPlayer.tsx` never INSERTs into `quiz_attempts` when the
exam starts. The attempt row is only created/finalized at submit time via
`submit_quiz_attempt`. Consequences vs `QuizExamPage`:

- No server-side `started_at` anchor -> the timer is purely client-side;
  a student can keep the tab open past `duration_seconds` and submit late.
- No `cheat_violations` tracking (visibility/tab-switch) reaches the DB.
- `p_attempt_id` idempotent submit has nothing to target until finish.

**Proposed fix:** on `loadQuiz()` success, look up the open attempt
(`finished_at IS NULL`) or INSERT one (same pattern as QuizExamPage's
`initAttempt`), store its id, pass it as `attemptId` in the submission
payload, and wire the same visibility-change cheat counter.

**Files:** `src/components/QuizPlayer.tsx`, maybe `src/hooks/useQuizSubmission.ts`
