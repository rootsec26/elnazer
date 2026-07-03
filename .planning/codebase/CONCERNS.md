# Codebase Concerns

**Analysis Date:** 2026-06-18

## Tech Debt

**Massive God Components:**
- Issue: Several files exceed 1,000+ lines with mixed concerns (data fetching, UI rendering, business logic, state management all in one file)
- Files: `src/pages/CourseDetailPage.tsx` (1,727 lines), `src/components/SecretRoomEntry.tsx` (1,486 lines), `src/pages/StudentDashboard.tsx` (1,432 lines), `src/pages/QuizDashboardPage.tsx` (1,258 lines), `src/pages/UnitContentPage.tsx` (1,115 lines)
- Impact: Extremely difficult to maintain, debug, or refactor. Any change risks breaking unrelated UI. Merge conflicts are frequent.
- Fix approach: Extract data-fetching into custom hooks, split UI into sub-components with clear responsibilities. Target each file < 300 lines.

**Duplicate Routes in App.tsx:**
- Issue: Routes `/privacy`, `/privacy/details`, `/no-internet`, and `/security-warning` are defined twice in `src/App.tsx` (lines 380-383 and lines 396-399)
- Files: `src/App.tsx`
- Impact: Second definitions shadow the first. React Router picks whichever matches first, creating dead code and confusion.
- Fix approach: Remove the duplicate route definitions at lines 396-399.

**Duplicate Code in supabase.ts:**
- Issue: `recordAnalytics`, `saveAssistantMessage`, `getAdminAnalyticsSummary`, and `getAssistantMessages` are implemented identically in both `chatHelpers` and `realtimeHelpers` objects
- Files: `src/lib/supabase.ts` (lines 353-441 in `chatHelpers`, lines 741-831 in `realtimeHelpers`)
- Impact: Bug fixes must be applied in two places. Code drift will cause inconsistency.
- Fix approach: Implement once, re-export or call from one shared location.

**Dead Shard Router Code:**
- Issue: `src/lib/shardRouter.ts` (383 lines) defines a 10-shard database routing system but is never imported by any other file. All shard env vars default to empty strings.
- Files: `src/lib/shardRouter.ts`
- Impact: 383 lines of untested, untested dead code. Also has a React import at bottom of file (line 423) which is unusual.
- Fix approach: Either integrate the sharding system or remove entirely. Do not ship dead infrastructure code.

**Disabled Device Protection:**
- Issue: `src/hooks/useDeviceProtection.ts` has all session registration/check/logout functions hardcoded to return `true` or do nothing. The hook is a no-op shell.
- Files: `src/hooks/useDeviceProtection.ts`
- Impact: `DeviceProtectionWrapper` and `DeviceKickoutDialog` render but provide no actual protection. The UI creates a false sense of security.
- Fix approach: Either implement the device protection logic or remove the wrapper entirely to reduce bundle size.

**Incomplete Teacher Dashboard (TODO Items):**
- Issue: `src/hooks/useTeacherDashboard.ts` has 6 TODO comments with hardcoded zero values: `activeStudents` uses wrong data source, `totalRecommendations` is 0, `classAverage` is 0, `completionRate` is 0, `subjectPerformance` is empty array
- Files: `src/hooks/useTeacherDashboard.ts` (lines 71, 78, 82, 187, 354, 690)
- Impact: Teacher dashboard shows inaccurate/empty data. `classAverage` and `completionRate` are always 0.
- Fix approach: Implement the calculations or remove the affected UI sections.

**Unused Wrapper File:**
- Issue: `src/lib/cloudinaryUpload.ts` is a 6-line file that wraps a single function from `cloudinary.ts` with only a `resourceType` default
- Files: `src/lib/cloudinaryUpload.ts`
- Impact: Unnecessary indirection. Import `uploadToCloudinary` directly.
- Fix approach: Inline the resourceType option where used, remove the file.

## Known Bugs

**Doctor Role Invalid Permissions:**
- Symptoms: TypeScript compiles but permission checks silently fail for `doctor` role
- Files: `src/hooks/useSecurity.ts` (line 50-53)
- Trigger: Any `doctor` role user attempting to use `edit:own:summaries`, `edit:own:quizzes`, or `edit:own:courses` permissions
- Workaround: None — these permissions don't exist in the `Permission` type union, so `hasPermission()` always returns false for them.

