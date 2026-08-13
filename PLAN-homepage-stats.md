# Plan: Connect Homepage Stats to Real Supabase Data

## Problem Analysis

The "About Al-Nazir Platform" section in `src/pages/HomePage.tsx` shows `--` for stats. There are two issues:

1. **Hardcoded `--` on the 4th banner stat** (line 380): The "Interactive Learning" stat has `value: "--"` hardcoded — it never receives live data, even though the `quizzes` count is already being fetched and stored in `liveStats.quizzes`.

2. **All stats show `--` during loading** (by design): The `formatStat` function returns `"--"` while `liveStats.loading === true`. This is expected behavior — the `--` disappears once the Supabase queries resolve. If the user is seeing `--` permanently, it likely means the queries are failing silently (the catch block sets `loading: false` but values stay at 0, which renders `"0"`, not `"--"`).

## Changes Required

### File: `src/pages/HomePage.tsx`

**Change 1: Fix the hardcoded 4th banner stat (line 380)**

Replace:
```tsx
{
  icon: Trophy,
  value: "--",
  label: "Interactive Learning",
  ...
}
```

With:
```tsx
{
  icon: Trophy,
  value: formatStat(liveStats.quizzes, liveStats.loading),
  label: "Interactive Learning",
  ...
}
```

This connects the already-fetched `quizzes` count to the banner stat.

**No other changes needed.** The data fetching is already correct:
- `profiles` → students count (with `-1` to exclude admin)
- `unit_videos` → video lessons count
- `summaries` → study materials count  
- `quizzes` → quizzes count (already fetched, just not wired to the banner)

The `formatStat` function correctly handles: loading → `"--"`, zero → `"0"`, 1000+ → `"XK+"`, otherwise → `"N"`.

## Verification

1. Run `npm run build` (or `pnpm build`) to verify no type errors
2. Open the homepage — stats should show `--` briefly, then real numbers
3. The 4th banner stat should now show the quizzes count instead of permanent `--`
