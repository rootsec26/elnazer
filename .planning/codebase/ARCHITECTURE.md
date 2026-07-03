<!-- refreshed: 2026-06-18 -->
# Architecture

**Analysis Date:** 2026-06-18

## System Overview

```text
┌─────────────────────────────────────────────────────────────────────┐
│                        Client (Browser)                              │
│                  React 18 + Vite SPA (PWA)                           │
├──────────────┬──────────────────┬────────────────┬──────────────────┤
│   Pages      │   Components     │   Contexts     │   Hooks          │
│  [src/pages] │  [src/components]│  [src/contexts]│  [src/hooks]     │
└──────┬───────┴────────┬─────────┴───────┬────────┴───────┬──────────┘
       │                │                 │                │
       ▼                ▼                 ▼                ▼
┌─────────────────────────────────────────────────────────────────────┐
│                        Lib Layer                                     │
│              [src/lib] — Supabase client, Gemini AI,                 │
│              Security analyzer, Shard router, Cloudinary             │
└───────────┬──────────────────────┬──────────────────────────────────┘
            │                      │
            ▼                      ▼
┌──────────────────────────┐  ┌──────────────────────────────────────┐
│  Supabase BaaS           │  │  Vercel Serverless (API Routes)       │
│  ┌──────────────────┐    │  │  [api/signup.ts]                     │
│  │  Auth             │    │  │  Service-role user creation           │
│  │  PostgreSQL DB    │    │  └──────────────────────────────────────┘
│  │  RLS Policies     │    │
│  │  Edge Functions   │    │
│  │  Realtime         │    │
│  │  Storage          │    │
│  └──────────────────┘    │
│                           │
│  Edge Functions:          │
│  ┌──────────────────┐    │
│  │ gemini-chat       │    │
│  │ summarize-chat    │    │
│  │ upload-file       │    │
│  │ delete-file       │    │
│  │ upload-avatar     │    │
│  │ delete-avatar     │    │
│  │ chunk-upload      │    │
│  │ finalize-upload   │    │
│  │ signed-url-gen    │    │
│  │ security-analyzer │    │
│  │ auth-hook-email   │    │
│  │ request-password  │    │
│  │ reset-password    │    │
│  │ cloudinary-webhook│    │
│  └──────────────────┘    │
└──────────────────────────┘
            │
            ▼
┌──────────────────────────┐
│  External Services        │
│  ┌──────────────────┐    │
│  │  Cloudinary       │    │
│  │  (CDN / Uploads)  │    │
│  │  Google Gemini AI │    │
│  │  (LLM via Edge)   │    │
│  └──────────────────┘    │
└──────────────────────────┘
```

## Component Responsibilities

| Component | Responsibility | File |
|-----------|----------------|------|
| App | Root component, route definitions, provider tree | `src/App.tsx` |
| main | Bootstrap, global error handlers, SW cleanup | `src/main.tsx` |
| AuthProvider | Auth state, sign-in/up/out, admin role, ban checks | `src/contexts/AuthContext.tsx` |
| ThemeProvider | Dark/light theme toggling | `src/contexts/ThemeContext.tsx` |
| GlossaryProvider | Glossary panel state | `src/contexts/GlossaryContext.tsx` |
| Layout | Page shell (Header + main + Footer + PWA) | `src/components/Layout.tsx` |
| AuthGuard | Protected route gate (auth + admin) | `src/components/AuthGuard.tsx` |
| DeviceProtectionWrapper | Device-based session enforcement | `src/components/DeviceProtectionWrapper.tsx` |
| ErrorBoundary | React error boundary | `src/components/ErrorBoundary.tsx` |
| SplashScreen | Initial loading splash | `src/components/SplashScreen.tsx` |
| supabase | Supabase client singleton + chat helpers + realtime helpers | `src/lib/supabase.ts` |
| currentUser | Cached user session getter | `src/lib/currentUser.ts` |
| gemini (AiAssistant) | Chat parsing, chunk search, Edge Function AI calls | `src/lib/gemini.ts` |
| securityAnalyzer | Client-side SQL injection / bot detection | `src/lib/securityAnalyzer.ts` |
| shardRouter | Database sharding across regions | `src/lib/shardRouter.ts` |
| cloudinary | File upload/delete via Edge Functions | `src/lib/cloudinary.ts` |
| signedURLGenerator | Time-limited signed video URLs | `src/lib/signedURLGenerator.ts` |
| queryCache | LRU-based query caching | `src/lib/queryCache.ts` |
| rpcGuard | Rate-limited RPC call wrapper | `src/lib/rpcGuard.ts` |
| performance | Performance monitoring utilities | `src/lib/performance.ts` |
| analytics | Client-side analytics recording | `src/lib/analytics.ts` |
| secretRoom | Secret room logic | `src/lib/secretRoom.ts` |
| quiz | Quiz generation helpers | `src/lib/quiz.ts` |
| session | Session management | `src/lib/session.ts` |