**Hardcoded Phone Numbers in Course Detail:**
- Symptoms: Payment phone numbers are visible in source code
- Files: `src/pages/CourseDetailPage.tsx` (lines 1499, 1502)
- Trigger: Viewing the payment section of any course
- Workaround: These should come from database config or environment variables.

**LatexRenderer Unsanitized HTML:**
- Symptoms: Potential XSS if malicious LaTeX content is rendered
- Files: `src/components/LatexRenderer.tsx` (line 44)
- Trigger: Rendering content with malicious LaTeX code
- Workaround: Other `dangerouslySetInnerHTML` usages go through `sanitizeHtml()` but `LatexRenderer` does not.

## Security Considerations

**Client-Side Rate Limiting Easily Bypassed:**
- Risk: Rate limiting in `useRateLimit` stores state in `localStorage` — users can clear it or use private browsing
- Files: `src/hooks/useSecurity.ts` (lines 273-303)
- Current mitigation: localStorage-based tracking with sliding window
- Recommendations: Move rate limiting to Supabase Edge Functions or database-level. Client-side rate limiting is cosmetic only.

**Client-Side Security Analyzer Bypassable:**
- Risk: `src/lib/securityAnalyzer.ts` runs entirely in the browser — any attacker can disable it or call Supabase directly
- Files: `src/lib/securityAnalyzer.ts`
- Current mitigation: Logs threats to `security_threats` table
- Recommendations: Move SQL injection detection and bot detection to Supabase RLS policies and Edge Functions. The client analyzer provides defense-in-depth only.

**Admin Status Cached in localStorage:**
- Risk: Admin status is cached in localStorage for 50 minutes (`src/contexts/AuthContext.tsx` line 176). Users can modify localStorage to escalate privileges client-side.
- Files: `src/contexts/AuthContext.tsx`
- Current mitigation: Database verification happens in background and overwrites localStorage. RLS policies enforce server-side.
- Recommendations: This is acceptable if RLS is properly enforced, but the client cache should have shorter TTL or be removed. Ensure ALL admin operations check server-side, not just rely on client state.

**DevTools Detection Uses `debugger` Statement:**
- Risk: The `debugger;` statement in `src/hooks/useDevToolsProtection.ts` (line 38) is stripped by production minifiers. Detection threshold of 100ms is unreliable.
- Files: `src/hooks/useDevToolsProtection.ts`
- Current mitigation: Also checks `outerWidth - innerWidth > 160` which is more reliable
- Recommendations: Remove the `debugger`-based check as it's unreliable in production builds.

**Hardcoded External Data URL:**
- Risk: `src/lib/gemini.ts` (line 371) fetches training data from a hardcoded GitHub raw URL. If this repo is deleted/taken down, the AI assistant breaks.
- Files: `src/lib/gemini.ts`
- Current mitigation: Fallback to showing relevant chunks on error
- Recommendations: Store training data in Supabase Storage or the project's own hosting.

**Hardcoded Cloudinary Cloud Name:**
- Risk: Cloudinary cloud name `de3emq8l3` is hardcoded in `src/lib/cloudinary.ts` (line 154)
- Files: `src/lib/cloudinary.ts`
- Current mitigation: None
- Recommendations: Move to environment variable.

## Performance Bottlenecks

**Base64 File Uploads:**
- Problem: All file uploads (images, videos) are converted to base64 strings in memory before being sent to Edge Functions. A 100MB video becomes ~133MB in base64.
- Files: `src/lib/cloudinary.ts` (line 35), `src/contexts/AuthContext.tsx` (line 381), `src/lib/cloudinaryUpload.ts`
- Cause: Edge Functions receive data as JSON body, requiring base64 encoding.
- Improvement path: Use FormData/multipart uploads to Edge Functions, or upload directly to Cloudinary via signed URLs from the client.

