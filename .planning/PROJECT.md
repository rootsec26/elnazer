# Masar X — Educational Platform

**Created:** 2026-06-18

## What This Is

Masar X is a comprehensive educational platform built with React, Vite, and Supabase. It serves students, instructors, and administrators with features spanning course management, quizzes, AI-powered learning, and content protection. The platform supports Arabic RTL, dark mode, and PWA capabilities.

## Core Value

**Students can access structured educational content (courses, summaries, quizzes) and track their learning progress, while instructors manage courses and monitor student performance.**

## Requirements

### Validated

- ✓ Email/password registration and login — existing
- ✓ Supabase Auth integration with JWT tokens (SSR with cookie-based session management) — existing
- ✓ Password reset flow via EmailJS — existing
- ✓ Auth callback handling for OAuth (Google OAuth) — existing
- ✓ Role-based access control (Student, Instructor, Admin, Super Admin) — existing
- ✓ User profile management with avatar uploads — existing
- ✓ Student registration form with academic level selection — existing
- ✓ Onboarding modal for new users — existing
- ✓ Auth guard with role-based route protection — existing
- ✓ Browse summaries by subject and department — existing
- ✓ Add new summaries with rich text content — existing
- ✓ Edit existing summaries — existing
- ✓ PDF upload and viewing — existing
- ✓ Summary detail page with full content display — existing
- ✓ Subject-based organization and filtering — existing
- ✓ LaTeX rendering for mathematical expressions — existing
- ✓ Content moderation workflow (pending → approved/rejected) — existing
- ✓ Course catalog with browsing and filtering — existing
- ✓ Course detail pages with structured content — existing
- ✓ Course enrollment with payment proof verification — existing
- ✓ Course reviews and rating system — existing
- ✓ Course content management (summaries, videos, files) — existing
- ✓ Instructor dashboard for course creation — existing
- ✓ Admin course oversight and management — existing
- ✓ Enrollment status tracking (pending/active/expired) — existing
- ✓ Course subscription modal — existing
- ✓ Video content section with protected playback — existing
- ✓ Quiz dashboard with available quizzes — existing
- ✓ Interactive quiz player with timer — existing
- ✓ Multiple question types support — existing
- ✓ Quiz attempts tracking and history — existing
- ✓ Quiz results with performance reports — existing
- ✓ Quiz analytics for instructors — existing
- ✓ Weak points identification dashboard — existing
- ✓ Google Gemini integration for AI chat backend — existing
- ✓ AI chat summarization edge function — existing
- ✓ Comprehensive admin panel with tabbed interface — existing
- ✓ User management with role assignment — existing
- ✓ Content moderation and appeals system — existing
- ✓ Platform analytics and reporting — existing
- ✓ News and announcements management — existing
- ✓ Subject and department management — existing
- ✓ Security alerts and monitoring — existing
- ✓ Super admin analytics tab — existing
- ✓ Admin management tab for adding/removing admins — existing
- ✓ Students management tab — existing
- ✓ Enrollments management tab — existing
- ✓ Page management tab — existing
- ✓ Lecture codes management tab — existing
- ✓ Units management tab — existing
- ✓ Course creation and management tools — existing
- ✓ Student enrollment tracking — existing
- ✓ Quiz creation and management — existing
- ✓ Student performance monitoring — existing
- ✓ Teacher hero widget with key metrics — existing
- ✓ Personalized student dashboard — existing
- ✓ Progress tracking and completion status — existing
- ✓ Student notebook for notes — existing
- ✓ Gamification system with points and badges — existing
- ✓ Leaderboard for competition — existing
- ✓ Digital badges for achievements — existing
- ✓ Todos/tasks page — existing
- ✓ Real-time notification system — existing
- ✓ Notification bell with dropdown — existing
- ✓ Notification manager and list components — existing
- ✓ Smart welcome notification for new users — existing
- ✓ News and announcements page — existing
- ✓ Appeals system for content disputes — existing
- ✓ Row Level Security (RLS) policies — existing
- ✓ Audit logging for user actions — existing
- ✓ Device protection wrapper with single-device enforcement — existing
- ✓ DevTools protection (right-click/inspect blocking) — existing
- ✓ Security shield UI components — existing
- ✓ Ban system for user management — existing
- ✓ Secret room feature with password protection — existing
- ✓ Secret room admin panel and code generator — existing
- ✓ Secret room password setter — existing
- ✓ Access code system for content control — existing
- ✓ Lecture codes for course access — existing
- ✓ Dynamic watermarking for content protection — existing
- ✓ Video watermarking for piracy prevention — existing
- ✓ AI exam monitoring system — existing
- ✓ XSS protection with DOMPurify sanitization — existing
- ✓ Student security monitoring hooks — existing
- ✓ Cloudinary integration for file uploads — existing
- ✓ Avatar upload and management — existing
- ✓ PDF upload for summaries — existing
- ✓ Course materials upload (videos, files) — existing
- ✓ Secure file access with signed URLs — existing
- ✓ Large file upload support with chunking — existing
- ✓ File dropzone component for drag-and-drop uploads — existing
- ✓ Lesson upload page (admin) — existing
- ✓ Responsive mobile-first design — existing
- ✓ Full Arabic RTL support — existing
- ✓ Dark theme with ThemeContext — existing
- ✓ Splash screen on initial load — existing
- ✓ Error boundary with Arabic error messages — existing
- ✓ Layout component with header and footer — existing
- ✓ PWA install prompt — existing
- ✓ No internet page for offline handling — existing
- ✓ Security warning page — existing
- ✓ Privacy policy pages (Arabic and English) — existing
- ✓ Glossary side panel with keyboard shortcut (Ctrl+K) — existing
- ✓ Video note modal and note-taking on videos — existing
- ✓ Highlight text component — existing
- ✓ Tracked links for analytics — existing
- ✓ Student terms modal — existing
- ✓ Admin profile images — existing
- ✓ Code splitting with lazy loading — existing
- ✓ React 18 with concurrent features — existing
- ✓ Vite build system with optimization — existing
- ✓ Query caching with LRU cache — existing
- ✓ Performance monitoring utilities — existing
- ✓ Compression plugins for production builds — existing
- ✓ Supabase PostgreSQL database — existing
- ✓ 20+ migration files for schema management — existing
- ✓ Edge functions for backend processing — existing
- ✓ Row Level Security policies — existing
- ✓ Database functions for analytics — existing
- ✓ Real-time subscriptions for live updates — existing
- ✓ gemini-chat — AI chat processing with Google Gemini — existing
- ✓ upload-avatar — Avatar upload with Cloudinary — existing
- ✓ delete-avatar — Avatar deletion with cleanup — existing
- ✓ upload-file — General file upload handling — existing
- ✓ delete-file — Secure file deletion — existing
- ✓ auth-hook-email — Authentication event handling — existing
- ✓ cloudinary-webhook — Cloudinary webhook processing — existing
- ✓ request-password-reset — Password reset token generation — existing
- ✓ reset-password — Password reset processing — existing
- ✓ summarize-chat — AI-powered chat summarization — existing
- ✓ signed-url-generator — Secure URL generation — existing
- ✓ security-analyzer — Security analysis — existing
- ✓ finalize-upload — Upload finalization — existing
- ✓ chunk-upload — Large file chunked upload — existing
- ✓ User behavior tracking — existing
- ✓ Content analytics — existing
- ✓ Admin analytics dashboard — existing
- ✓ Quiz performance analytics — existing
- ✓ Student analytics for instructors — existing
- ✓ Security alerts monitoring — existing
- ✓ Online users tracking — existing
- ✓ User alias system — existing

