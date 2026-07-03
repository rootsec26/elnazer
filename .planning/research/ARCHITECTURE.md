# Architecture Research

**Domain:** Educational Platform (LMS/EdTech)
**Researched:** 2026-06-18
**Confidence:** HIGH

## Standard Architecture

### System Overview

```
┌─────────────────────────────────────────────────────────────────────┐
│                        Presentation Layer                            │
│  ┌─────────────┐  ┌─────────────┐  ┌─────────────┐  ┌─────────────┐ │
│  │  Web App     │  │  Mobile App │  │  Admin Panel │  │  Instructor │ │
│  │  (React/Vue) │  │  (Native/   │  │  (Dashboard) │  │  Portal     │ │
│  │              │  │   Flutter)  │  │              │  │             │ │
│  └──────┬───────┘  └──────┬──────┘  └──────┬───────┘  └──────┬──────┘ │
└─────────┼─────────────────┼─────────────────┼─────────────────┼────────┘
          │                 │                 │                 │
          ▼                 ▼                 ▼                 ▼
┌─────────────────────────────────────────────────────────────────────┐
│                        API Gateway / BFF Layer                       │
│  ┌─────────────────────────────────────────────────────────────┐    │
│  │  REST / GraphQL Endpoints                                   │    │
│  │  Authentication · Rate Limiting · Request Routing            │    │
│  └─────────────────────────────────────────────────────────────┘    │
└───────────────────────────────┬─────────────────────────────────────┘
                                │
          ┌─────────────────────┼─────────────────────┐
          │                     │                     │
          ▼                     ▼                     ▼
┌─────────────────────┐ ┌─────────────────────┐ ┌─────────────────────┐
│  Content Service    │ │  User Service       │ │  Assessment Service │
│  (CMS + Delivery)   │ │  (Auth + Profiles)  │ │  (Quizzes + Exams)  │
└──────────┬──────────┘ └──────────┬──────────┘ └──────────┬──────────┘
           │                       │                       │
           ▼                       ▼                       ▼
┌─────────────────────────────────────────────────────────────────────┐
│                        Core Services Layer                          │
│  ┌─────────────┐  ┌─────────────┐  ┌─────────────┐  ┌─────────────┐│
│  │  Analytics   │  │  Payment    │  │  Notification│  │  AI/ML      ││
│  │  Service     │  │  Service    │  │  Service     │  │  Service    ││
│  └─────────────┘  └─────────────┘  └─────────────┘  └─────────────┘│
└───────────────────────────────┬─────────────────────────────────────┘
                                │
          ┌─────────────────────┼─────────────────────┐
          │                     │                     │
          ▼                     ▼                     ▼
┌─────────────────────┐ ┌─────────────────────┐ ┌─────────────────────┐
│  PostgreSQL         │ │  Object Storage     │ │  Cache Layer        │
│  (Primary DB)       │ │  (S3/Cloudinary)    │ │  (Redis/Memcached)  │
└─────────────────────┘ └─────────────────────┘ └─────────────────────┘
```

### Component Responsibilities

| Component | Responsibility | Typical Implementation |
|-----------|----------------|------------------------|
| **Content Management System** | Course creation, content versioning, SCORM/xAPI support, learning paths | Headless CMS (Strapi, Sanity) or custom |
| **User Management** | Authentication, authorization, role-based access, profile management | Auth0, Firebase, Keycloak, or Supabase Auth |
| **Assessment Engine** | Quiz creation, grading, adaptive testing, question banks | Custom service with algorithmic grading |
| **Analytics Engine** | Learning analytics, engagement tracking, progress reporting | Dedicated service + data warehouse |
| **Video Infrastructure** | Upload, transcoding, CDN delivery, playback analytics | Mux, FastPix, Cloudflare Stream, or AWS MediaConvert |
| **Payment Service** | Subscriptions, course purchases, invoicing | Stripe, PayPal, or regional payment gateways |
| **Notification Service** | Email, push, in-app notifications | SendGrid, Firebase Cloud Messaging |
| **AI/ML Service** | Recommendations, adaptive learning, content analysis | Google Gemini, OpenAI, custom ML models |

## Recommended Project Structure

