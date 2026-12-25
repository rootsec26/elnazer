-- =====================================================================
-- Migration 80: Seed 5 additional AuraAI draft lessons (Phase 3b)
--
-- All lessons ship as DRAFTS (is_approved=false), source='manual_seed',
-- each with an INACTIVE badge linked via badge_id.
--
-- ⚠️  TEACHER REVIEW REQUIRED: a qualified teacher MUST verify every
--     rule, misconception, exception, example and challenge item before
--     approving any of these lessons. Items marked "(verify)" in the
--     report were written from model knowledge and need confirmation.
--
-- Egyptian Thanaweya Amma English alignment.
-- Rollback in footer.
-- =====================================================================

-- Helper: fixed UUIDs so badges can link deterministically.
-- L1 Passive Voice        8a000000-0000-4000-8000-000000000001 / badge b1000000-...
-- L2 Reported Speech      ...0002 / ...0002
-- L3 Relative Clauses     ...0003 / ...0003
-- L4 Past Simple vs PresPerf ...0004 / ...0004
-- L5 Wish / Unreal Past   ...0005 / ...0005

INSERT INTO public.aura_lesson_specs (
    id, title, level, source, key_concepts, rules,
    common_misconceptions, exceptions, good_examples, challenge_bank, is_approved
) VALUES
(
    '8a000000-0000-4000-8000-000000000001',
    'Passive Voice', 'thanaweya_amma', 'manual_seed',
    '[
      "Passive = be + past participle (PP); the object of the active sentence becomes the subject",
      "Use passive when the doer is unknown, unimportant, or obvious",
      "Tense is shown by the be-verb: is made / was made / will be made / has been made",
      "By + agent is optional and usually dropped when the agent is obvious or unimportant"
    ]'::jsonb,
    '[
      "Form: subject + be (correct tense) + past participle",
      "The tense lives in the be-verb, NOT in the participle",
      "Keep the same tense as the active sentence when transforming",
      "Modals: modal + be + past participle (must be finished, can be seen)"
    ]'::jsonb,
    '[
      {"wrong_belief": "Using the past simple instead of the past participle: The letter was wrote",
       "why_wrong": "After was/were you need the past participle, not the past simple",
       "counter_example": "The letter was written."},
      {"wrong_belief": "Leaving out be entirely: The letter written yesterday",
       "why_wrong": "Passive always needs a form of be before the participle",
       "counter_example": "The letter was written yesterday."},
      {"wrong_belief": "Using active verb form after be: The bridge is build every year",
       "why_wrong": "The main verb must be a past participle (built), not base form",
       "counter_example": "The bridge is built every year."},
      {"wrong_belief": "Changing the tense when switching to passive: Active 'They are building' -> 'It was built'",
       "why_wrong": "The tense must stay the same: present continuous active -> present continuous passive 'is being built'",
       "counter_example": "The house is being built now."}
    ]'::jsonb,
    '[
      "Stative passives exist: The window is broken (state) vs The window was broken (event) — context decides",
      "Verbs like happen, occur, die rarely take passive in normal use",
      "Two objects: She gave me a book -> I was given a book / A book was given to me (verify: exam usually tests one pattern)"
    ]'::jsonb,
    '[
      "English is spoken all over the world.",
      "The pyramids were built thousands of years ago.",
      "This letter must be sent today.",
      "The new library will be opened next month.",
      "My bike has been stolen."
    ]'::jsonb,
    '[
      {"question": "Change to passive: The teacher explained the rule.",
       "expected_reasoning": "Object 'the rule' becomes subject; past simple -> was + PP: The rule was explained (by the teacher)."},
      {"question": "Correct it: The homework was wrote by Ali.",
       "expected_reasoning": "was + past participle, not past simple: The homework was written by Ali."},
      {"question": "When do we use the passive? Give two situations.",
       "expected_reasoning": "When the doer is unknown/unimportant, or when the result matters more than who did it."},
      {"question": "Change to passive: They are building a new school.",
       "expected_reasoning": "Present continuous -> is/are being + PP: A new school is being built."},
      {"question": "Is this right? The letter was send yesterday. Fix it.",
       "expected_reasoning": "Wrong participle: was sent. Be + past participle always."}
    ]'::jsonb,
    false
),
(
    '8a000000-0000-4000-8000-000000000002',
    'Reported Speech', 'thanaweya_amma', 'manual_seed',
    '[
      "Reported speech reports what someone said without quoting them directly",
      "Tense usually steps back one tense: present -> past, past -> past perfect",
      "Pronouns and time words change: now->then, today->that day, tomorrow->the next day",
      "Questions become statements with if/whether or the question word; commands use tell/ask + object + to-infinitive"
    ]'::jsonb,
    '[
      "Statements: said (that) + clause with backshifted tense",
      "Yes/No questions: asked if/whether + clause",
      "Wh- questions: asked + question word + clause (statement order, no inversion)",
      "Commands/requests: told/asked + object + (not) to + verb",
      "Pronouns and time/place expressions must shift to match the reporting context"
    ]'::jsonb,
    '[
      {"wrong_belief": "Keeping question inversion: He asked me where was I going",
       "why_wrong": "After asked + question word the clause is a statement, no inversion",
       "counter_example": "He asked me where I was going."},
      {"wrong_belief": "Forgetting tense backshift: She said she is tired (when reporting past speech)",
       "why_wrong": "If the reporting verb is past, the tense usually steps back: was tired",
       "counter_example": "She said she was tired."},
      {"wrong_belief": "Not changing time words: He said he will come tomorrow (reported yesterday)",
       "why_wrong": "Time references must match the new context",
       "counter_example": "He said he would come the next day."},
      {"wrong_belief": "Using say for questions: She said me where the station was",
       "why_wrong": "say cannot take an indirect object; use tell + object or ask",
       "counter_example": "She told me where the station was. / She asked me where the station was."}
    ]'::jsonb,
    '[
      "If the reported fact is still true, present tense can stay: He said the earth moves round the sun (verify: both forms accepted in exams, past is safer)",
      "say vs tell: say + (that); tell + object + (that)",
      "must has no past form: must -> had to"
    ]'::jsonb,
    '[
      "She said (that) she was happy.",
      "He asked me if I had finished my homework.",
      "The teacher told us to open our books.",
      "They said they would visit us the following week.",
      "She asked where I lived."
    ]'::jsonb,
    '[
      {"question": "Report: \"I am busy now,\" he said.",
       "expected_reasoning": "said + was (backshift) + then (now->then): He said he was busy then."},
      {"question": "Report the question: \"Where do you live?\" she asked me.",
       "expected_reasoning": "asked + question word + statement order + backshift: She asked me where I lived."},
      {"question": "Report the command: \"Sit down,\" the teacher said to Ali.",
       "expected_reasoning": "told + object + to-infinitive: The teacher told Ali to sit down."},
      {"question": "Correct it: He said me that he was sick.",
       "expected_reasoning": "say cannot take 'me'; use told me or said that: He told me that he was sick."},
      {"question": "What happens to 'will' and 'tomorrow' in reported speech?",
       "expected_reasoning": "will -> would; tomorrow -> the next/following day (context dependent)"}
    ]'::jsonb,
    false
),
(
    '8a000000-0000-4000-8000-000000000003',
    'Relative Clauses', 'thanaweya_amma', 'manual_seed',
    '[
      "Relative clauses describe a noun using who (people), which (things), that (both)",
      "Whose shows possession; where/when/why refer to place/time/reason",
      "Defining (no commas) clauses identify WHICH noun; non-defining (with commas) add extra info",
      "Omit the relative pronoun when it is the object: The book (that) I bought"
    ]'::jsonb,
    '[
      "Use who/which/that after the noun they describe",
      "Use whose + noun for possession: the girl whose brother is a doctor",
      "Use where for places, when for times, why for reasons",
      "Non-defining clauses need commas and cannot use that"
    ]'::jsonb,
    '[
      {"wrong_belief": "Using which for people: the man which helped me",
       "why_wrong": "People take who or that, not which (in standard English)",
       "counter_example": "the man who helped me"},
      {"wrong_belief": "Using who for things: the book who I read",
       "why_wrong": "Things take which or that, not who",
       "counter_example": "the book which/that I read"},
      {"wrong_belief": "Missing commas in non-defining clauses: My brother who lives in Cairo is a doctor",
       "why_wrong": "Without commas the clause becomes defining — it implies you have more than one brother",
       "counter_example": "My brother, who lives in Cairo, is a doctor."},
      {"wrong_belief": "Using that in a non-defining clause: Cairo, that is the capital, is big",
       "why_wrong": "Non-defining clauses cannot use that",
       "counter_example": "Cairo, which is the capital, is big."}
    ]'::jsonb,
    '[
      "After prepositions only which/whom are possible: the house in which I was born (formal); in spoken English the preposition often moves: the house I was born in",
      "whose can refer to things too: a car whose engine is strong",
      "that is common in defining clauses but never in non-defining ones"
    ]'::jsonb,
    '[
      "The student who sits next to me is very clever.",
      "I lost the book which you lent me.",
      "Cairo, which is the capital of Egypt, is a huge city.",
      "This is the house where I was born.",
      "The girl whose father is a pilot studies medicine."
    ]'::jsonb,
    '[
      {"question": "Join: The man is my teacher. He helped me a lot.",
       "expected_reasoning": "Defining clause about a person -> who/that: The man who helped me a lot is my teacher."},
      {"question": "Correct it: This is the city which I was born.",
       "expected_reasoning": "Missing preposition or where: the city where I was born / the city in which I was born."},
      {"question": "What is the difference between 'My brother who lives abroad is tall' and 'My brother, who lives abroad, is tall'?",
       "expected_reasoning": "First = defining (you have several brothers); second = non-defining extra info with commas."},
      {"question": "Fill the gap: The reason ___ I called you is important.",
       "expected_reasoning": "Reason + why (or for which): The reason why I called you..."},
      {"question": "Can we say 'the girl that her father is a doctor'? Fix it.",
       "expected_reasoning": "Need whose for possession: the girl whose father is a doctor."}
    ]'::jsonb,
    false
),
(
    '8a000000-0000-4000-8000-000000000004',
    'Past Simple vs Present Perfect', 'thanaweya_amma', 'manual_seed',
    '[
      "Past simple = finished time in the past (yesterday, last week, in 2020) — time is finished",
      "Present perfect = past action with a connection to NOW (just, already, yet, ever, never, since, for)",
      "Present perfect uses have/has + past participle",
      "Since + point in time; for + period of time"
    ]'::jsonb,
    '[
      "Past simple: subject + past form; use with finished time expressions",
      "Present perfect: have/has + past participle; use for life experience or unfinished time",
      "Never mix past simple with since/for: 'I lived here since 2010' is wrong",
      "Ever/never/already/yet/just go with present perfect, not past simple"
    ]'::jsonb,
    '[
      {"wrong_belief": "Using past simple with since: I know him since childhood",
       "why_wrong": "since needs present perfect because the situation continues to now",
       "counter_example": "I have known him since childhood."},
      {"wrong_belief": "Using present perfect with finished time: I have seen him yesterday",
       "why_wrong": "yesterday is a finished time — needs past simple",
       "counter_example": "I saw him yesterday."},
      {"wrong_belief": "Wrong participle: I have went to Cairo",
       "why_wrong": "have + past participle: gone, not went",
       "counter_example": "I have gone to Cairo."},
      {"wrong_belief": "Using for with a point in time: I have lived here for 2010",
       "why_wrong": "for takes a period (ten years); since takes a point (2010)",
       "counter_example": "I have lived here since 2010 / for ten years."}
    ]'::jsonb,
    '[
      "How long questions: How long have you... ? (experience) vs How long ago did you... ? (finished time)",
      "already vs yet: already in positive sentences, yet in negatives/questions — both with present perfect",
      "just = very recently, always with present perfect"
    ]'::jsonb,
    '[
      "I have just finished my homework.",
      "She has never visited Aswan.",
      "They have lived in Cairo since 2015.",
      "Have you ever eaten koshary?",
      "I saw that film last night."
    ]'::jsonb,
    '[
      {"question": "Choose: I ___ (lose) my keys yesterday. lost / have lost",
       "expected_reasoning": "yesterday = finished time -> past simple: lost."},
      {"question": "Choose: I ___ (know) Sara since primary school. knew / have known",
       "expected_reasoning": "since + continuing situation -> present perfect: have known."},
      {"question": "Correct it: I have seen him last week.",
       "expected_reasoning": "last week is finished time -> past simple: I saw him last week."},
      {"question": "Complete: She has been a doctor ___ ten years.",
       "expected_reasoning": "Period of time -> for: for ten years."},
      {"question": "What is the difference between 'I have finished' and 'I finished'?",
       "expected_reasoning": "Present perfect connects to now (just finished, result matters); past simple is a finished past event with finished time."}
    ]'::jsonb,
    false
),
(
    '8a000000-0000-4000-8000-000000000005',
    'Wish / Unreal Past', 'thanaweya_amma', 'manual_seed',
    '[
      "Wish + past simple = a present desire about something unreal now: I wish I were taller",
      "Wish + past perfect = regret about the past: I wish I had studied harder",
      "If only works like wish but is stronger",
      "Would is used after wish for things you want someone/something to do (often annoying habits): I wish it would stop raining"
    ]'::jsonb,
    '[
      "Present unreal wish: wish + past simple (were for be, informal was also heard)",
      "Past regret wish: wish + past perfect (had + PP)",
      "Future/annoyance: wish + would + base verb",
      "If only = wish, same tense rules"
    ]'::jsonb,
    '[
      {"wrong_belief": "Using present simple after wish: I wish I am taller",
       "why_wrong": "Wish about the present needs past simple to show unreality",
       "counter_example": "I wish I were taller."},
      {"wrong_belief": "Using past simple for past regret: I wish I studied harder (meaning yesterday exam)",
       "why_wrong": "Regret about the past needs past perfect",
       "counter_example": "I wish I had studied harder."},
      {"wrong_belief": "Using would for your own actions: I wish I would study harder",
       "why_wrong": "Would after wish is for other people/things or annoying situations, not your own voluntary actions",
       "counter_example": "I wish I studied harder. / I wish he would study harder."},
      {"wrong_belief": "Using will after wish: I wish it will stop raining",
       "why_wrong": "Future wishes about weather/annoyances use would: I wish it would stop"
       "counter_example": "I wish it would stop raining."}
    ]'::jsonb,
    '[
      "were vs was: formal English prefers were for all persons (I wish I were); informal speech often uses was",
      "wish + would can also express annoyance at repeated behaviour: I wish you would listen!",
      "wish is NOT used for future plans you control — use hope: I hope I pass (not I wish I pass for a real hope)"
    ]'::jsonb,
    '[
      "I wish I were taller.",
      "I wish I had bought that phone.",
      "If only it would stop raining!",
      "She wishes she could speak French.",
      "I wish you would help me."
    ]'::jsonb,
    '[
      {"question": "Complete: I wish I ___ (be) a better student.",
       "expected_reasoning": "Present unreal -> past simple/were: I wish I were a better student."},
      {"question": "Complete: I wish I ___ (study) harder last year.",
       "expected_reasoning": "Past regret -> past perfect: I wish I had studied harder."},
      {"question": "Correct it: I wish it will stop raining.",
       "expected_reasoning": "Annoying weather habit -> would: I wish it would stop raining."},
      {"question": "What is the difference between 'I wish I were rich' and 'I hope I am rich'?",
       "expected_reasoning": "Wish + past = unreal present desire; hope + present = real possibility."},
      {"question": "Why can't we say 'I wish I will pass the exam' for a real hope?",
       "expected_reasoning": "Wish is for unreal things; real hopes use hope + present/future."}
    ]'::jsonb,
    false
);

