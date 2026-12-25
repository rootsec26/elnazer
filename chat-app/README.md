# الناظر شات — Al-Nazir Chat (standalone chat app)

A mobile-first chat app that reuses the platform's chat stack **unchanged**:

- Same Supabase project (`VITE_SUPABASE_URL` / `VITE_SUPABASE_ANON_KEY` from the repo-root `.env.local`).
- Same AES-256-GCM encrypted gateway (`community-messages` Edge Function) via `src/lib/communityApi.ts`.
- Same DM request + private-code verification flow via `src/lib/dmApi.ts`.
- Same activation gate (`get_my_activation_status` RPC): pending/rejected/suspended accounts are blocked and directed to the platform.
- Google OAuth only; redirect lands on `/chat/` on the same origin, so the session cookie is shared with the main app.

## Layout

- `chat-app/` — Vite + React + TS app. Imports platform modules from `../src` through `src/shared.ts` (no code duplication).
- Build output → `dist/chat/` inside the main app's `dist`, served at `https://elnazer.vercel.app/chat/`.
- Android wrapper → `/e/projectMido/alnazir-chat-twa` (Bubblewrap-style TWA project, package `com.alnazir.chat`, start URL `/chat/`).

## Commands (from repo root)

```bash
pnpm run dev:chat      # dev server → http://localhost:3000/chat/
pnpm run build:chat    # production build → dist/chat/
pnpm run build         # main platform build (run build:chat AFTER it — it wipes dist/)
```

Vercel `buildCommand` already runs `pnpm run build && pnpm run build:chat`.

## Android APK

The TWA project lives outside the repo at `E:/projectMido/alnazir-chat-twa`:

```bash
cd /e/projectMido/alnazir-chat-twa
./gradlew.bat assembleDebug   # → app/build/outputs/apk/debug/app-debug.apk
```

Signing key for release: `E:/projectMido/android-keystores/alnazir-chat.keystore`
(alias `alnazir-chat`, store/key password in the same folder convention as `alnazir.keystore`).
Its SHA-256 fingerprint is already registered in `public/.well-known/assetlinks.json`
for `com.alnazir.chat` — required for full TWA (no URL bar). Deploy the site first,
then verify Digital Asset Links at
`https://elnazer.vercel.app/.well-known/assetlinks.json`.

## Supabase dashboard checklist

- Authentication → URL Configuration → Redirect URLs: add `https://elnazer.vercel.app/chat/**`
  (and `http://localhost:3000/chat/**` for local dev) if not covered by an existing wildcard.
