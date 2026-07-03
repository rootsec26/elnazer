# External Integrations

**Analysis Date:** 2026-06-18

## APIs & External Services

**Google Gemini AI:**
- Service: AI-powered content analysis, quiz generation, chat summarization
- SDK/Client: `@google/generative-ai` 0.24.1 (Deno import via Edge Function)
- Auth: Multiple API keys with rotation (env vars: `GENERAL_API_KEY_1`, `GENERAL_API_KEY_2`, `GENERAL_API_KEY_3`, `GEMINI_API_KEY`)
- Implementation: `supabase/functions/gemini-chat/index.ts` - Secure server-side proxy
- Client wrapper: `src/lib/gemini.ts` - `AiAssistant` class, calls Edge Function via `supabase.functions.invoke('gemini-chat')`
- Rate limiting: Database-backed (`check_rate_limit` RPC) with per-user tracking
- Quota management: `exhausted_api_keys` table tracks exhausted keys, auto-rotation between 3 general keys + 1 personal key

**Cloudinary:**
- Service: File storage and CDN (images, videos, documents)
- SDK/Client: Direct REST API calls from Edge Functions
- Auth: API key/secret (env vars: `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, `CLOUDINARY_API_SECRET`)
- Upload preset: `CLOUDINARY_UPLOAD_PRESET` (unsigned upload)
- Cloud name: `de3emq8l3`
- Implementation:
  - `supabase/functions/upload-file/index.ts` - Upload via Edge Function (base64 → multipart)
  - `supabase/functions/delete-file/` - Delete via Edge Function
  - `src/lib/cloudinary.ts` - Client wrapper (`uploadToCloudinary`, `deleteFromCloudinary`, `getCloudinaryUrl`)
  - `src/lib/cloudinaryUpload.ts` - Video upload convenience wrapper
- Webhook: `supabase/functions/cloudinary-webhook/index.ts` - Processes upload notifications, saves to `summaries` table, notifies admins
- URL pattern: `https://res.cloudinary.com/de3emq8l3/image/upload/{public_id}`

**GitHub (Raw Content):**
- Service: Static data file hosting for AI chat training data
- URL: `https://raw.githubusercontent.com/kali-upper/whatsapp-group/refs/heads/main/data.txt`
- Implementation: `src/lib/gemini.ts` `loadAllData()` - Fetches WhatsApp chat export for AI context
- Auth: None (public repository)

**Google Fonts:**
- Service: Web font hosting (Inter, Playfair Display)
- Usage: `index.html` preconnect + stylesheet link
- Implementation: Font loading with `media="print" onload="this.media='all'"` pattern for performance

## Data Storage

**Databases:**
- Supabase PostgreSQL (primary data store)
  - Connection: `VITE_SUPABASE_URL` / `VITE_SUPABASE_ANON_KEY`
  - Client: `@supabase/supabase-js` 2.57.4 via `@supabase/ssr` (cookie-based sessions)
  - Initialized in: `src/lib/supabase.ts`
  - Schema: `supabase/schema.sql` (1109 lines, 40+ tables)
  - Migrations: `supabase/migrations_manual/` (26+ migration files)

- Database Sharding System (planned/supported):
  - 10 shards across 3 regions (Egypt, Saudi Arabia, UAE)
  - Router: `src/lib/shardRouter.ts` - `ShardRouter` class
  - Sharding key: First character of user email
  - Regions: `cairo` (3 shards), `riyadh` (3 shards), `dubai` (3 shards), `auto` (1 shard for numbers)
  - Health monitoring: `checkShardHealth()` function

**Key Database Tables:**
- `profiles` - User profiles (extends Supabase `auth.users`)
- `admins` - Admin roles (super_admin, admin, doctor, viewer)
- `summaries` - Educational content summaries
- `quizzes` / `quiz_questions` / `quiz_attempts` - Quiz system
- `courses` / `enrollments` / `course_summaries` / `course_videos` / `course_files` - Course management
- `news` - News/announcements
- `chats` / `messages` / `chat_participants` - Real-time messaging
- `ai_summaries` - AI-generated chat summaries
- `analytics` - User behavior tracking
- `assistant_messages` - AI assistant conversation logs
- `notifications` - User notifications
- `reviews` - Content reviews with ratings
- `appeals` - Content dispute appeals
- `password_reset_tokens` - Password reset tokens
- `exhausted_api_keys` - Gemini API key quota tracking
- `rate_limits` - API rate limiting
- `video_access_logs` - Video access audit trail
- `security_events` - Security threat logging
- `student_bans` / `student_terms` - Student ban management
- `secret_room_*` tables - Secret room access system
- `glossary` - English learning glossary
- `gamification` / `digital_badges` / `leaderboard` - Gamification system

**File Storage:**
- Cloudinary (primary) - Images, videos, documents
  - Upload folder: `masarx-uploads`
  - Max file size: 10MB (base64 estimation in Edge Function)
- Supabase Storage (secondary) - Video content
  - Bucket: `videos`
  - Signed URLs: `src/lib/signedURLGenerator.ts` - Time-limited access (30s default)

**Caching:**
- In-memory query cache: `src/lib/queryCache.ts` - `QueryCache` singleton with TTL support
  - Default TTLs: notifications (30s), summaries (60s), news (60s), profile (5min), subjects (1hr)
- LRU Cache: `lru-cache` 10.2.0 available for use
- Redis (via Upstash): Rate limiting in security-analyzer Edge Function only

## Authentication & Identity

**Auth Provider:**
- Supabase Auth (built-in)
  - Implementation: `src/contexts/AuthContext.tsx` - `AuthProvider` component
  - Client: `@supabase/ssr` `createBrowserClient` (cookie-based sessions)
  - Cookie config: name `sb`, maxAge 1 year, sameSite `lax`
  - Auth methods:
    - Email/password sign-in (`signIn`)
    - Email/password sign-up (`signUp`)
    - Google OAuth (`signInWithGoogle`)
    - Password reset via custom token system
  - Session management: Cookie-based (not localStorage) for Edge Middleware compatibility
  - Callback routes: `/auth/callback`, `/auth/v1/callback`
  - Admin API: `api/signup.ts` - Server-side user creation via Supabase Admin API (requires `SUPABASE_SERVICE_ROLE_KEY`)

**Authorization:**
- Role-based access control (RBAC) in `src/hooks/useSecurity.ts`
  - Roles: `super_admin`, `admin`, `doctor`, `viewer`
  - 24 permission types (view:create:edit:delete for summaries, quizzes, courses, news, users, system)
- Admin status caching: `AuthContext.tsx` caches admin check results per user
- Protected routes: `AuthGuard` component (`src/components/AuthGuard.tsx`)
- RLS (Row Level Security): Extensive policies in `supabase/migrations_manual/02_rls_policies.sql`

**Ban System:**
- Implementation: `src/hooks/useBanCheck.ts`
- Ban types: Temporary (with expiry) and permanent
- Ban status checked on auth state change
- Ban screen: `src/components/BanScreen.tsx`
- Device tracking: `src/components/DeviceProtectionWrapper.tsx`

## Monitoring & Observability

**Performance Monitoring:**
- Custom implementation: `src/lib/performance.ts` - `PerformanceMonitor` class
- Core Web Vitals tracked: CLS, FID, LCP, FCP, TTFB
- Navigation timing, resource timing (slow resources >1s)
- Google Analytics integration: Sends metrics via `window.gtag` (if available)

**Analytics:**
- Custom analytics service: `src/lib/analytics.ts` - `AnalyticsService` class
- Event types: `view`, `click`, `download`, `share`, `enroll`, `quiz_attempt`
- Content types: `summary`, `quiz`, `course`, `video`, `file`, `news`
- Storage: `analytics` table in Supabase
- Admin analytics: `get_admin_analytics_summary` RPC function
- Session tracking: `src/lib/session.ts` - UUID-based session IDs (sessionStorage)

**AI Monitoring:**
- Implementation: `src/hooks/useAIMonitoring.ts`
- Features: Gaze tracking, emotion detection, engagement scoring, person count, phone detection
- Uses: TensorFlow.js, MediaPipe Face Mesh, MediaPipe Pose
- Violation tracking with ban system integration

**Security Monitoring:**
- Client-side: `src/lib/securityAnalyzer.ts` - SQL injection detection, suspicious pattern detection
- Server-side: `supabase/functions/security-analyzer/index.ts` - Full SIEM implementation
- Threat detection: SQL injection, DDoS patterns, HWID-based device tracking
- Auto-ban: Device-based banning via hardware ID
- Redis-backed: Rate limiting and threat intelligence via Upstash Redis
- Logging: `security_events` table in Supabase

**Error Tracking:**
- Global error handlers: `src/main.tsx` - `window.error` and `unhandledrejection` listeners
- Error boundary: `src/components/ErrorBoundary.tsx` - React error boundary
- Console error logging (production builds drop console.log via Terser)

## CI/CD & Deployment

**Hosting:**
- Vercel - Primary hosting platform
  - URL: `https://elnazer.vercel.app/`
  - SPA routing: All routes → `/index.html`
  - Security headers applied at edge
  - Asset optimization: Gzip compression, immutable caching for assets

**CI Pipeline:**
- Vercel automatic deployment from git
- Build: `pnpm install && pnpm run build`
- No explicit CI/CD configuration files (e.g., GitHub Actions) detected

**Supabase Edge Functions:**
- Deployed via: `supabase functions deploy <function-name>`
- Functions (17 total):
  - `gemini-chat` - AI chat endpoint
  - `upload-file` - File upload to Cloudinary
  - `delete-file` - File deletion from Cloudinary
  - `upload-avatar` - Avatar upload
  - `delete-avatar` - Avatar deletion
  - `chunk-upload` - Chunked file upload
  - `finalize-upload` - Upload finalization
  - `signed-url-generator` - Signed URL generation
  - `security-analyzer` - SIEM/threat analysis
  - `cloudinary-webhook` - Cloudinary upload notifications
  - `auth-hook-email` - Auth email hook
  - `request-password-reset` - Password reset request
  - `reset-password` - Password reset execution
  - `summarize-chat` - Chat summarization
  - `_shared/cors.ts` - Shared CORS headers

## Environment Configuration

**Required env vars (client):**
- `VITE_SUPABASE_URL` - Supabase project URL
- `VITE_SUPABASE_ANON_KEY` - Supabase anonymous key

**Required env vars (Vercel):**
- `VITE_SUPABASE_URL` - Same as client
- `SUPABASE_SERVICE_ROLE_KEY` - For `api/signup.ts` serverless function

**Required env vars (Supabase Edge Functions):**
- `SUPABASE_URL` - Auto-set by Supabase
- `SUPABASE_SERVICE_ROLE_KEY` - Auto-set by Supabase
- `GENERAL_API_KEY_1`, `GENERAL_API_KEY_2`, `GENERAL_API_KEY_3` - Gemini API keys
- `GEMINI_API_KEY` - Optional personal Gemini key
- `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, `CLOUDINARY_API_SECRET`, `CLOUDINARY_UPLOAD_PRESET`
- `CLOUDINARY_WEBHOOK_KEY` - Webhook authentication
- `UPSTASH_REDIS_REST_URL`, `UPSTASH_REDIS_REST_TOKEN` - Redis for security analyzer

**Optional env vars (client, for sharding):**
- `VITE_SUPABASE_SHARD_EG1_URL`, `VITE_SUPABASE_SHARD_EG1_ANON_KEY` (etc. for all 10 shards)

**Secrets location:**
- `.env` file in project root (290 bytes, present)
- Supabase Edge Function secrets (set via Supabase dashboard)
- Vercel environment variables (set via Vercel dashboard)

## Webhooks & Callbacks

**Incoming:**
- Cloudinary webhook: `supabase/functions/cloudinary-webhook/index.ts`
  - Trigger: File upload completion
  - Authentication: `x-api-key` header matching `CLOUDINARY_WEBHOOK_KEY`
  - Actions: Saves uploaded file as summary, notifies admins via `notifications` table
  - URL: Configured in Cloudinary dashboard pointing to Supabase Edge Function

**Outgoing:**
- Supabase Realtime subscriptions: `src/lib/supabase.ts` `realtimeHelpers`
  - `subscribeToChatMessages` - Real-time chat message updates
  - `subscribeToAISummaries` - Real-time AI summary updates
  - `subscribeToUserChats` - Real-time chat list updates
  - Uses Supabase's built-in WebSocket connections (`wss://*.supabase.co`)

## Content Protection

**CDN Protection:**
- Signed video URLs: `src/lib/signedURLGenerator.ts`
  - Time-limited access (30-second default expiry)
  - Access logging to `video_access_logs` table
- Dynamic watermarks: `src/components/DynamicWatermark.tsx`, `src/components/VideoWatermark.tsx`
- Content security CSS: `src/styles/content-protection.css` (imported first in `src/index.css`)
- Device protection: `src/components/DeviceProtectionWrapper.tsx`
- DevTools protection: `src/hooks/useDevToolsProtection.ts`

---

*Integration audit: 2026-06-18*