```
src/
├── core/                    # Core domain logic
│   ├── auth/                # Authentication & authorization
│   │   ├── providers/       # Auth providers (email, OAuth, SSO)
│   │   ├── guards/          # Route guards, middleware
│   │   └── types.ts         # Auth types
│   ├── courses/             # Course management domain
│   │   ├── models/          # Course, Module, Lesson entities
│   │   ├── services/        # Business logic
│   │   └── repositories/    # Data access layer
│   ├── assessments/         # Quiz & exam domain
│   │   ├── engines/         # Grading algorithms
│   │   ├── question-banks/  # Question management
│   │   └── types.ts
│   └── users/               # User management domain
│       ├── profiles/        # User profiles, roles
│       ├── progress/        # Learning progress tracking
│       └── types.ts
├── infrastructure/          # External integrations
│   ├── storage/             # File storage (S3, Cloudinary)
│   ├── video/               # Video services (Mux, FastPix)
│   ├── payment/             # Payment gateways
│   ├── email/               # Email services
│   └── ai/                  # AI/ML integrations
├── api/                     # API layer
│   ├── routes/              # Route definitions
│   ├── middleware/          # Request processing
│   └── controllers/         # Request handlers
├── web/                     # Frontend applications
│   ├── student/             # Student-facing app
│   ├── instructor/          # Instructor portal
│   ├── admin/               # Admin dashboard
│   └── shared/              # Shared UI components
├── mobile/                  # Mobile apps (if applicable)
├── analytics/               # Analytics & reporting
│   ├── tracking/            # Event tracking
│   ├── reports/             # Report generation
│   └── dashboards/          # Dashboard components
└── shared/                  # Cross-cutting concerns
    ├── utils/               # Utility functions
    ├── types/               # Shared types
    └── config/              # Configuration
```

### Structure Rationale

- **core/:** Domain-driven design isolates business logic from infrastructure
- **infrastructure/:** External services are abstracted for testability and swap-ability
- **api/:** Clean separation between HTTP layer and business logic
- **web/:** Multiple frontend apps share components but have independent concerns
- **analytics/:** Learning analytics is complex enough to warrant its own module
- **shared/:** Cross-cutting concerns that don't belong to any domain

## Architectural Patterns

### Pattern 1: Modular Monolith with Domain-Driven Design

**What:** Single deployable unit with clear domain boundaries, moving to microservices only when scaling demands it.

**When to use:** Most educational platforms (0-100k users), teams with 2-10 developers, when you want simplicity without sacrificing architecture.

**Trade-offs:**
- ✅ Simpler deployment and debugging
- ✅ Easier refactoring and testing
- ✅ Lower operational costs
- ❌ Harder to scale specific components independently
- ❌ Technology lock-in across the entire application

**Example:**
```typescript
// courses/domain/Course.ts
export class Course {
  constructor(
    public readonly id: string,
    public title: string,
    public modules: Module[],
    public instructorId: string
  ) {}

  addModule(module: Module): void {
    // Business rule: max 20 modules per course
    if (this.modules.length >= 20) {
      throw new Error('Course cannot have more than 20 modules');
    }
    this.modules.push(module);
  }
}

// courses/services/CourseService.ts
export class CourseService {
  constructor(
    private courseRepo: CourseRepository,
    private notificationService: NotificationService
  ) {}

  async publishCourse(courseId: string): Promise<void> {
    const course = await this.courseRepo.findById(courseId);
    course.publish(); // Domain method
    await this.courseRepo.save(course);
    await this.notificationService.notifyInstructor(course.instructorId, 'Course published');
  }
}
```

### Pattern 2: Event-Driven Architecture for Analytics

**What:** Use events to decouple learning activity tracking from core business logic.

**When to use:** When analytics requirements are complex, when you need real-time dashboards, when multiple systems need to react to learning events.

**Trade-offs:**
- ✅ Loose coupling between services
- ✅ Real-time analytics possible
- ✅ Easy to add new analytics consumers
- ❌ Eventual consistency complexity
- ❌ Debugging event flows is harder

**Example:**
```typescript
// Event definitions
interface LearningEvent {
  type: 'module_completed' | 'quiz_passed' | 'video_watched';
  userId: string;
  courseId: string;
  timestamp: Date;
  metadata: Record<string, any>;
}

// Publishing events
eventBus.publish({
  type: 'module_completed',
  userId: 'user-123',
  courseId: 'course-456',
  timestamp: new Date(),
  metadata: { moduleId: 'mod-789', score: 85 }
});

// Consuming events (analytics service)
eventBus.subscribe('module_completed', async (event) => {
  await analyticsService.recordProgress(event);
  await progressService.updateCompletion(event);
  await recommendationService.recalculate(event.userId);
});
```

### Pattern 3: CQRS for Read/Write Separation

**What:** Command Query Responsibility Segregation separates write operations (commands) from read operations (queries) with optimized models for each.

**When to use:** When read patterns differ significantly from write patterns, when you need different scaling for reads vs writes, when reporting queries are complex.

**Trade-offs:**
- ✅ Optimized read and write models
- ✅ Independent scaling of reads and writes
- ✅ Better performance for complex queries
- ❌ Increased complexity
- ❌ Eventual consistency between models

