# Vercel Preview checklist (no production)

## Env vars required on Preview (names only — set in Vercel Dashboard → Project → Settings → Environment Variables, scope=Preview)

- `VITE_SUPABASE_URL` — point to the STAGING/test Supabase project, NOT production.
- `VITE_SUPABASE_ANON_KEY` — staging anon key.
- `SUPABASE_SERVICE_ROLE_KEY` — staging service role (server-only, never VITE_).
- `RECAPTCHA_SECRET_KEY` / `RECAPTCHA_SITE_KEY` (or Turnstile equivalents used by `api/recaptcha/verify.ts`).
- `CAPTCHA_SECRET` — HMAC secret used to sign the captcha cookie.
- `CLOUDINARY_*` — only if testing uploads; otherwise leave unset.

## What to test on Preview

1. Signup flow: `/signup` → captcha widget → submit → verify user created **on staging DB only**.
2. OAuth: Google login → `api/captcha/check.ts` → confirm no account deletion on expired cookie (returns `captcha_required`, user stays).
3. Quiz: start attempt → submit → verify score written by `submit_quiz_attempt` / `evaluate-quiz-answers`, not client.
4. RLS spot checks: student cannot read other students' notes/progress.

## What NOT to test on Preview

- Anything that writes to the production Supabase project (double-check `VITE_SUPABASE_URL` in the deployed bundle's network tab).
- Real payment flows, real Cloudinary uploads, bulk notifications.
- Edge Function deploys against production (`supabase functions deploy` targets linked project — link to staging first).

## Edge Function deploy order

```
# link CLI to STAGING project first
supabase link --project-ref <staging-ref>
supabase functions deploy evaluate-quiz-answers
```

Order vs migrations/frontend:
1. Deploy `evaluate-quiz-answers` (new access checks) — safe before 103.
2. Deploy frontend (quiz fallback now calls edge fn).
3. Apply migration 103 LAST (it freezes client writes the old frontend relied on).