## Pattern Overview

**Overall:** Client-side SPA with Supabase BaaS + Edge Functions

**Key Characteristics:**
- No server-side rendering (SSR) — pure client-side React SPA
- Supabase serves as the complete backend (Auth, PostgreSQL, RLS, Edge Functions, Realtime, Storage)
- All secret API keys stay server-side via Supabase Edge Functions
- Client-side data fetching via Supabase SDK with optimistic patterns
- Context-based global state (auth, theme, glossary) — no Redux/Zustand
- Custom hooks for every data domain (30+ hooks)
- Manual database sharding infrastructure for horizontal scaling
- PWA with service worker registration and install prompts

## Layers

**Pages (Route Handlers):**
- Purpose: Top-level route components, each mapping to a URL path
- Location: `src/pages/`
- Contains: 34 page components (HomePage, AdminDashboard, LoginPage, etc.)
- Depends on: Components, Hooks, Lib, Contexts
- Used by: App.tsx (router)

**Components (UI Building Blocks):**
- Purpose: Reusable and page-specific UI components
- Location: `src/components/`
- Contains: 78+ components across 6 subdirectories (ai/, course/, ui/, video/, teacher/, access/)
- Depends on: Hooks, Lib, Contexts
- Used by: Pages

**Hooks (Data & State Orchestration):**
- Purpose: Custom hooks that encapsulate data fetching, business logic, and local state
- Location: `src/hooks/`
- Contains: 34 custom hooks (useAuthUser, useQuizzes, useSummaries, useSecurity, etc.)
- Depends on: lib (Supabase client, helpers), Contexts
- Used by: Components, Pages

**Contexts (Global State):**
- Purpose: React Context providers for cross-cutting concerns
- Location: `src/contexts/`
- Contains: AuthContext, ThemeContext, GlossaryContext
- Depends on: lib (supabase, currentUser)
- Used by: Entire application via Provider tree

**Lib (Core Services & Clients):**
- Purpose: Low-level service clients, singletons, utility functions
- Location: `src/lib/`
- Contains: 15 modules — Supabase client, AI assistant, security, sharding, cloudinary, analytics, etc.
- Depends on: External packages, env vars
- Used by: Hooks, Components, Pages

**Constants (Static Data):**
- Purpose: Shared constant values and configuration
- Location: `src/constants/`
- Contains: academic.ts, notifications.ts, subjects.ts, units.ts
- Depends on: Nothing
- Used by: Hooks, Components

**Types (TypeScript Definitions):**
- Purpose: Database types, shared interfaces
- Location: `src/types/`
- Contains: database.ts (full DB schema types), generated-database.ts, teacherDashboard.ts
- Depends on: Nothing
- Used by: Entire codebase

**Utils (Shared Utilities):**
- Purpose: Pure utility functions
- Location: `src/utils/`
- Contains: notificationUtils.ts, sanitize.ts, supabase/ subdirectory
- Depends on: Nothing significant
- Used by: Components, Hooks

**Supabase Edge Functions (Server-side Logic):**
- Purpose: Server-side functions for secrets, file handling, AI proxy, security
- Location: `supabase/functions/`
- Contains: 14 Edge Functions in Deno runtime
- Depends on: External APIs (Cloudinary, Gemini), Supabase internals
- Used by: Client via `supabase.functions.invoke()`

**Vercel API Routes:**
- Purpose: Serverless API endpoints (signup only currently)
- Location: `api/signup.ts`
- Contains: Single signup handler using Supabase Admin API
- Depends on: VITE_SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY
- Used by: Client fetch calls

**Database (SQL):**
- Purpose: Schema definitions, RLS policies, triggers, migrations
- Location: `supabase/schema.sql`, `supabase/migrations_manual/`, `supabase/functions/`
- Contains: 27 tables, 6 views, RLS policies, triggers, 26+ manual migration files
- Depends on: PostgreSQL + Supabase extensions
- Used by: All data operations via Supabase client

## Data Flow

### Primary Authentication Flow

1. User navigates to `/login` → `LoginPage` renders (`src/pages/LoginPage.tsx`)
2. User submits credentials → `AuthContext.signIn()` (`src/contexts/AuthContext.tsx:454`)
3. `supabase.auth.signInWithPassword()` called (`src/lib/supabase.ts`)
4. `onAuthStateChange` listener fires → sets user state, verifies admin status
5. Admin check: metadata check → memory cache → localStorage cache → DB query (`admins` + `profiles` tables)
6. Middleware checks protected routes (`middleware.ts:66`) — redirects unauthenticated users

