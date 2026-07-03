# Stack Research

**Domain:** Educational Platform (LMS)
**Researched:** 2026-06-18
**Confidence:** HIGH (versions verified via Context7 CLI + official sources)

## Executive Summary

Masar X runs on a **React 18 + Vite 5 + Supabase** stack that is architecturally sound but 1-2 major versions behind on core libraries. The 2025-2026 standard for educational platforms is **React 19 + Vite 8 + Tailwind CSS v4 + shadcn/ui**, with Supabase as the backend BaaS. The current stack is production-ready and stable — upgrades are recommended for new features (form actions, React Compiler, CSS-first config) but not urgent blockers.

**Critical finding:** React Router v7+ introduces a "data router" architecture with loaders/actions that could eliminate much of the manual data-fetching boilerplate in the current codebase. This is the single highest-impact upgrade.

## Recommended Stack

### Core Technologies

| Technology | Version | Purpose | Why Recommended |
|------------|---------|---------|-----------------|
| React | 19.2.x | UI framework | Stable since Dec 2024. Adds `useActionState`, `useFormStatus`, `useEffectEvent`, Server Components, Activity component. Form hooks simplify quiz/enrollment forms. React Compiler opt-in available. **Confidence: HIGH** |
| Vite | 8.0.x | Build tool & dev server | Released March 2026. 97% faster cold starts via Rolldown (Rust-based bundler). @vitejs/plugin-react v6 drops Babel dependency. Baseline target: Chrome 111+, Firefox 114+, Safari 16.4+. **Confidence: HIGH** |
| Tailwind CSS | 4.3.x | Utility-first CSS | Major rewrite: CSS-first config (no tailwind.config.js), 3x faster builds, container queries, 3D transforms, `field-sizing` utility, `inset-shadow-*`/`inset-ring-*` for layered shadows. Native @theme directive. **Confidence: HIGH** |
| Supabase (supabase-js) | 2.57.x | Backend-as-a-Service | Already in use. Edge Functions now support Deno 2.1, persistent S3 storage, 97% faster boot times (Launch Week 15, July 2025). Realtime, Auth, Storage, RLS all mature. **Confidence: HIGH** |
| React Router | 7.17.x | Client-side routing | "Data router" architecture with loaders/actions eliminates manual fetch-in-useEffect pattern. `createBrowserRouter` + `RouterProvider` API. Backward-compatible upgrade from v6. v8 RC available (non-breaking). **Confidence: HIGH** |
| TypeScript | 5.5+ | Type safety | Already in use. No change needed. |

### Supporting Libraries

| Library | Version | Purpose | When to Use |
|---------|---------|---------|-------------|
| shadcn/ui | latest (CLI v4) | Accessible component library | Replace ad-hoc UI components. Copy-paste model = full ownership. Built on Radix UI + Tailwind v4. Presets for instant theming. Use for: buttons, cards, dialogs, forms, tables, navigation. **Confidence: HIGH** |
| @tanstack/react-query | 5.x | Server state management | Replace manual cache invalidation + LRU cache. Handles refetching, optimistic updates, background sync. Pairs with React Router loaders. Use for: all Supabase data fetching. **Confidence: HIGH** |
| Zustand | 5.x | Client state management | Replace Context + hooks for global state (theme, auth, UI state). Simpler than Redux, lighter than Context. 1.1kB gzipped. Use for: theme toggle, sidebar state, auth session cache. **Confidence: HIGH** |
| Framer Motion | 12.x | Animations | Already in use (v11). Upgrade for LayoutGroup improvements, scroll-linked animations. Use for: page transitions, card hover effects, quiz progress animations. **Confidence: MEDIUM** |
| Lucide React | latest | Icon library | Already in use. Continue. **Confidence: HIGH** |
| KaTeX | 0.16.x | LaTeX rendering | Already in use. Continue for math formulas. **Confidence: HIGH** |
| Recharts | 2.x | Charts/visualization | Already in use (v3.8). Continue for analytics dashboards. **Confidence: HIGH** |
| React Hot Toast | 2.x | Toast notifications | Already in use. Continue. Consider shadcn Sonner as alternative for consistency. **Confidence: MEDIUM** |
| DOMPurify | 3.x | XSS protection | Already in use. Continue. **Confidence: HIGH** |
| @google/generative-ai | latest | AI chat backend | Already in use via Edge Functions. Continue. **Confidence: HIGH** |

