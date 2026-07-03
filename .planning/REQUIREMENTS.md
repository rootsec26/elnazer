# Masar X — Requirements

**Created:** 2026-06-18

## v1 Requirements

### Stack Upgrades (Phase 1: Foundation & Stack Upgrades)

- [ ] **STACK-01**: Upgrade React from 18.3.1 to 19.2.x
  - Current: React 18.3.1 in use
  - Target: React 19.2.x with form actions, Activity component, React Compiler opt-in
  - Acceptance: App builds and runs without errors; form submissions use useActionState

- [ ] **STACK-02**: Upgrade Vite from 5.4.2 to 8.0.x
  - Current: Vite 5.4.2 with Babel plugin
  - Target: Vite 8.0.x with Rolldown (Rust bundler), @vitejs/plugin-react v6
  - Acceptance: Dev server starts in <2s; production build completes without errors

- [ ] **STACK-03**: Upgrade Tailwind CSS from 3.4.1 to 4.3.x
  - Current: Tailwind 3.4.1 with tailwind.config.js
  - Target: Tailwind 4.3.x with CSS-first config, @theme directive
  - Acceptance: All styles render correctly; no tailwind.config.js needed

- [ ] **STACK-04**: Upgrade React Router from 6.28.0 to 7.17.x (data router)
  - Current: React Router 6.28.0 with BrowserRouter
  - Target: React Router 7.17.x with loaders/actions (data router architecture)
  - Acceptance: Route changes use loaders; useEffect fetch patterns eliminated from page components

- [ ] **STACK-05**: Add shadcn/ui component library
  - Current: Custom components, lucide-react icons
  - Target: shadcn/ui (Radix UI + Tailwind v4) for accessible, copy-paste components
  - Acceptance: Core UI components (Button, Card, Dialog, Form) available via shadcn/ui

### P1 Features (Phase 2: AI Chat & Assistant, Phase 3: Instructor Analytics, Phase 4: Security & Certificates)

- [ ] **AI-01**: Reimplement AI Chat with conversation history
  - Current: Basic Gemini integration without conversation persistence
  - Target: AI Chat with conversation history, message persistence, conversation list UI
  - Acceptance: User can start new conversation, see past conversations, continue previous chats

- [ ] **AI-02**: Reimplement AI Assistant upload page for document analysis
  - Current: Feature removed in SSR refactor
  - Target: AI Assistant page where users can upload documents and ask questions about content
  - Acceptance: User can upload PDF, ask questions, receive answers grounded in document content

- [ ] **AI-03**: Reimplement personalized learning recommendations
  - Current: Feature removed with AI pages
  - Target: Basic learning recommendations based on quiz performance and completion status
  - Acceptance: Dashboard shows "Recommended for you" section with 3-5 relevant summaries/courses

- [ ] **ANALYTICS-01**: Implement real subject performance analytics for instructors
  - Current: Placeholder data, not real implementation
  - Target: Real analytics showing student performance per subject (quiz scores, completion rates)
  - Acceptance: Instructor dashboard shows actual student scores and completion percentages per subject

- [ ] **ANALYTICS-02**: Implement class average calculations
  - Current: TODO in code, not implemented
  - Target: Calculate and display class average scores for quizzes and courses
  - Acceptance: Instructor can see class average for each quiz/course; students see their rank vs average

- [ ] **ANALYTICS-03**: Implement student recommendations engine
  - Current: Basic structure exists, needs completion
  - Target: Recommend students to instructors based on performance gaps
  - Acceptance: Instructor dashboard shows "Students needing attention" list with specific recommendations

- [ ] **SECURITY-01**: Reimplement two-factor authentication (2FA)
  - Current: Feature removed in SSR refactor
  - Target: 2FA via TOTP (authenticator apps) with setup, enable, disable, backup codes
  - Acceptance: User can enable 2FA, scan QR code, enter TOTP code, receive backup codes

- [ ] **CERT-01**: Implement basic certificate generation
  - Current: No certificate feature exists
  - Target: Generate PDF certificate when user completes a course (100% progress)
  - Acceptance: User receives downloadable PDF certificate with course name, completion date, unique ID

### Analytics & Intelligence (Phase 5: Analytics Architecture)

- [ ] **ANALYTICS-04**: Implement event-driven analytics architecture
  - Current: Analytics scattered across client-side hooks
  - Target: Event bus for learning activity tracking, analytics database for reporting
  - Acceptance: Page views, quiz attempts, completions tracked via events; queries <500ms

- [ ] **ANALYTICS-05**: Implement learning dashboards
  - Current: Basic admin analytics, no student/instructor dashboards
  - Target: Student progress dashboard, instructor performance dashboard, admin overview
  - Acceptance: Each role has dedicated dashboard with relevant metrics and visualizations

