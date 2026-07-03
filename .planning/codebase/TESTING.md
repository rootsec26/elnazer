# Testing Patterns

**Analysis Date:** 2026-06-18

## Test Framework

**Runner:**
- **None configured** — No test framework (Vitest, Jest, or other) is installed or configured in `package.json`
- No test runner scripts in `package.json` — only `dev`, `build`, `lint`, `preview`, `typecheck`
- No test configuration files: no `vitest.config.ts`, `jest.config.js`, or similar

**Assertion Library:**
- None — no testing libraries in dependencies

**Run Commands:**
```bash
# No test commands available
npm run lint          # ESLint only
npm run typecheck     # TypeScript type checking only
```

**Testing Dependencies:**
- Not present in `package.json` — no `vitest`, `jest`, `@testing-library/react`, `@testing-library/jest-dom`, `msw`, `playwright`, or `cypress`

## Test File Organization

**Location:**
- No test files exist in the codebase
- Searched patterns: `**/*.test.ts`, `**/*.test.tsx`, `**/*.spec.ts`, `**/*.spec.tsx` — all returned zero results

**Naming:**
- No convention established (no tests exist)

**Structure:**
```
# Expected structure if tests were added:
src/
  components/
    Header.tsx
    Header.test.tsx        # Co-located test
  hooks/
    useSummaries.ts
    useSummaries.test.ts   # Co-located test
  __tests__/               # Or separate directory
    components/
    hooks/
```

## Existing Manual Test Script

**File:** `scripts/test_signup.js`
- Simple Node.js script using `@supabase/supabase-js` directly
- Tests Supabase signup flow with hardcoded test data
- Not integrated into any test framework
- Run manually: `node scripts/test_signup.js`
- Uses `dotenv` for environment variables

## Code Quality Without Tests

**Static Analysis Available:**
- ESLint (`npm run lint`) — catches syntax errors, unused variables, React hooks rules
- TypeScript type checking (`npm run typecheck`) — catches type errors
- No runtime test coverage

**What's Covered by Type Checking:**
- Component prop types (interfaces defined inline)
- Database types generated from Supabase schema (`src/types/database.ts`)
- Hook return types inferred from useState/generics
- Supabase query types from `@supabase/supabase-js`

**What's NOT Covered:**
- Component rendering and behavior
- Hook logic and side effects
- API integration (Supabase calls)
- User interaction flows
- Error boundary behavior
- Auth flows
- Route navigation
- Edge cases in data transformation

## Recommended Testing Setup

**Framework:** Vitest (already has Vite, natural fit)

**Installation:**
```bash
pnpm add -D vitest @testing-library/react @testing-library/jest-dom @testing-library/user-event jsdom
```

**Configuration (vite.config.ts addition):**
```typescript
/// <reference types="vitest" />
export default defineConfig({
  // ...existing config
  test: {
    globals: true,
    environment: 'jsdom',
    setupFiles: './src/test/setup.ts',
    css: true,
  },
})
```

**Setup file (`src/test/setup.ts`):**
```typescript
import '@testing-library/jest-dom';
```

**Package.json scripts to add:**
```json
{
  "scripts": {
    "test": "vitest",
    "test:run": "vitest run",
    "test:coverage": "vitest run --coverage"
  }
}
```

## Test Patterns to Follow

**Component Tests:**
```typescript
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { SummaryCard } from './SummaryCard';

describe('SummaryCard', () => {
  it('renders title and description', () => {
    render(<SummaryCard id="1" title="Test Summary" description="A test" />);
    expect(screen.getByText('Test Summary')).toBeInTheDocument();
    expect(screen.getByText('A test')).toBeInTheDocument();
  });

  it('calls onDownload when download button clicked', async () => {
    const onDownload = vi.fn();
    render(
      <SummaryCard id="1" title="Test" downloadUrl="http://example.com" onDownload={onDownload} />
    );
    await userEvent.click(screen.getByText('Download'));
    expect(onDownload).toHaveBeenCalled();
  });
});
```