### Development Tools

| Tool | Purpose | Notes |
|------|---------|-------|
| pnpm | Package manager | Already in use. Faster than npm, strict dependency resolution. |
| ESLint 9+ | Linting | Flat config already in use. Upgrade to latest for React 19 rules. |
| Vercel | Deployment | Already in use. No change needed. |
| GitHub Actions | CI/CD | Add for automated testing, linting, type checking. |
| Vitest | Unit testing | **NOT currently configured.** Add for test coverage. Vitest integrates natively with Vite. |
| Playwright | E2E testing | Add for quiz flow, enrollment, auth testing. |

## Current vs. Recommended Versions

| Package | Current | Latest | Gap | Upgrade Priority |
|---------|---------|--------|-----|------------------|
| react | 18.3.1 | 19.2.x | 1 major | **HIGH** — Form actions, Activity, useEffectEvent |
| react-dom | 18.3.1 | 19.2.x | 1 major | **HIGH** — Matches React |
| vite | 5.4.2 | 8.0.x | 3 major | **MEDIUM** — Rolldown bundler, faster builds |
| tailwindcss | 3.4.1 | 4.3.x | 1 major | **MEDIUM** — CSS-first config, performance |
| react-router-dom | 6.28.0 | 7.17.x | 1 major | **HIGH** — Data router, loaders/actions |
| @vitejs/plugin-react | (v4) | 6.0.x | 2 major | **HIGH** — Oxc transform, no Babel |
| framer-motion | 11.0.0 | 12.x | 1 major | **LOW** — Optional improvements |
| @supabase/supabase-js | 2.57.4 | 2.57.x | minor | **LOW** — Already current |
| recharts | 3.8.1 | 3.x | minor | **LOW** — Already current |

## What NOT to Use

| Avoid | Why | Use Instead |
|-------|-----|-------------|
| Next.js | SPA architecture is locked decision. Next.js adds SSR/SSG complexity not needed here. Supabase handles all backend concerns. | **Keep Vite + React Router** — simpler, faster dev iteration, matches existing architecture |
| Redux / Redux Toolkit | Overkill for this scale. Context + hooks already works. | **Zustand** (1.1kB) or keep Context for simple cases |
| Prisma / Drizzle ORM | Manual SQL migrations are locked. Supabase provides schema directly. | **Keep manual SQL** — full control, no migration tool overhead |
| Material UI / Chakra UI | Opinionated styling conflicts with Tailwind. Large bundle. | **shadcn/ui** — own the code, Tailwind-native, Radix primitives |
| Socket.io | Supabase Realtime already handles live updates. Adding Socket.io duplicates infrastructure. | **Supabase Realtime** — already integrated, no extra server |
| MongoDB | Supabase provides PostgreSQL. Adding MongoDB splits data layer. | **PostgreSQL via Supabase** — RLS, Edge Functions, full-text search |
| AWS S3 / CloudFront | Supabase Storage handles file uploads. Cloudinary already integrated. | **Keep Cloudinary + Supabase Storage** — existing integration works |

## Upgrade Path Recommendations

### Phase 1: Low-Risk Upgrades (do first)
1. **React 18 → 19** — Mostly backward-compatible. Run `npx codemod react/19/upgrade-references` for automatic fixes. Test form submissions, effects cleanup.
2. **@vitejs/plugin-react → v6** — Drop Babel, use Oxc. Faster builds. Requires Vite 8.
3. **Vite 5 → 8** — Upgrade plugin-react first, then Vite. Test build output, chunk splitting.