- [ ] **ANALYTICS-06**: Implement engagement tracking
  - Current: Basic useAnalytics hook, no engagement metrics
  - Target: Track time-on-page, scroll depth, interaction rates, completion funnels
  - Acceptance: Analytics show engagement metrics per content item; identify drop-off points

### Engagement Features (Phase 6: Engagement Features)

- [ ] **ENGAGE-01**: Implement content drip/scheduling
  - Current: All content available immediately
  - Target: Instructors can schedule content release (prerequisite-based or time-based)
  - Acceptance: Content locked until prerequisite completed or scheduled date reached

- [ ] **ENGAGE-02**: Implement live session integration
  - Current: No live session feature
  - Target: Integration with Zoom/Google Meet for scheduled live sessions
  - Acceptance: Instructor can create live session with meeting link; students see session in schedule

- [ ] **ENGAGE-03**: Implement discussion forums
  - Current: No forum feature
  - Target: Course-specific discussion threads with replies, upvotes, instructor moderation
  - Acceptance: Students can create posts, reply, upvote; instructors can pin/lock/delete

### Advanced Intelligence (Phase 7: Advanced AI, Phase 8: Performance Optimization)

- [ ] **ADV-01**: Implement advanced AI tutoring
  - Current: Basic Gemini chat
  - Target: AI tutor with RAG (course content grounding), Socratic approach, confidence flags
  - Acceptance: AI answers are grounded in course content; low-confidence responses flagged

- [ ] **ADV-02**: Implement adaptive learning paths
  - Current: No adaptive features
  - Target: Personalized learning paths based on performance, pace, and learning style
  - Acceptance: Students see personalized content recommendations based on their performance data

- [ ] **ADV-03**: Implement performance optimizations
  - Current: Basic caching, no optimization strategy
  - Target: Code splitting optimization, image lazy loading, API response caching, CDN
  - Acceptance: Lighthouse score >90; page load <3s on 3G; API responses <200ms at p95

## v2 Requirements (Deferred)

- [ ] Certificate verification (blockchain or QR code)
- [ ] Native mobile apps (iOS/Android)
- [ ] External LMS integration (LTI compliance)
- [ ] Offline synchronization (two-way sync)
- [ ] Advanced AI tutoring with adaptive assessments
- [ ] Community forums (global, not course-specific)
- [ ] Machine learning-driven insights
- [ ] Peer-to-peer learning and study groups
- [ ] Native video hosting and streaming

## Out of Scope

- **Real-time Everything** — Use selective real-time for critical events only (notifications, live sessions)
- **Video Hosting Built-In** — Use Cloudinary/YouTube/Vimeo embeds
- **Complex Grading Systems** — Start with pass/fail, percentage, letter grades only
- **Social Network Features** — Focus on course-specific discussions, not global social feed
- **Custom LMS from Scratch** — Leverage existing Supabase infrastructure
- **Two-factor authentication (2FA)** — Feature removed in SSR refactor, not being reimplemented
- **AI Chat with conversation history** — Feature removed in SSR refactor, not being reimplemented
- **AI Assistant upload page for document analysis** — Feature removed in SSR refactor, not being reimplemented

## Traceability

| Requirement | Phase | Status | Success Criteria |
|-------------|-------|--------|------------------|
| STACK-01 | Phase 1 | Pending | React 19.2.x running without errors |
| STACK-02 | Phase 1 | Pending | Vite 8.0.x with Rolldown bundler |
| STACK-03 | Phase 1 | Pending | Tailwind 4.3.x CSS-first config |
| STACK-04 | Phase 1 | Pending | React Router 7.17.x data router |
| STACK-05 | Phase 1 | Pending | shadcn/ui components available |
| AI-03 | Phase 2 | Pending | Personalized learning recommendations |
| ANALYTICS-01 | Phase 3 | Pending | Real subject performance analytics |
| ANALYTICS-02 | Phase 3 | Pending | Class average calculations |
| ANALYTICS-03 | Phase 3 | Pending | Student recommendations engine |
| CERT-01 | Phase 4 | Pending | PDF certificate generation |
| ANALYTICS-04 | Phase 5 | Pending | Event-driven analytics architecture |
| ANALYTICS-05 | Phase 5 | Pending | Learning dashboards |
| ANALYTICS-06 | Phase 5 | Pending | Engagement tracking |
| ENGAGE-01 | Phase 6 | Pending | Content drip/scheduling |
| ENGAGE-02 | Phase 6 | Pending | Live session integration |
| ENGAGE-03 | Phase 6 | Pending | Discussion forums |
| ADV-01 | Phase 7 | Pending | Advanced AI tutoring with RAG |
| ADV-02 | Phase 7 | Pending | Adaptive learning paths |
| ADV-03 | Phase 8 | Pending | Performance optimizations |

---

*Last updated: 2026-06-18 (roadmap created — 8 phases, 19 requirements)*
