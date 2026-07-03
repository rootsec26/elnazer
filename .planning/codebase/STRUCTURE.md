# Codebase Structure

**Analysis Date:** 2026-06-18

## Directory Layout

```
ai-/
├── api/                    # Vercel serverless API routes
│   └── signup.ts           # User registration via Supabase Admin API
├── docs/                   # Documentation files
├── models/                 # Prompt/model reference files (A.txt, B.txt, prompt.txt)
├── public/                 # Static assets (favicon, logo, manifest, OG images)
├── scripts/                # Build/utility scripts
├── src/                    # Application source code
│   ├── components/         # UI components (78+ files)
│   │   ├── ai/             # AI-powered components (monitoring, engagement)
│   │   ├── course/         # Course-related components (videos, summaries, files)
│   │   ├── teacher/        # Teacher-specific components
│   │   ├── ui/             # Reusable UI primitives (Button, Card, Badge, etc.)
│   │   ├── video/          # Protected video player
│   │   └── access/         # Access control components
│   ├── constants/          # Static configuration values
│   ├── contexts/           # React Context providers (Auth, Theme, Glossary)
│   ├── hooks/              # Custom React hooks (34 files)
│   ├── lib/                # Core services and utilities (15 files)
│   ├── pages/              # Route-level page components (34 files)
│   │   └── teacher/        # Teacher-specific pages
│   ├── sql/                # SQL scripts (secret room)
│   ├── styles/             # CSS files
│   ├── types/              # TypeScript type definitions
│   ├── utils/              # Pure utility functions
│   ├── App.tsx             # Root component with all routes
│   ├── main.tsx            # Application entry point
│   └── index.css           # Global styles (Tailwind imports)
├── supabase/               # Supabase configuration and Edge Functions
│   ├── functions/          # Edge Functions (Deno runtime)
│   │   ├── _shared/        # Shared utilities (cors.ts)
│   │   ├── auth-hook-email/
│   │   ├── chunk-upload/
│   │   ├── cloudinary-webhook/
│   │   ├── delete-avatar/
│   │   ├── delete-file/
│   │   ├── finalize-upload/
│   │   ├── gemini-chat/
│   │   ├── request-password-reset/
│   │   ├── reset-password/
│   │   ├── security-analyzer/
│   │   ├── signed-url-generator/
│   │   ├── summarize-chat/
│   │   ├── upload-avatar/
│   │   └── upload-file/
│   ├── migrations_manual/  # 26+ manual SQL migration files
│   └── schema.sql          # Master database schema (1109 lines)
├── test-data/              # Test data files
├── index.html              # HTML entry point (Vite SPA shell)
├── middleware.ts            # Vercel Edge Middleware (auth checks)
├── vercel.json             # Vercel deployment config (headers, rewrites)
├── vite.config.ts          # Vite build configuration
├── tsconfig.json           # TypeScript project references
├── tsconfig.app.json       # App TypeScript config
├── tsconfig.node.json      # Node TypeScript config
├── tailwind.config.js      # Tailwind CSS configuration
├── postcss.config.js       # PostCSS configuration
├── eslint.config.js        # ESLint configuration
├── package.json            # Dependencies and scripts
├── pnpm-lock.yaml          # pnpm lockfile
└── pnpm-workspace.yaml     # pnpm workspace config
```

## Directory Purposes

**`src/pages/` (34 files):**
- Purpose: Top-level route components — one per URL path
- Contains: HomePage, LoginPage, SignUpPage, AdminDashboard, ProfilePage, CoursesPage, QuizDashboardPage, StudentDashboard, etc.
- Key files:
  - `src/pages/HomePage.tsx` — Landing page
  - `src/pages/LoginPage.tsx` — Authentication
  - `src/pages/AdminDashboard.tsx` — Admin management panel
  - `src/pages/CourseDetailPage.tsx` — Individual course view
  - `src/pages/StudentDashboard.tsx` — Student progress view
  - `src/pages/QuizPlayPage.tsx` — Interactive quiz taking