**Hook Tests:**
```typescript
import { renderHook, waitFor } from '@testing-library/react';
import { useSummaries } from './useSummaries';
import { wrapper } from '../test/test-utils';

describe('useSummaries', () => {
  it('fetches summaries on mount', async () => {
    const { result } = renderHook(() => useSummaries(), { wrapper });
    await waitFor(() => expect(result.current.loading).toBe(false));
    expect(result.current.summaries).toBeDefined();
  });
});
```

**Mocking Supabase:**
```typescript
// src/test/mocks/supabase.ts
import { vi } from 'vitest';

export const mockSupabase = {
  from: vi.fn(() => ({
    select: vi.fn().mockReturnThis(),
    insert: vi.fn().mockReturnThis(),
    update: vi.fn().mockReturnThis(),
    delete: vi.fn().mockReturnThis(),
    eq: vi.fn().mockReturnThis(),
    order: vi.fn().mockReturnThis(),
    single: vi.fn().mockResolvedValue({ data: null, error: null }),
  })),
  auth: {
    getSession: vi.fn().mockResolvedValue({ data: { session: null } }),
    onAuthStateChange: vi.fn().mockReturnValue({ data: { subscription: { unsubscribe: vi.fn() } } }),
  },
};
```

## Priority Test Targets

**High Priority (critical user flows):**
- `src/contexts/AuthContext.tsx` — Auth state, sign in/out, admin verification
- `src/components/AuthGuard.tsx` — Route protection logic
- `src/hooks/useSummaries.ts` — Data fetching with caching and deduplication
- `src/hooks/useNotifications.ts` — Real-time notification handling
- `src/lib/queryCache.ts` — Cache TTL and invalidation logic
- `src/lib/analytics.ts` — Event tracking mapping

**Medium Priority (feature logic):**
- `src/hooks/useQuizzes.ts` — Quiz CRUD operations
- `src/hooks/useGamification.ts` — Gamification logic
- `src/components/NotificationBell.tsx` — Notification UI interactions
- `src/components/SummaryCard.tsx` — Card interactions and analytics tracking
- `src/utils/sanitize.ts` — Input sanitization

**Low Priority (UI-only):**
- `src/components/Header.tsx` — Navigation rendering
- `src/components/Layout.tsx` — Layout wrapper
- `src/pages/HomePage.tsx` — Page composition

## Coverage Requirements

**Current:** None enforced — no test framework exists

**Recommended Targets:**
- Statements: 60% minimum (start with critical paths)
- Branches: 50% minimum
- Functions: 70% minimum
- Lines: 60% minimum

**View Coverage:**
```bash
pnpm test:coverage
# Opens HTML report in coverage/index.html
```

## Test Types

**Unit Tests:**
- Scope: Individual hooks, utility functions, pure logic
- Approach: Mock Supabase, test return values and state changes
- Example: Testing `queryCache.get()` returns null on expired entries

**Integration Tests:**
- Scope: Component + hook interactions, context providers
- Approach: Render with providers, simulate user flows
- Example: Testing AuthGuard redirects unauthenticated users

**E2E Tests:**
- Framework: Not configured (recommend Playwright if needed)
- Scope: Full user journeys (signup, login, browse summaries)
- Priority: Low — unit/integration tests provide more value per effort for this codebase

## Common Testing Utilities

**Test Wrappers (to create):**
```typescript
// src/test/test-utils.tsx
import { ReactNode } from 'react';
import { BrowserRouter } from 'react-router-dom';
import { AuthProvider } from '../contexts/AuthContext';
import { ThemeProvider } from '../contexts/ThemeContext';

export function TestWrapper({ children }: { children: ReactNode }) {
  return (
    <BrowserRouter>
      <ThemeProvider>
        <AuthProvider>{children}</AuthProvider>
      </ThemeProvider>
    </BrowserRouter>
  );
}
```

**MSW for API Mocking (recommended):**
```bash
pnpm add -D msw
```
```typescript
// src/test/mocks/handlers.ts
import { http, HttpResponse } from 'msw';
import { setupServer } from 'msw/node';

export const handlers = [
  http.get('/api/summaries', () => {
    return HttpResponse.json([{ id: '1', title: 'Test Summary' }]);
  }),
];

export const server = setupServer(...handlers);
```

---

*Testing analysis: 2026-06-18*