**Example:**
```typescript
// Write model (normalized)
interface CourseWriteModel {
  id: string;
  title: string;
  instructorId: string;
  moduleIds: string[];
}

// Read model (denormalized for dashboard)
interface CourseReadModel {
  id: string;
  title: string;
  instructorName: string;
  moduleCount: number;
  enrolledStudents: number;
  averageRating: number;
}

// Command handler
async function createCourse(command: CreateCourseCommand) {
  const course = new Course(command);
  await courseRepository.save(course);
  await eventStore.append('CourseCreated', course);
}

// Query handler
async function getCourseDashboard(courseId: string): Promise<CourseReadModel> {
  // Direct query to optimized read model
  return readModelStore.getCourseDashboard(courseId);
}
```

## Data Flow

### Request Flow

```
[Student clicks "Start Quiz"]
    ↓
[Quiz Component] → [API Controller] → [Assessment Service] → [Question Bank]
    ↓                      ↓                    ↓                    ↓
[Load Questions] ← [Transform] ← [Fetch Questions] ← [Database Query]
    ↓
[Display Quiz UI with Timer]
    ↓
[Student submits answer]
    ↓
[Submit Handler] → [Grading Engine] → [Result Service] → [Analytics DB]
    ↓                     ↓                  ↓                  ↓
[Show Result] ← [Calculate Score] ← [Save Attempt] ← [Record Event]
```

### State Management

```
[AuthContext] ← (subscribe) ← [Student Dashboard]
       ↓                              ↓
[User State] ←→ [Actions] → [Reducers] → [Progress Store]
       ↓                              ↓
[Session] ← [API Calls] ← [Course Data] ← [Cache Layer]
```

### Key Data Flows

1. **Content Delivery:** Instructor uploads → Processing pipeline → CDN → Student playback
2. **Assessment Flow:** Quiz created → Student attempts → Grading → Analytics → Recommendations
3. **Progress Tracking:** Learning activity → Event bus → Analytics service → Dashboard updates
4. **Notification Flow:** Trigger event → Notification service → Email/Push/In-app delivery

## Scaling Considerations

| Scale | Architecture Adjustments |
|-------|--------------------------|
| 0-1k users | Monolith is fine, simple caching, single database |
| 1k-100k users | Add Redis caching, read replicas, CDN for static assets |
| 100k+ users | Consider microservices for high-load components, sharding, dedicated analytics DB |

### Scaling Priorities

1. **First bottleneck:** Database queries for analytics reports → Add read replicas, implement caching
2. **Second bottleneck:** Video delivery during peak times → CDN optimization, adaptive bitrate streaming
3. **Third bottleneck:** Real-time features (chat, notifications) → Message queues, WebSocket scaling

## Anti-Patterns

### Anti-Pattern 1: Monolithic Analytics in Main Database

**What people do:** Run complex analytics queries directly on the production database.

**Why it's wrong:** Analytics queries (aggregations, joins across millions of rows) lock tables and degrade performance for all users.

**Do this instead:** Use a separate analytics database or data warehouse. Stream events to analytics service, keep production database for transactional queries only.

### Anti-Pattern 2: Client-Side Business Logic

**What people do:** Implement grading algorithms, enrollment rules, and progress calculations in the frontend.

**Why it's wrong:** Business logic in frontend can be bypassed, is inconsistent across platforms, and makes testing impossible.

**Do this instead:** All business logic belongs in the backend. Frontend should only handle UI state and display logic.

### Anti-Pattern 3: God Object for User Profile

**What people do:** Create a single User table with 50+ columns for every possible attribute.

**Why it's wrong:** Becomes unmaintainable, hard to query, and violates single responsibility.

**Do this instead:** Separate concerns: User (auth), Profile (personal info), Preferences (settings), Progress (learning data), Analytics (behavior).

## Integration Points

### External Services

| Service | Integration Pattern | Notes |
|---------|---------------------|-------|
| **Video Services** | API + Webhooks | Use webhooks for completion events, not polling |
| **Payment Gateways** | Idempotent API calls | Always verify webhooks, don't trust client-side payment confirmation |
| **Email Services** | Queue-based | Never send emails synchronously in request flow |
| **CDN** | Origin + Edge caching | Cache static assets at edge, dynamic content with short TTL |
| **Analytics** | Event streaming | Use message queues for high-volume event ingestion |

### Internal Boundaries

| Boundary | Communication | Notes |
|----------|---------------|-------|
| **Auth ↔ Core Services** | JWT claims + middleware | Don't pass full user object, pass claims |
| **Content ↔ Assessment** | Domain events | Quiz completion triggers content progress update |
| **Analytics ↔ All Services** | Event bus | Analytics should never block core operations |
| **Payment ↔ Enrollment** | Saga pattern | Handle payment + enrollment as distributed transaction |

