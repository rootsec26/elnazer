-- TEST (rolled back): submit_quiz_attempt p_attempt_id path.
-- Seeds quiz + question + open attempt inside a transaction that is
-- ROLLED BACK — nothing persists. Results collected in a temp table
-- so the CLI's last-result-set output shows everything.
BEGIN;

-- Seed as postgres (bypasses RLS)
INSERT INTO public.quizzes (id, title) VALUES
  ('11111111-1111-1111-1111-111111111111', '__rpc_test__');
INSERT INTO public.quiz_questions (id, quiz_id, question_text, options, correct_option, points, order_index)
VALUES ('33333333-3333-3333-3333-333333333333',
        '11111111-1111-1111-1111-111111111111',
        '__test_q__', ARRAY['a','b']::text[], '0', 1, 1);
INSERT INTO public.quiz_attempts (id, quiz_id, user_id, status, started_at, cheat_violations)
VALUES ('22222222-2222-2222-2222-222222222222',
        '11111111-1111-1111-1111-111111111111',
        '8c19b244-d8df-4fd4-a0f7-66928a148f52',
        'in_progress', now(), 0);

SET LOCAL ROLE authenticated;
SET LOCAL request.jwt.claims = '{"sub":"8c19b244-d8df-4fd4-a0f7-66928a148f52","role":"authenticated"}';

CREATE TEMP TABLE _t (k text, v jsonb);

-- CALL 1: finish the open attempt (correct answer -> score 1)
INSERT INTO _t
SELECT 'call_1', public.submit_quiz_attempt(
  '11111111-1111-1111-1111-111111111111'::uuid,
  '[{"question_id":"33333333-3333-3333-3333-333333333333","selected_option":0}]'::jsonb,
  NULL, NULL, NULL, 0,
  '22222222-2222-2222-2222-222222222222'::uuid
);

-- CALL 2: identical replay -> must return already_saved, no new row
INSERT INTO _t
SELECT 'call_2_replay', public.submit_quiz_attempt(
  '11111111-1111-1111-1111-111111111111'::uuid,
  '[]'::jsonb,
  NULL, NULL, NULL, 0,
  '22222222-2222-2222-2222-222222222222'::uuid
);

-- CALL 3: legacy path (p_attempt_id NULL) after finish -> retake row
INSERT INTO _t
SELECT 'call_3_legacy_retake', public.submit_quiz_attempt(
  '11111111-1111-1111-1111-111111111111'::uuid,
  '[{"question_id":"33333333-3333-3333-3333-333333333333","selected_option":1}]'::jsonb,
  NULL, NULL, NULL, 0, NULL
);

INSERT INTO _t
SELECT 'attempt_rows_total', to_jsonb(count(*))
FROM public.quiz_attempts
WHERE quiz_id = '11111111-1111-1111-1111-111111111111'
  AND user_id = '8c19b244-d8df-4fd4-a0f7-66928a148f52';

SELECT * FROM _t ORDER BY k;

ROLLBACK;