### Active

- [ ] Subject performance analytics for instructors — placeholder data, needs real implementation
- [ ] Class average calculations — TODO in code, not implemented
- [ ] Student recommendations engine — basic structure exists, needs completion

### Out of Scope

- Certificate generation for course completion — separate backlog item
- Native video hosting and streaming — separate backlog item
- Peer-to-peer learning and study groups — separate backlog item
- Advanced AI tutoring with adaptive assessments — separate backlog item
- Offline synchronization — separate backlog item
- External LMS integration — separate backlog item
- Community forums — separate backlog item
- Machine learning-driven insights — separate backlog item
- Adaptive content recommendations — separate backlog item
- Two-factor authentication (2FA) — removed in SSR refactor, not being reimplemented
- AI chat page with conversation history — removed in SSR refactor, not being reimplemented
- AI assistant upload page for document analysis — removed in SSR refactor, not being reimplemented

## Key Decisions

| Decision | Rationale | Outcome |
|----------|-----------|---------|
| Supabase as complete backend | Provides Auth, PostgreSQL, RLS, Edge Functions, Realtime, Storage in one platform | — Locked |
| Client-side SPA (no SSR) | Simplifies deployment, all data fetching in browser | — Locked |
| Cookie-based sessions (not localStorage) | Required for middleware compatibility | — Locked |
| Edge Functions for secret API keys | Keeps Gemini, Cloudinary credentials server-side | — Locked |
| Manual SQL migrations | No migration tool (Prisma, Drizzle) — manual SQL management | — Locked |
| PWA with service worker | Offline support and install prompts | — Locked |
| Arabic RTL as first-class | Target audience is Arabic-speaking students | — Locked |
| Context + hooks for state management | No Redux/Zustand — simpler for this scale | — Locked |

---

*Last updated: 2026-06-18 after initialization*