## Masar X Architecture Comparison

### Current Masar X Architecture

Masar X uses a **client-side SPA with Supabase BaaS + Edge Functions** pattern:

```
┌─────────────────────────────────────────────────────────────────────┐
│                        Client (Browser)                              │
│                  React 18 + Vite SPA (PWA)                           │
├──────────────┬──────────────────┬────────────────┬──────────────────┤
│   Pages      │   Components     │   Contexts     │   Hooks          │
└──────────────┴──────────────────┴────────────────┴──────────────────┘
                          │
                          ▼
┌─────────────────────────────────────────────────────────────────────┐
│                        Lib Layer                                     │
│              [src/lib] — Supabase client, Gemini AI,                 │
│              Security analyzer, Shard router, Cloudinary             │
└─────────────────────────────────────────────────────────────────────┘
                          │
                          ▼
┌─────────────────────────────────────────────────────────────────────┐
│  Supabase BaaS                                                       │
│  ┌──────────────────┐  ┌──────────────────┐  ┌──────────────────┐  │
│  │  Auth             │  │  PostgreSQL DB    │  │  Edge Functions   │  │
│  │  RLS Policies     │  │  Realtime         │  │  Storage          │  │
│  └──────────────────┘  └──────────────────┘  └──────────────────┘  │
└─────────────────────────────────────────────────────────────────────┘
```

### Comparison with Typical Architecture

| Aspect | Typical LMS | Masar X | Gap/Opportunity |
|--------|-------------|---------|-----------------|
| **Deployment** | Multi-service (microservices or modular monolith) | Single SPA + BaaS | Simpler but less flexible |
| **Backend** | Custom API server | Supabase Edge Functions | Limited server-side logic |
| **Database** | Custom schema + migrations | Supabase PostgreSQL + RLS | Good, but manual SQL management |
| **Auth** | Custom or third-party | Supabase Auth | Solid, but limited SSO options |
| **Video** | Dedicated video service | Cloudinary + signed URLs | Basic; no adaptive streaming |
| **Analytics** | Dedicated analytics service | Client-side + Edge Functions | Limited; no event streaming |
| **Real-time** | WebSocket server | Supabase Realtime | Good for basic real-time |
| **AI/ML** | Dedicated service | Gemini via Edge Function | Basic integration |

### Recommendations for New Features

Based on typical architecture patterns, Masar X should consider:

1. **Analytics Event Streaming:** Implement event bus pattern for learning analytics. Currently analytics are scattered across client-side hooks and Edge Functions.

2. **CQRS for Reporting:** Separate read models for dashboards from write models for course management. Current architecture queries production database for everything.

3. **Video Infrastructure Upgrade:** Consider dedicated video service (Mux, FastPix) for adaptive streaming, analytics, and better mobile experience.

4. **AI Service Abstraction:** Create a proper AI service layer to support multiple providers and advanced features like recommendations.

5. **Payment Service Isolation:** Payment logic is currently mixed with enrollment. Consider dedicated payment service for better maintainability.

## Build Order Implications

Based on component dependencies, here's the recommended build order for new features:

### Phase 1: Foundation (No Dependencies)
1. **User Management** - Auth, profiles, roles
2. **Content Management** - Course structure, content storage
3. **Basic Assessment** - Simple quizzes, grading

### Phase 2: Core Features (Depend on Phase 1)
4. **Video Infrastructure** - Upload, playback, protection
5. **Payment Service** - Course purchases, subscriptions
6. **Notification Service** - Email, push notifications

### Phase 3: Intelligence (Depend on Phase 2)
7. **Analytics Engine** - Learning analytics, dashboards
8. **AI/ML Service** - Recommendations, adaptive learning
9. **Advanced Assessment** - Adaptive testing, question banks

### Critical Path
```
Auth → Content → Assessment → Video → Analytics → AI
```

### Masar X Current State
Masar X already has most Phase 1 and Phase 2 components implemented via Supabase. The gaps are:
- **Analytics:** Scattered across client-side hooks (needs event streaming)
- **AI:** Basic Gemini integration (needs proper service abstraction)
- **Video:** Cloudinary-based (needs adaptive streaming upgrade)

## Sources

- LMSpedia: "LMS Architecture Explained: The 2026 Complete Technical Guide" (2026-04-15)
- FastPix: "Site architecture and system design for an e-learning platform" (2026-02-27)
- DEV Community: "Building a Production-Ready LMS Platform" (2025-10-10)
- Hygraph: "Site architecture of an e-learning platform" (2026-01-21)
- Existing Masar X architecture analysis (2026-06-18)

---
*Architecture research for: Educational Platform (LMS/EdTech)*
*Researched: 2026-06-18*