### Content Consumption Flow

1. User visits `/subjects` → `SubjectsPage` renders (`src/pages/SubjectsPage.tsx`)
2. Hook `useSubjects` queries `subjects` table via Supabase client
3. User selects subject → navigates to `/subjects/:subjectId` → `SubjectSummariesPage`
4. `useSummaries` fetches summaries with ratings from `summaries_with_ratings` view
5. User clicks summary → `SummaryDetailPage` renders content with `LatexRenderer`
6. Analytics event recorded via `chatHelpers.recordAnalytics()`

### AI Chat Assistant Flow

1. User interacts with AI component → `AiAssistant` class loaded (`src/lib/gemini.ts`)
2. Chat data parsed into chunks → `parseChatExport()` (`src/lib/gemini.ts:67`)
3. Query matched against chunks via keyword scoring → `searchRelevantChunks()` (`src/lib/gemini.ts:144`)
4. Relevant chunks + query sent to `gemini-chat` Edge Function (`src/lib/gemini.ts:233`)
5. Edge Function proxies request to Google Gemini API (API key stays server-side)
6. Response returned to client → displayed in UI

### File Upload Flow

1. User drops file in `FileDropzone` component (`src/components/FileDropzone.tsx`)
2. File converted to base64 → sent to `upload-file` Edge Function
3. Edge Function uploads to Cloudinary with credentials
4. Cloudinary webhook (`supabase/functions/cloudinary-webhook/`) confirms upload
5. File URL stored in database

### Video Protection Flow

1. `ProtectedVideoPlayer` (`src/components/video/ProtectedVideoPlayer.tsx`) initializes
2. Calls `generateSignedVideoURL` (`src/lib/signedURLGenerator.ts`) for time-limited URL
3. Signed URL expires every 30 seconds → auto-refreshes
4. Dynamic watermark with student info overlaid (`src/components/VideoWatermark.tsx`)
5. Anti-download and screen recording detection active

**State Management:**
- Global auth state: React Context (`AuthContext`) — user, session, admin role, ban status
- Theme state: React Context (`ThemeContext`) — dark/light mode
- Glossary state: React Context (`GlossaryContext`) — open/closed panel
- Local component state: `useState`/`useReducer` within components
- Server state: No formal cache library — hooks call Supabase directly each time with some LRU caching via `src/lib/queryCache.ts`
- Realtime: Supabase Realtime channels for chat messages, AI summaries

## Key Abstractions

**AuthContext:**
- Purpose: Centralized authentication state, role-based access control
- Examples: `src/contexts/AuthContext.tsx`
- Pattern: React Context + provider, exposed via `useAuth()` hook

**Custom Hooks (per-domain):**
- Purpose: Each hook owns one data domain (quizzes, summaries, analytics, security, etc.)
- Examples: `src/hooks/useQuizzes.ts`, `src/hooks/useSummaries.ts`, `src/hooks/useSecurity.ts`
- Pattern: `useX()` returns `{ data, loading, error, actions }` — encapsulates Supabase queries

**Supabase Helpers:**
- Purpose: Reusable Supabase operations shared across the codebase
- Examples: `src/lib/supabase.ts` (chatHelpers, realtimeHelpers)
- Pattern: Singleton client + exported helper objects with typed methods

**Edge Function Proxy:**
- Purpose: Server-side proxy for secret API keys (Gemini, Cloudinary)
- Examples: `supabase/functions/gemini-chat/index.ts`, `supabase/functions/upload-file/index.ts`
- Pattern: Client calls `supabase.functions.invoke('function-name', { body })` → Edge Function handles auth + API call

## Entry Points

**Client Entry (`src/main.tsx`):**
- Location: `src/main.tsx`
- Triggers: Browser loads `index.html` → script module loads
- Responsibilities: Mounts React app, sets global error handlers, unregisters SW in dev

**App Root (`src/App.tsx`):**
- Location: `src/App.tsx`
- Triggers: main.tsx renders
- Responsibilities: Provider tree (ErrorBoundary → BrowserRouter → Auth → Theme → Notification → Glossary), route definitions, splash screen, onboarding

**Middleware (`middleware.ts`):**
- Location: `middleware.ts`
- Triggers: Every HTTP request (Vercel edge)
- Responsibilities: Supabase session check via cookies, protected route redirects

**Vercel API (`api/signup.ts`):**
- Location: `api/signup.ts`
- Triggers: POST /api/signup
- Responsibilities: Creates user via Supabase Admin API with service role key