**No Code Splitting Beyond Route Level:**
- Problem: Heavy components like `QuizPerformanceReport` (620 lines + recharts), `StudentDashboard` (1,432 lines + recharts), and `SecretRoomEntry` (1,486 lines) are loaded as top-level lazy routes but their massive sub-components are eagerly imported.
- Files: `src/pages/StudentDashboard.tsx`, `src/pages/QuizDashboardPage.tsx`, `src/components/SecretRoomEntry.tsx`
- Cause: All chart components, heavy UI components imported at top level.
- Improvement path: Dynamic import chart libraries and heavy sub-components within pages.

**Excessive localStorage Reads:**
- Problem: Multiple hooks and contexts read from localStorage on every render or frequently (admin status, rate limiting, notification settings, PWA install state, gemini status, secret room quizzes)
- Files: `src/contexts/AuthContext.tsx`, `src/hooks/useSecurity.ts`, `src/components/NotificationManager.tsx`, `src/components/SecretRoomEntry.tsx`
- Cause: localStorage used as primary cache for many features
- Improvement path: Consolidate localStorage access into a single cache utility with debounced reads.

## Fragile Areas

**Supabase Client Singleton with Multiple Re-exports:**
- Files: `src/lib/supabase.ts`, `src/utils/supabase/client.ts`, `src/utils/supabase/server.ts`
- Why fragile: Three different Supabase client creation paths. The browser client is created via `@supabase/ssr`'s `createBrowserClient`. Any import mismatch could create duplicate GoTrueClient instances.
- Safe modification: Always import from `src/lib/supabase.ts` in client code. Never create new Supabase clients directly.

**Auth Context Complexity:**
- Files: `src/contexts/AuthContext.tsx` (626 lines)
- Why fragile: Manages user state, admin status, ban status, display name, avatar URL, admin caching with localStorage, and concurrent verification guards — all in one context. The `verifyAdminStatus` function uses a promise guard pattern with `currentPromise` hack on the function itself (line 207-214).
- Safe modification: Avoid changing the admin verification flow without understanding the full caching strategy (metadata → memory → localStorage → database).

**Error Boundary Scope:**
- Files: `src/components/ErrorBoundary.tsx`, `src/App.tsx`
- Why fragile: Only a single root-level `ErrorBoundary` wraps the entire app. If any route component throws during render, the entire app crashes to error state. There are no per-route or per-section error boundaries.
- Safe modification: Add nested `ErrorBoundary` components around route sections and heavy components like quizzes, dashboards.

## Scaling Limits

**Single Supabase Instance:**
- Current capacity: Supabase free tier limits (500MB database, 1GB file storage, 500K edge function invocations)
- Limit: The `shardRouter.ts` code suggests plans for 500K concurrent users but the actual infrastructure is a single Supabase project
- Scaling path: Complete the shard router implementation or migrate to Supabase Pro/Enterprise with connection pooling

**Hook Count Growth:**
- Current capacity: 35+ custom hooks in `src/hooks/`
- Limit: Hooks like `useTeacherDashboard` (745 lines) and `useAIMonitoring` (734 lines) grow unboundedly as features accumulate
- Scaling path: Apply hook composition — smaller focused hooks composed into feature hooks

## Dependencies at Risk

**face-api.js:**
- Risk: `face-api.js` v0.22.2 is the last published version (2021). The package is unmaintained.
- Impact: AI monitoring (face detection, emotion recognition) relies on this. Any browser API changes will break it.
- Migration plan: Monitor `@tensorflow-models/face-landmarks-detection` which is already in dependencies as an alternative.