-- Badges for the five new lessons (all inactive until approval)
INSERT INTO public.badges (
    id, name, description, icon, color, rarity, category,
    criteria_type, criteria_value, points_reward, is_active
) VALUES
('b1000000-0000-4000-8000-000000000001', 'Passive Voice Pro', 'Earned by completing an AuraAI verdict on Passive Voice.', '🏗️', 'gold', 'rare', 'special', 'aura_verdict', 1, 500, false),
('b1000000-0000-4000-8000-000000000002', 'Reported Speech Pro', 'Earned by completing an AuraAI verdict on Reported Speech.', '🗣️', 'gold', 'rare', 'special', 'aura_verdict', 1, 500, false),
('b1000000-0000-4000-8000-000000000003', 'Clause Master', 'Earned by completing an AuraAI verdict on Relative Clauses.', '🔗', 'gold', 'rare', 'special', 'aura_verdict', 1, 500, false),
('b1000000-0000-4000-8000-000000000004', 'Tense Detective', 'Earned by completing an AuraAI verdict on Past Simple vs Present Perfect.', '🔍', 'gold', 'rare', 'special', 'aura_verdict', 1, 500, false),
('b1000000-0000-4000-8000-000000000005', 'Wish Master', 'Earned by completing an AuraAI verdict on Wish / Unreal Past.', '🌠', 'gold', 'rare', 'special', 'aura_verdict', 1, 500, false)
ON CONFLICT (name) DO NOTHING;