**Edge Functions (14 functions):**
- Location: `supabase/functions/`
- Triggers: Client-side `supabase.functions.invoke()`
- Responsibilities: AI chat proxy, file upload/delete, avatar management, password reset, security analysis, webhook handling

## Architectural Constraints

- **No SSR/SSG:** Entire app is a client-side SPA. All data fetching happens in the browser. SEO relies on meta tags in `index.html`.
- **Single Vercel serverless function:** Only one API route (`api/signup.ts`) exists. All other server logic lives in Supabase Edge Functions.
- **No formal state management library:** Context + hooks only. No Redux, Zustand, or similar. Complex state lives in component-local state.
- **Database schema defined in raw SQL:** Schema in `supabase/schema.sql` with 26+ manual migration files in `supabase/migrations_manual/`. No migration tool (Prisma, Drizzle) — manual SQL management.
- **PWA support:** Service worker registered via `vite-plugin-pwa` with autoUpdate. Unregistered in dev mode.
- **Sharding infrastructure exists but is not actively used:** `src/lib/shardRouter.ts` defines 10 shards across 3 regions, but the app uses a single Supabase instance for all operations.
- **No testing framework detected:** No test files, no test runner configuration, no test scripts in `package.json`.

## Anti-Patterns

### Monolithic supabase.ts Helper

**What happens:** `src/lib/supabase.ts` contains ~830 lines including the Supabase client, chat helpers, realtime helpers, analytics helpers, password reset helpers, and assistant message helpers all in one file.
**Why it's wrong:** Violates single responsibility, makes the file hard to navigate, increases merge conflict risk, and creates a god module.
**Do this instead:** Split into separate files: `src/lib/supabaseClient.ts`, `src/lib/chatHelpers.ts`, `src/lib/realtimeHelpers.ts`, `src/lib/passwordReset.ts`, `src/lib/analyticsHelpers.ts`.

### Duplicated Analytics/Assistant Methods

**What happens:** `chatHelpers.recordAnalytics()` and `chatHelpers.saveAssistantMessage()` are duplicated inside `realtimeHelpers` in `src/lib/supabase.ts` (lines ~350-441 and ~741-830 are near-identical).
**Why it's wrong:** Maintenance burden — changes must be applied in two places.
**Do this instead:** Extract shared logic into a single `analyticsHelpers.ts` and import from both places, or remove the duplication.

### Lazy Loading Almost Everything

**What happens:** In `src/App.tsx`, nearly every page component is lazy-loaded with `React.lazy()`, including pages that are frequently visited.
**Why it's wrong:** Adds loading spinners and code-splitting overhead for every navigation. The user sees a loading state on every route change.
**Do this instead:** Keep only truly infrequently-visited pages (SecurityWarningPage, PrivacyDetailsPage, NoInternetPage) lazy-loaded. Eagerly import common pages like LoginPage, CoursesPage, SubjectsPage.

### Admin Status Verification Complexity

**What happens:** `AuthContext.verifyAdminStatus()` has 3 levels of caching (memory, localStorage, DB) with complex fallback logic (~100 lines).
**Why it's wrong:** Over-engineered for the use case. The triple-cache adds confusion and potential stale data bugs.
**Do this instead:** Use a single source of truth — check Supabase JWT claims or a simple session-based cache with TTL.

## Error Handling

**Strategy:** Client-side error handling via try/catch blocks and ErrorBoundary. No centralized error reporting service.

**Patterns:**
- React ErrorBoundary wraps the entire app (`src/components/ErrorBoundary.tsx`)
- Global `window.addEventListener('error')` and `unhandledrejection` handlers in `src/main.tsx`
- Individual hooks and helpers catch errors and log to console
- Edge Functions return structured `{ error: string }` responses
- No user-facing error reporting (Sentry, etc.) detected

## Cross-Cutting Concerns

**Logging:** Console.log/error/warn only. No structured logging service. Production build strips console.log via Terser config in `vite.config.ts`.

**Validation:** Minimal client-side validation — form-level checks in pages. Database-level constraints via RLS policies and CHECK constraints in SQL.

**Authentication:** Supabase Auth with email/password + Google OAuth. Cookie-based sessions (not localStorage) for middleware compatibility. Multi-layer admin verification (metadata → cache → DB).

**Authorization:** Supabase Row Level Security (RLS) on all 27 tables. Role hierarchy: super_admin > admin > doctor > viewer. Client-side role checks via `AuthGuard` + `ProtectedRoute`.

**Security:** SQL injection detection (`src/lib/securityAnalyzer.ts`), device protection (`src/components/DeviceProtectionWrapper.tsx`), CSP headers in `vercel.json`, security headers in Vite dev server config, dynamic watermarks on videos, signed URLs for video access.

---

*Architecture analysis: 2026-06-18*