**`src/components/` (78+ files, 6 subdirectories):**
- Purpose: Reusable UI components — both generic and domain-specific
- Contains:
  - Root: 50+ component files (Layout, Header, Footer, ErrorBoundary, AuthGuard, etc.)
  - `ai/`: AI monitoring components (AIExamMonitor, AIMonitoredVideoPlayer, EngagementReport)
  - `course/`: Course section components (CourseVideosSection, CourseSummariesSection, CourseReviewsSection, CourseFilesSection, SubscribeModal)
  - `teacher/`: Teacher-specific UI components
  - `ui/`: Reusable primitives (Button, Card, Badge, Avatar, Tabs, Input, Textarea, Separator, ScrollArea, Progress)
  - `video/`: ProtectedVideoPlayer with DRM-like features
  - `access/`: Access control components

**`src/hooks/` (34 files):**
- Purpose: Custom hooks encapsulating data fetching and business logic per domain
- Contains:
  - Auth: `useAuthUser.ts`, `useCurrentUser.ts`, `useBanCheck.ts`
  - Content: `useSummaries.ts`, `useQuizzes.ts`, `useNews.ts`, `useSubjects.ts`
  - Security: `useSecurity.ts`, `useSecurityAlerts.ts`, `useDeviceProtection.ts`, `useDevToolsProtection.ts`, `useStudentSecurity.ts`
  - Analytics: `useAnalytics.ts`, `useQuizAnalytics.ts`, `useStudentAnalytics.ts`, `useAIMonitoring.ts`
  - Features: `useGamification.ts`, `useNotifications.ts`, `useNotificationsNew.ts`, `useReviews.ts`, `useVideoNotes.ts`, `useProgressTracking.ts`, `useSecretRoom.ts`
  - Admin: `useAdmins.ts`, `useSuperAdminAdmins.ts`, `useAccessCodes.ts`, `useAppeals.ts`
  - Misc: `useOnlineUsers.ts`, `useToast.ts`, `useAlias.ts`, `useTeacherDashboard.ts`, `useLargeFileUpload.ts`, `useCurrentUser.ts`

**`src/lib/` (15 files):**
- Purpose: Core service clients, singletons, and low-level utilities
- Key files:
  - `src/lib/supabase.ts` — Supabase client + chat helpers + realtime helpers (~832 lines)
  - `src/lib/gemini.ts` — AI assistant class (chat parsing, chunk search, Edge Function calls)
  - `src/lib/currentUser.ts` — Cached user session getter with TTL
  - `src/lib/cloudinary.ts` — File upload/delete via Edge Functions
  - `src/lib/signedURLGenerator.ts` — Time-limited video URL generation
  - `src/lib/shardRouter.ts` — Database sharding across regions (10 shards, 3 regions)
  - `src/lib/securityAnalyzer.ts` — SQL injection / bot detection
  - `src/lib/queryCache.ts` — LRU query caching
  - `src/lib/rpcGuard.ts` — Rate-limited RPC wrapper
  - `src/lib/performance.ts` — Performance monitoring
  - `src/lib/analytics.ts` — Analytics recording
  - `src/lib/secretRoom.ts` — Secret room logic
  - `src/lib/quiz.ts` — Quiz generation helpers
  - `src/lib/session.ts` — Session management

**`src/contexts/` (3 files):**
- Purpose: React Context providers for cross-cutting state
- Files:
  - `src/contexts/AuthContext.tsx` — User auth state, admin role, ban status, sign-in/up/out
  - `src/contexts/ThemeContext.tsx` — Dark/light mode toggle
  - `src/contexts/GlossaryContext.tsx` — Glossary side panel state

**`src/constants/` (4 files):**
- Purpose: Static configuration data
- Files:
  - `src/constants/academic.ts` — Academic levels, departments, years
  - `src/constants/notifications.ts` — Notification types and configs
  - `src/constants/subjects.ts` — Subject definitions
  - `src/constants/units.ts` — Unit definitions per secondary level