UPDATE public.aura_lesson_specs SET badge_id = 'b1000000-0000-4000-8000-000000000001', updated_at = now()
WHERE id = '8a000000-0000-4000-8000-000000000001' AND badge_id IS NULL;
UPDATE public.aura_lesson_specs SET badge_id = 'b1000000-0000-4000-8000-000000000002', updated_at = now()
WHERE id = '8a000000-0000-4000-8000-000000000002' AND badge_id IS NULL;
UPDATE public.aura_lesson_specs SET badge_id = 'b1000000-0000-4000-8000-000000000003', updated_at = now()
WHERE id = '8a000000-0000-4000-8000-000000000003' AND badge_id IS NULL;
UPDATE public.aura_lesson_specs SET badge_id = 'b1000000-0000-4000-8000-000000000004', updated_at = now()
WHERE id = '8a000000-0000-4000-8000-000000000004' AND badge_id IS NULL;
UPDATE public.aura_lesson_specs SET badge_id = 'b1000000-0000-4000-8000-000000000005', updated_at = now()
WHERE id = '8a000000-0000-4000-8000-000000000005' AND badge_id IS NULL;

-- =====================================================================
-- Rollback:
--   DELETE FROM public.aura_lesson_specs WHERE id IN (
--     '8a000000-0000-4000-8000-000000000001','8a000000-0000-4000-8000-000000000002',
--     '8a000000-0000-4000-8000-000000000003','8a000000-0000-4000-8000-000000000004',
--     '8a000000-0000-4000-8000-000000000005');
--   DELETE FROM public.badges WHERE id IN (
--     'b1000000-0000-4000-8000-000000000001','b1000000-0000-4000-8000-000000000002',
--     'b1000000-0000-4000-8000-000000000003','b1000000-0000-4000-8000-000000000004',
--     'b1000000-0000-4000-8000-000000000005');
-- =====================================================================
