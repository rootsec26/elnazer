---
slug: fix-login-for-users
status: resolved
trigger: fix login for users
created: 2026-06-17
updated: 2026-06-17
---

## Symptoms

- **Expected:** Both auth + redirect — login form submits, credentials validated, user redirected to dashboard
- **Actual:** Redirects back to login — appears to work but loops back to login page
- **Errors:** No error messages visible
- **Timeline:** Never worked — login has been broken since first implemented
- **Reproduction:** Just try to log in — any login attempt fails

## Current Focus

- **hypothesis:** ROOT CAUSE IDENTIFIED AND FIXED
- **next_action:** Verify fix in production after deploy
- **test:** Deploy to Vercel and test Google OAuth login flow
- **expecting:** Login completes successfully, user redirected to `/`, protected routes accessible

## Evidence

### ROOT CAUSE: Session storage mismatch between client and middleware
- `src/lib/supabase.ts` used `createClient` from `@supabase/supabase-js` → stored sessions in **localStorage**
- `middleware.ts` used `createServerClient` from `@supabase/ssr` → reads sessions from **cookies**
- Result: Middleware ALWAYS saw unauthenticated users → redirected protected routes to `/login`
- `src/utils/supabase/client.ts` had the correct `createBrowserClient` setup but was **never imported**

### Contributing factors
- Triple competing `onAuthStateChange` navigation handlers (LoginPage, SignUpPage, AppContent)
- AuthCallbackPage had 15-second safety timeout (too long, poor UX)
- AppContent had redundant auth state listener competing with AuthCallbackPage

## Eliminated

- Not a Supabase config issue — credentials are valid
- Not a missing route — both callback routes exist
- Not middleware blocking /login — `/login` is excluded
- Not a React Router issue — routes are correctly defined
- Not a missing function — `signIn()` exists in AuthContext

## Resolution

- **root_cause:** `src/lib/supabase.ts` used `createClient` from `@supabase/supabase-js` which stores auth sessions in localStorage, while `middleware.ts` uses `createServerClient` from `@supabase/ssr` which reads sessions from cookies. The two storage mechanisms are incompatible — middleware never sees authenticated users. Additionally, multiple competing `onAuthStateChange` handlers in LoginPage, SignUpPage, and AppContent caused triple navigation on login.
- **fix:** Changed `src/lib/supabase.ts` to use `createBrowserClient` from `@supabase/ssr` (cookie-based session storage matching the middleware), removed redundant `onAuthStateChange` handlers from LoginPage, SignUpPage, and AppContent, improved AuthCallbackPage error handling and timeout.
- **verification:** Build succeeds, no new TypeScript errors. Full verification requires Vercel deployment + live Google OAuth test.
- **files_changed:**
  - `src/lib/supabase.ts` — Switched from `createClient` (localStorage) to `createBrowserClient` (cookies)
  - `src/pages/LoginPage.tsx` — Removed redundant `onAuthStateChange` handler and unused `supabase` import
  - `src/pages/SignUpPage.tsx` — Removed redundant `onAuthStateChange` handler and unused `supabase`/`useEffect` imports
  - `src/App.tsx` — Replaced competing `onAuthStateChange` listener with simple URL param cleanup
  - `src/pages/AuthCallbackPage.tsx` — Improved error messaging, reduced safety timeout from 15s to 10s with visible countdown
