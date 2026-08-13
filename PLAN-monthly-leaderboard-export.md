# Plan: Fix Missing Named Export in MonthlyLeaderboard.tsx

## Root Cause

`MonthlyLeaderboard.tsx` line 227 has **only a default export**:
```tsx
export default function MonthlyLeaderboard() {
```

But **two consumers** expect a **named export**:

| File | Line | Import Style |
|---|---|---|
| `src/pages/MonthlyLeaderboardPage.tsx` | 3 | `import { MonthlyLeaderboard } from '../components/MonthlyLeaderboard'` |
| `src/pages/AdminDashboard.tsx` | 42 | `.then(m => ({ default: m.MonthlyLeaderboard }))` |

Both resolve to `undefined` at runtime, causing the crash.

## Fix

**File: `src/components/MonthlyLeaderboard.tsx`**

Change line 227 from:
```tsx
export default function MonthlyLeaderboard() {
```
To:
```tsx
export function MonthlyLeaderboard() {
```

Then add at the end of the file (after the closing `}`):
```tsx
export default MonthlyLeaderboard;
```

This matches the pattern used by `Leaderboard.tsx` and other sibling components that provide both named + default exports.

## Verification

1. Run `pnpm build` to confirm no type/export errors
2. Check that the crash is resolved on the Monthly Leaderboard page and Admin Dashboard
