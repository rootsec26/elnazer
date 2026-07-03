# Coding Conventions

**Analysis Date:** 2026-06-18

## Naming Patterns

**Files:**
- React components: `PascalCase.tsx` — e.g., `SummaryCard.tsx`, `NotificationBell.tsx`, `AuthGuard.tsx`
- Custom hooks: `camelCase.ts` with `use` prefix — e.g., `useSummaries.ts`, `useNotifications.ts`, `useAnalytics.ts`
- Utility/library files: `camelCase.ts` — e.g., `queryCache.ts`, `analytics.ts`, `currentUser.ts`
- Context files: `PascalCase.tsx` with `Context` suffix — e.g., `AuthContext.tsx`, `ThemeContext.tsx`, `GlossaryContext.tsx`
- Type definition files: `camelCase.ts` — e.g., `database.ts`, `teacherDashboard.ts`
- Constants files: `camelCase.ts` — e.g., `subjects.ts`, `units.ts`, `notifications.ts`
- Pages: `PascalCase.tsx` with `Page` suffix — e.g., `HomePage.tsx`, `LoginPage.tsx`, `ProfilePage.tsx`
- CSS files: `kebab-case.css` — e.g., `content-protection.css`

**Functions:**
- camelCase — e.g., `fetchSummaries`, `handleSignOut`, `trackEvent`, `checkBanStatus`
- Event handlers: `handle` prefix — e.g., `handleSignOut`, `handleNavigate`, `handleEditSummary`
- Boolean getters: `is`/`has`/`can` prefix — e.g., `isAdmin`, `hasTrackedView`, `canEditSummary`
- Async functions: No special prefix, use `async/await` — e.g., `fetchNotifications`, `updateStatus`

**Variables:**
- camelCase — e.g., `isLoading`, `unreadCount`, `adminRole`, `banStatus`
- Constants (module-level): `UPPER_SNAKE_CASE` for true constants — e.g., `SUBJECT_ICONS`, `PREDEFINED_SUBJECTS`
- State variables: Descriptive names — e.g., `isMobileMenuOpen`, `showSplash`, `displaySummaries`

**Types:**
- PascalCase for interfaces and type aliases — e.g., `AuthContextType`, `BanStatus`, `NotificationBellProps`
- Props interfaces: Component name + `Props` suffix — e.g., `SummaryCardProps`, `NotificationBellProps`
- Database types: Generated from Supabase schema in `src/types/database.ts` — e.g., `Summary`, `QuizWithRatings`, `Profile`
- Use `interface` for object shapes, `type` for unions/intersections and database exports

## Code Style

**Formatting:**
- Tool: No dedicated formatter configured (no Prettier/Biome)
- Indentation: 2 spaces
- Semicolons: Used consistently
- Quotes: Double quotes for JSX attributes, single quotes for JS strings (mixed in practice)
- Trailing commas: Used in multi-line structures

**Linting:**
- ESLint with flat config (`eslint.config.js`)
- Extends: `@eslint/js` recommended + `typescript-eslint` recommended
- Plugins: `eslint-plugin-react-hooks`, `eslint-plugin-react-refresh`
- Key rules:
  - `@typescript-eslint/no-explicit-any`: warn
  - `@typescript-eslint/no-unused-vars`: warn (with `argsIgnorePattern: '^_'`)
  - `@typescript-eslint/prefer-optional-chain`: warn
  - `react-hooks/exhaustive-deps`: warn
  - `react-refresh/only-export-components`: warn (with `allowConstantExport: true`)
  - `no-console`: warn (allows `console.warn` and `console.error`)
- Stylelint configured for CSS (`stylelint-config-standard`) with Tailwind at-rule exceptions

**TypeScript:**
- Target: ES2020
- Module: ESNext with bundler resolution
- Strict mode: NOT enabled (no `strict: true` in tsconfig)
- JSX: `react-jsx`
- `any` usage: Warned by ESLint but present in codebase (e.g., `useAuthUser.ts` returns `any`)

## Import Organization

**Order:**
1. React/library imports — e.g., `import { useState, useEffect } from "react"`
2. Third-party imports — e.g., `import { motion, AnimatePresence } from "framer-motion"`
3. Internal hooks/contexts — e.g., `import { useAuth } from "../contexts/AuthContext"`
4. Internal components — e.g., `import { NotificationBell } from "./NotificationBell"`
5. Internal types — e.g., `import { SummaryWithRatings } from "../types/database"`
6. Internal utilities — e.g., `import { openSecureLink } from "../utils/sanitize"`
7. Styles — e.g., `import "./index.css"`

**Path Aliases:**
- No path aliases configured — all imports use relative paths (`../`, `./`)
- `tsconfig.app.json` sets `baseUrl: "."` but no `paths` mapping

**Barrel Exports:**
- Used in component subdirectories via `index.ts` files — e.g., `src/components/ui/index.ts`, `src/components/access/index.ts`, `src/components/course/index.ts`
- Pattern: Re-export named exports from individual files
- Not all component directories use barrel files (most top-level components are imported directly)

## Error Handling

