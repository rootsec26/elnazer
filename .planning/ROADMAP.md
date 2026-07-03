# Masar X — Roadmap

**Created:** 2026-06-18
**Granularity:** fine
**Total Phases:** 8
**Coverage:** 22/22 requirements mapped

## Phases

- [ ] **Phase 1: Foundation & Stack Upgrades** - Upgrade React, Vite, Tailwind, Router, and add shadcn/ui
- [ ] **Phase 2: AI Recommendations** - Personalized learning recommendations based on student performance
- [ ] **Phase 3: Instructor Analytics** - Real subject performance, class averages, and student recommendations
- [ ] **Phase 4: Certificates** - PDF certificate generation for course completion
- [ ] **Phase 5: Analytics Architecture** - Event-driven analytics, learning dashboards, and engagement tracking
- [ ] **Phase 6: Engagement Features** - Content drip, live sessions, and discussion forums
- [ ] **Phase 7: Advanced AI** - AI tutoring with RAG and adaptive learning paths
- [ ] **Phase 8: Performance Optimization** - Code splitting, caching, and CDN for fast load times

## Phase Details

### Phase 1: Foundation & Stack Upgrades
**Goal**: Project runs on modern stack with latest dependencies and accessible UI components
**Depends on**: Nothing (first phase)
**Requirements**: STACK-01, STACK-02, STACK-03, STACK-04, STACK-05
**Success Criteria** (what must be TRUE):
  1. App builds and runs without errors on React 19.2.x with form actions and Activity component
  2. Dev server starts in <2s with Vite 8.0.x and Rolldown bundler
  3. All styles render correctly with Tailwind 4.3.x CSS-first config (no tailwind.config.js)
  4. Route changes use loaders/actions (data router pattern), useEffect fetch patterns eliminated
  5. shadcn/ui components (Button, Card, Dialog, Form) available and usable in the app
**Plans**: TBD
**UI hint**: yes

### Phase 2: AI Recommendations
**Goal**: Personalized learning recommendations based on student performance
**Depends on**: Phase 1
**Requirements**: AI-03
**Success Criteria** (what must be TRUE):
  1. Dashboard shows "Recommended for you" section with 3-5 relevant summaries/courses based on quiz performance
**Plans**: TBD

### Phase 3: Instructor Analytics
**Goal**: Instructors have real visibility into student performance and can identify students needing attention
**Depends on**: Phase 1
**Requirements**: ANALYTICS-01, ANALYTICS-02, ANALYTICS-03
**Success Criteria** (what must be TRUE):
  1. Instructor dashboard shows actual student scores and completion percentages per subject
  2. Instructor can see class average for each quiz/course; students see their rank vs average
  3. Instructor dashboard shows "Students needing attention" list with specific performance-based recommendations
**Plans**: TBD

### Phase 4: Certificates
**Goal**: Achievement recognition for course completion
**Depends on**: Phase 1
**Requirements**: CERT-01
**Success Criteria** (what must be TRUE):
  1. User receives downloadable PDF certificate with course name, completion date, and unique ID upon 100% course progress
**Plans**: TBD

### Phase 5: Analytics Architecture
**Goal**: Comprehensive analytics infrastructure that serves all roles with actionable insights
**Depends on**: Phase 1
**Requirements**: ANALYTICS-04, ANALYTICS-05, ANALYTICS-06
**Success Criteria** (what must be TRUE):
  1. Page views, quiz attempts, and completions tracked via event bus with queries completing in <500ms
  2. Each role (student, instructor, admin) has dedicated dashboard with relevant metrics and visualizations
  3. Analytics show engagement metrics per content item (time-on-page, scroll depth, interaction rates)
**Plans**: TBD

### Phase 6: Engagement Features
**Goal**: Enhanced student engagement through scheduled content, live interaction, and peer discussion
**Depends on**: Phase 1
**Requirements**: ENGAGE-01, ENGAGE-02, ENGAGE-03
**Success Criteria** (what must be TRUE):
  1. Content locked until prerequisite completed or scheduled date reached; unlocks automatically
  2. Instructor can create live session with meeting link; students see session in schedule with reminders
  3. Students can create posts, reply, and upvote in course-specific forums; instructors can pin/lock/delete
**Plans**: TBD

### Phase 7: Advanced AI
**Goal**: Intelligent tutoring grounded in course content with personalized learning paths
**Depends on**: Phase 2, Phase 5
**Requirements**: ADV-01, ADV-02
**Success Criteria** (what must be TRUE):
  1. AI tutor answers are grounded in course content via RAG; low-confidence responses flagged to user
  2. Students see personalized content recommendations based on their performance data, pace, and learning style
**Plans**: TBD

### Phase 8: Performance Optimization
**Goal**: Fast, responsive application that works well on slow networks
**Depends on**: Phase 1
**Requirements**: ADV-03
**Success Criteria** (what must be TRUE):
  1. Lighthouse performance score >90
  2. Page load time <3s on 3G network
  3. API responses <200ms at p95 percentile
**Plans**: TBD

## Coverage Map

```
STACK-01  → Phase 1 ✓
STACK-02  → Phase 1 ✓
STACK-03  → Phase 1 ✓
STACK-04  → Phase 1 ✓
STACK-05  → Phase 1 ✓
AI-03     → Phase 2 ✓
ANALYTICS-01 → Phase 3 ✓
ANALYTICS-02 → Phase 3 ✓
ANALYTICS-03 → Phase 3 ✓
CERT-01      → Phase 4 ✓
ANALYTICS-04 → Phase 5 ✓
ANALYTICS-05 → Phase 5 ✓
ANALYTICS-06 → Phase 5 ✓
ENGAGE-01    → Phase 6 ✓
ENGAGE-02    → Phase 6 ✓
ENGAGE-03    → Phase 6 ✓
ADV-01       → Phase 7 ✓
ADV-02       → Phase 7 ✓
ADV-03       → Phase 8 ✓

Mapped: 19/19 ✓
```

## Dependency Graph

```
Phase 1 (Foundation) ─────────────────────────────────────┐
  │                                                        │
  ├── Phase 2 (AI Chat) ──────┐                           │
  │                           ├── Phase 7 (Advanced AI)    │
  ├── Phase 3 (Analytics) ────┘                           │
  │                                                        │
  ├── Phase 4 (Security)                                  │
  │                                                        │
  ├── Phase 5 (Analytics Arch) ── Phase 7 (Advanced AI)   │
  │                                                        │
  ├── Phase 6 (Engagement)                                │
  │                                                        │
  └── Phase 8 (Performance)                               │
```

## Progress Table

| Phase | Plans Complete | Status | Completed |
|-------|----------------|--------|-----------|
| 1. Foundation & Stack Upgrades | 0/5 | Not started | - |
| 2. AI Recommendations | 0/1 | Not started | - |
| 3. Instructor Analytics | 0/3 | Not started | - |
| 4. Certificates | 0/1 | Not started | - |
| 5. Analytics Architecture | 0/3 | Not started | - |
| 6. Engagement Features | 0/3 | Not started | - |
| 7. Advanced AI | 0/2 | Not started | - |
| 8. Performance Optimization | 0/1 | Not started | - |

---

*Last updated: 2026-06-18*