**`src/types/` (3 files):**
- Purpose: TypeScript type definitions
- Files:
  - `src/types/database.ts` — Full Supabase database schema types (889 lines), row/insert/update types, view types, composite types
  - `src/types/generated-database.ts` — Auto-generated types
  - `src/types/teacherDashboard.ts` — Teacher dashboard specific types

**`src/utils/` (3 items):**
- Purpose: Pure utility functions
- Files:
  - `src/utils/notificationUtils.ts` — Notification helpers
  - `src/utils/sanitize.ts` — Input sanitization
  - `src/utils/supabase/` — Supabase utility subdirectory

**`supabase/functions/` (14 Edge Functions):**
- Purpose: Server-side functions for secrets, file operations, AI, security
- Key functions:
  - `gemini-chat/` — Proxies Gemini AI requests (keeps API key server-side)
  - `upload-file/` — Uploads files to Cloudinary
  - `delete-file/` — Deletes files from Cloudinary
  - `upload-avatar/` — Avatar upload with profile update
  - `delete-avatar/` — Avatar deletion
  - `signed-url-generator/` — Generates time-limited signed video URLs
  - `chunk-upload/` + `finalize-upload/` — Large file chunked upload
  - `security-analyzer/` — Server-side threat analysis
  - `auth-hook-email/` — Auth webhook for email handling
  - `request-password-reset/` + `reset-password/` — Password reset flow
  - `cloudinary-webhook/` — Cloudinary upload confirmation webhook
  - `summarize-chat/` — AI chat summarization
  - `_shared/cors.ts` — Shared CORS utility

**`supabase/migrations_manual/` (26+ files):**
- Purpose: Incremental SQL migration files applied manually
- Pattern: `{number}_{feature_name}.sql`
- Key migrations:
  - `01_tables_indexes_views.sql` — Initial schema
  - `02_rls_policies.sql` — Row Level Security
  - `03_functions_triggers.sql` — DB functions and triggers
  - `08_content_protection.sql` — Video/content protection
  - `12_gamification_system.sql` — Gamification
  - `16_advanced_security_system.sql` — Security system
  - `17_ai_monitoring_system.sql` — AI monitoring
  - `18_access_codes_system.sql` — Access codes
  - `19_database_sharding.sql` — Sharding infrastructure
  - `23_secret_room_system.sql` — Secret room feature

## Key File Locations

**Entry Points:**
- `index.html`: HTML shell — loads `/src/main.tsx`
- `src/main.tsx`: React bootstrap — renders `<App />` with StrictMode
- `src/App.tsx`: Root component — provider tree + all route definitions
- `middleware.ts`: Vercel Edge Middleware — auth session check + protected route redirects

**Configuration:**
- `vite.config.ts`: Vite build config — plugins (React, PWA, compression), Terser optimization, chunk splitting
- `tsconfig.json`: TypeScript project references (app + node)
- `tailwind.config.js`: Tailwind CSS theme and plugin config
- `vercel.json`: Vercel deployment — CSP headers, SPA rewrite, asset caching
- `eslint.config.js`: ESLint rules
- `postcss.config.js`: PostCSS plugins (Tailwind + Autoprefixer)
- `.env` (present, not read): Environment variables (VITE_SUPABASE_URL, VITE_SUPABASE_ANON_KEY, etc.)

**Core Logic:**
- `src/lib/supabase.ts`: Supabase client singleton + 400+ lines of helper methods
- `src/contexts/AuthContext.tsx`: Auth state management + admin verification
- `src/lib/gemini.ts`: AI assistant with chat parsing and Edge Function integration
- `src/lib/shardRouter.ts`: Database sharding (email-based routing across 10 shards)
- `supabase/schema.sql`: Complete database schema (27 tables, 6 views, RLS, triggers)

**Database Schema:**
- `supabase/schema.sql`: Master schema definition (1109 lines)
- `supabase/migrations_manual/`: 26+ incremental migrations
- `src/types/database.ts`: TypeScript types for all database tables and views

## Naming Conventions