**Patterns:**
- **try/catch with console.error**: Most common pattern in hooks and async functions
  ```typescript
  try {
    const { data, error } = await supabase.from("summaries").select("*");
    if (error) throw error;
    setSummaries(data);
  } catch (error) {
    console.error("Error fetching summaries:", error);
  }
  ```
- **Throw for caller handling**: Used in `signIn`, `signUp`, and critical auth operations
  ```typescript
  if (error) throw error;
  ```
- **ErrorBoundary**: Class component at `src/components/ErrorBoundary.tsx` catches render errors globally
- **Global error handlers**: `src/main.tsx` registers `window.error` and `unhandledrejection` listeners
- **Silent failures**: Some non-critical operations swallow errors with empty catch blocks
- **User-facing errors**: Some use `alert()` for destructive operations (e.g., `useQuizzes.ts` line 79)

**When to throw vs console.error:**
- Throw: Authentication operations, data mutations that callers must handle
- console.error: Fetch failures, analytics logging, non-critical background operations

## Logging

**Framework:** `console` only (no structured logging library)

**Patterns:**
- `console.error` for errors — allowed by ESLint `no-console` rule
- `console.warn` for non-critical warnings — allowed by ESLint
- `console.log` for debug info — warned by ESLint, present in some files (should be removed)
- Production builds strip `console.log`, `console.info`, `console.debug` via Terser config in `vite.config.ts`
- Analytics logging to Supabase `system_logs` table via `src/lib/analytics.ts` `AnalyticsService`

## Comments

**When to Comment:**
- Block comments above complex sections (e.g., auth flow, admin verification)
- Inline comments explaining WHY, not WHAT — e.g., `// Skip splash screen on auth callback pages (white screen fix)`
- Arabic comments appear in some hooks (e.g., `useNotifications.ts`) explaining business logic
- JSDoc-style comments on service methods in `src/lib/analytics.ts` and `src/lib/queryCache.ts`
- TODO comments for planned work — e.g., `// TODO: In production, send to error reporting service like Sentry`

**Style:**
- Single-line `//` for brief notes
- Multi-line `/* */` rarely used
- Section dividers: `// ============================================================` in barrel files

## Function Design

**Size:** Components range from 60 lines (small UI) to 600+ lines (complex pages like `AuthContext.tsx`, `Header.tsx`). No enforced maximum.

**Parameters:**
- Destructure props in function signature for components
- Use typed parameters for hooks — e.g., `async (skipCache = false)`
- Optional params with `?` in interfaces, default values in destructuring

**Return Values:**
- Hooks return object with state + methods — e.g., `{ summaries, loading, fetchSummaries, editSummary }`
- Components return JSX.Element
- Async functions return Promises with explicit types

## Module Design

**Exports:**
- Named exports for components: `export const Header = React.memo(function Header() {...})`
- Default exports for pages: `export default function HomePage() {...}`
- Named exports for hooks: `export function useSummaries() {...}`
- Named exports for utilities: `export const queryCache = QueryCache.getInstance()`
- `React.memo` used on performance-critical components — e.g., `Header.tsx`, `SummaryCard.tsx`
- `React.forwardRef` used on UI primitives — e.g., `Button.tsx`

**Barrel Files:**
- `src/components/ui/index.ts` — UI primitives (Button, Card, Input, etc.)
- `src/components/access/index.ts` — Access code system components
- `src/components/course/index.ts` — Course-related components + types
- `src/components/teacher/index.ts` — Teacher dashboard components
- `src/components/ai/index.ts` — AI monitoring components

## Styling Conventions

**Framework:** Tailwind CSS v3.4 with class-based dark mode

**Brand Colors (defined in `tailwind.config.js`):**
- `brand-black`: #050505 (backgrounds)
- `brand-navy`: #111111 (cards, surfaces)
- `brand-gold`: #F59E0B (primary accent)
- `brand-gold-bright`: #FBBF24 (hover states)
- `brand-blue`: #3B82F6 (secondary actions)
- `brand-gray`: #9CA3AF (muted text)

**CSS Variables (in `src/index.css`):**
- HSL-based design tokens: `--background`, `--foreground`, `--primary`, etc.
- Used by Tailwind via `hsl(var(--token))` pattern

**Component Styling:**
- Tailwind utility classes inline
- Template literals for conditional classes: `` className={`base ${condition ? 'active' : 'inactive'}`} ``
- Framer Motion for animations: `motion.div`, `AnimatePresence`
- Icons: `lucide-react` exclusively

## Anti-Patterns to Avoid

**Don't use `any` type:**
- ESLint warns on `@typescript-eslint/no-explicit-any`
- Use proper types from `src/types/database.ts` or define interfaces
- Exception: `useAuthUser.ts` returns `any` — avoid this pattern

**Don't use `console.log` in production code:**
- ESLint warns, Terser strips it in production
- Use `console.error` or `console.warn` for intentional output

**Don't inline complex styles:**
- Prefer Tailwind classes
- Use `brand-*` color tokens for consistency

---

*Convention analysis: 2026-06-18*