### Phase 2: Architecture Improvements
4. **React Router 6 → 7** — Migrate from `<BrowserRouter>` to `createBrowserRouter`. Convert data fetching to loaders. This eliminates most `useEffect` + `useState` fetch patterns.
5. **Add @tanstack/react-query** — Replace manual cache management. Handles refetching, deduplication, optimistic updates.

### Phase 3: UI Modernization
6. **Tailwind CSS 3 → 4** — CSS-first config migration. Update `tailwind.config.js` → CSS `@theme` directive. Test all custom colors, dark mode, RTL.
7. **Adopt shadcn/ui** — Replace ad-hoc components. Start with: Button, Card, Dialog, Input, Table, Toast.

### Phase 4: Quality & Testing
8. **Add Vitest** — Unit tests for utilities, hooks, services.
9. **Add Playwright** — E2E tests for critical flows (auth, quiz, enrollment).

## Stack Patterns by Variant

**If adding AI tutoring features:**
- Use Supabase Edge Functions + Google Gemini (already integrated)
- Add streaming responses via Edge Function WebSocket relay (documented in Supabase Launch Week 13)
- Consider: Vercel AI SDK for streaming UI if moving beyond Gemini

**If adding video hosting:**
- Use Mux or Cloudflare Stream (not native hosting — noted as "separate backlog item")
- Supabase Storage for thumbnails/metadata only
- Edge Functions for signed URL generation (already implemented)

**If adding mobile app:**
- React Native + Expo (noted in PROJECT.md as out of scope)
- Share types/packages via monorepo structure
- Supabase client works identically in React Native

**If scaling to 10K+ concurrent users:**
- Supabase connection pooling (PgBouncer) for database
- Redis via Upstash (already integrated for rate limiting)
- CDN for static assets (Vercel Edge Network)
- Edge Functions for compute-heavy operations

## Version Compatibility

| Package A | Compatible With | Notes |
|-----------|-----------------|-------|
| react@19.2.x | react-dom@19.2.x | Must match major version |
| react@19.2.x | react-router@7.17.x | React 19 supported since RR 7.0 |
| react@19.2.x | @tanstack/react-query@5.x | Full React 19 support |
| react@19.2.x | framer-motion@12.x | React 19 compatible |
| react@19.2.x | shadcn/ui (latest) | Fully compatible (Nov 2024) |
| vite@8.0.x | @vitejs/plugin-react@6.0.x | Required pairing |
| vite@8.0.x | tailwindcss@4.3.x | PostCSS plugin or Vite plugin |
| tailwindcss@4.3.x | shadcn/ui (latest) | Designed for Tailwind v4 |
| supabase-js@2.57.x | @supabase/ssr@0.6.x | Current project setup |

## Sources

- Context7: `/reactjs/react.dev` — React 19.2 release notes, useEffectEvent, Activity component
- Context7: `/supabase/supabase` — Edge Functions Deno 2.1, persistent storage, launch week 15
- Context7: `/vitejs/vite` — Vite 8.0.0 release (March 2026), @vitejs/plugin-react v6
- Context7: `/tailwindlabs/tailwindcss.com` — Tailwind CSS v4.3.0, CSS-first config
- npm registry: react-router@7.17.0, react-router-dom@7.17.0 (June 2026)
- npm registry: shadcn CLI v4 (March 2026), GitHub Registries (June 2026)
- CHI Software: "EdTech Platform Stack: Key Technologies for Modern Learning" (Jan 2026) — architecture patterns, AI integration
- DEV Community: "Building a Production-Ready LMS Platform" (Oct 2025) — NestJS/Next.js stack comparison
- Official: reactrouter.com — React Router 8.0 RC announcement, non-breaking upgrade from v7
- Official: supabase.com/docs — Edge Functions persistent storage, Deno 2.1 support

---

*Stack research for: Masar X Educational Platform*
*Researched: 2026-06-18*