**@mediapipe/* packages:**
- Risk: `@mediapipe/camera_utils`, `@mediapipe/face_mesh`, `@mediapipe/pose` — MediaPipe has transitioned to `@mediapipe/tasks-vision`. These packages are in maintenance mode.
- Impact: AI video monitoring components use these for face/pose detection.
- Migration plan: Migrate to `@mediapipe/tasks-vision` which is the actively maintained replacement.

**TensorFlow.js + face-api.js overlap:**
- Risk: Both `@tensorflow/tfjs` (4.22.0) and `face-api.js` (0.22.2) are included, and `face-api.js` bundles its own TensorFlow. This creates duplicate TF runtimes.
- Impact: Significantly larger bundle size and potential runtime conflicts.
- Migration plan: Remove `face-api.js`, use `@tensorflow-models/face-landmarks-detection` directly with `@tensorflow/tfjs`.

## Missing Critical Features

**No Test Suite:**
- Problem: Zero test files exist (no `.test.*` or `.spec.*` files). No test runner configured in `package.json`.
- Blocks: Any refactoring carries high regression risk. Onboarding new developers is harder without behavioral documentation.

**No Error Reporting in Production:**
- Problem: `ErrorBoundary.tsx` line 41 has a TODO for Sentry integration. All errors go to `console.error` only.
- Blocks: Production error visibility. Users encounter crashes with no notification to the team.

**No CI/CD Pipeline:**
- Problem: No `.github/workflows/`, no test step, no lint step in CI. `pnpm-lock.yaml` exists but no lockfile verification.
- Blocks: No automated quality gates before deployment.

## Test Coverage Gaps

**Entire Application:**
- What's not tested: Everything — 0% test coverage. No unit tests, integration tests, or E2E tests exist.
- Files: All 202 source files (`.ts`, `.tsx`)
- Risk: Any code change can silently break authentication, authorization, payments, quiz logic, or data integrity without detection.
- Priority: **Critical** — Start with `src/contexts/AuthContext.tsx`, `src/hooks/useSecurity.ts`, `src/lib/supabase.ts`, and quiz submission logic.

**Security-Critical Paths Untested:**
- What's not tested: Auth flow (sign-in, sign-up, ban check, admin verification), RLS policy enforcement, secret room access validation, password reset token lifecycle
- Files: `src/contexts/AuthContext.tsx`, `src/hooks/useBanCheck.ts`, `src/lib/secretRoom.ts`, `src/lib/supabase.ts` (lines 496-640)
- Risk: Security vulnerabilities in authentication or authorization can go undetected
- Priority: **Critical**

## Additional Issues

**Excessive Console Logging:**
- Issue: 100+ `console.log`, `console.warn`, `console.error` statements throughout the codebase, including emoji-prefixed debug logs (`❌`, `✅`, `📊`, `🤖`, `🚀`)
- Files: `src/lib/gemini.ts`, `src/lib/supabase.ts`, `src/hooks/useTeacherDashboard.ts`, `src/pages/UnitContentPage.tsx`
- Impact: Performance overhead in production, information leakage to users (error messages, token data logged)
- Fix approach: ESLint rule `no-console` is set to `warn` but not `error`. Upgrade to `error` with allowlist for `warn`/`error`. Remove all emoji debug logs.

**Excessive `any` Type Usage:**
- Issue: 100+ uses of `any` type across the codebase, defeating TypeScript's type safety
- Files: `src/lib/supabase.ts` (ChatHelpers interface returns `Promise<any>` for all methods), `src/pages/QuizDashboardPage.tsx`, `src/types/teacherDashboard.ts`
- Impact: Type errors caught at runtime instead of compile time. Refactoring is dangerous.
- Fix approach: ESLint rule `@typescript-eslint/no-explicit-any` is `warn` — upgrade to `error` and systematically replace `any` with proper types.

**Temporary/Debug Files in Root:**
- Issue: `temp.txt`, `temp-prompt.txt`, `console.log`, `compare.md`, `arena.txt`, `structure.txt` are in the project root
- Files: `temp.txt`, `temp-prompt.txt`, `console.log`, `compare.md`, `arena.txt`, `structure.txt`
- Impact: Cluttered root directory, potential information leakage
- Fix approach: Add these to `.gitignore` and remove from tracking.

**Inconsistent Navigation Pattern:**
- Issue: Some components use `window.location.href = "/path"` (hard reload) while others use React Router's `navigate()`. The 9 occurrences of `window.location.href` bypass React Router's state management.
- Files: `src/components/DeviceProtectionWrapper.tsx`, `src/components/ErrorBoundary.tsx`, `src/components/OnboardingModal.tsx`, `src/components/SmartWelcomeNotification.tsx`, `src/components/ai/AIExamMonitor.tsx`
- Impact: Hard reloads destroy all React state, lose context, and cause flash of loading states.
- Fix approach: Use `useNavigate()` from React Router consistently. Reserve `window.location.href` only for cross-origin redirects.

---

*Concerns audit: 2026-06-18*