**Files:**
- Pages: PascalCase — `HomePage.tsx`, `AdminDashboard.tsx`, `QuizPlayPage.tsx`
- Components: PascalCase — `Layout.tsx`, `Header.tsx`, `AuthGuard.tsx`
- Hooks: camelCase with `use` prefix — `useQuizzes.ts`, `useCurrentUser.ts`, `useSecurity.ts`
- Lib modules: camelCase — `supabase.ts`, `gemini.ts`, `cloudinary.ts`, `shardRouter.ts`
- Types: camelCase — `database.ts`, `teacherDashboard.ts`
- Constants: camelCase — `academic.ts`, `subjects.ts`, `units.ts`
- Edge Functions: kebab-case directories — `gemini-chat/`, `upload-file/`
- SQL migrations: `{number}_{snake_case}.sql` — `01_tables_indexes_views.sql`

**Directories:**
- Kebab-case for feature directories: `migrations_manual/`, `edge-functions`
- Lowercase for standard dirs: `components/`, `hooks/`, `lib/`, `pages/`
- PascalCase subdirectories within components: `ai/`, `ui/`, `video/`, `course/`

**Exports:**
- Pages: Default export (`export default function HomePage`)
- Components: Named export (`export function Layout`, `export const Header`)
- Hooks: Named export (`export function useQuizzes`, `export function useCurrentUser`)
- Lib: Named exports or singleton instances (`export const supabase`, `export const aiAssistant`, `export const chatHelpers`)

**Database Tables:**
- Plural snake_case: `profiles`, `quiz_attempts`, `course_summaries`, `chat_participants`

## Where to Add New Code

**New Page:**
- Implementation: `src/pages/{PageName}.tsx`
- Route: Add `<Route>` in `src/App.tsx`
- Lazy: Use `lazy(() => import("./pages/{PageName}"))` in `src/App.tsx`

**New Component (feature-specific):**
- Implementation: `src/components/{ComponentName}.tsx`
- Subdirectory if domain-specific: `src/components/{domain}/{ComponentName}.tsx`

**New Component (reusable UI):**
- Implementation: `src/components/ui/{ComponentName}.tsx`
- Export: Add to `src/components/ui/index.ts`

**New Custom Hook:**
- Implementation: `src/hooks/use{Feature}.ts`
- Convention: Return `{ data, loading, error, ...actions }`

**New Lib Module:**
- Implementation: `src/lib/{moduleName}.ts`
- If it's a new external service: Create dedicated file, export singleton or helper functions

**New Database Table:**
- Schema: Add to `supabase/schema.sql`
- Migration: Create `supabase/migrations_manual/{next_number}_{feature}.sql`
- Types: Update `src/types/database.ts`
- RLS Policy: Add policies following existing patterns (see `supabase/schema.sql`)

**New Edge Function:**
- Directory: `supabase/functions/{function-name}/`
- Entry: `supabase/functions/{function-name}/index.ts`
- Config: `supabase/functions/{function-name}/deno.json` (if needed)
- Client call: `supabase.functions.invoke('{function-name}', { body: {...} })`

**New Constants:**
- Implementation: `src/constants/{constantName}.ts`

**New SQL Script:**
- Location: `supabase/{scriptName}.sql` (standalone) or `src/sql/{scriptName}.sql` (source-linked)

## Special Directories

**`.planning/` (Generated):**
- Purpose: Project planning and codebase analysis documents
- Generated: By GSD mapping tools
- Committed: Yes (for team visibility)

**`node_modules/` (Generated):**
- Purpose: Installed npm dependencies
- Generated: By `pnpm install`
- Committed: No (gitignored)

**`supabase/migrations_manual/` (Semi-manual):**
- Purpose: Database migration SQL files applied manually via Supabase SQL Editor
- Generated: No (manually written and applied)
- Committed: Yes

**`test-data/` (Manual):**
- Purpose: Test data files
- Generated: No
- Committed: Yes

**`models/` (Manual):**
- Purpose: Prompt/model reference files (A.txt, B.txt, prompt.txt)
- Generated: No
- Committed: Yes

---

*Structure analysis: 2026-06-18*
