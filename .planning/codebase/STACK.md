# Technology Stack

**Analysis Date:** 2026-06-18

## Languages

**Primary:**
- TypeScript 5.5.3 - Frontend application code (React components, hooks, services, utilities)
- SQL - Database schema, migrations, RLS policies, RPC functions

**Secondary:**
- JavaScript (ES modules) - Vite config, ESLint config, Tailwind config
- CSS - Styling with Tailwind CSS and custom CSS variables
- Deno/TypeScript - Supabase Edge Functions (server-side runtime)

## Runtime

**Environment:**
- Browser (ES2020 target) - Single Page Application
- Deno - Supabase Edge Functions (serverless functions)

**Package Manager:**
- pnpm (primary, used in Vercel build: `pnpm install && pnpm run build`)
- npm (also supported: `npm run dev`, `npm run build`)
- Lockfile: Not committed to repo (pnpm-lock.yaml not found)

## Frameworks

**Core:**
- React 18.3.1 - UI component library
- React DOM 18.3.1 - Browser rendering
- React Router DOM 6.28.0 - Client-side routing (SPA with BrowserRouter)
- Vite 5.4.2 - Build tool and dev server

**Styling:**
- Tailwind CSS 3.4.1 - Utility-first CSS framework
- PostCSS 8.4.3 - CSS processing
- Autoprefixer 10.4.18 - CSS vendor prefixing
- CSS Custom Properties (HSL-based design tokens)

**Serverless/Edge:**
- Supabase Edge Functions (Deno runtime) - Server-side logic
- Vercel Serverless Functions - API routes (e.g., `api/signup.ts`)

**Testing:**
- Not detected (no test framework configured)

**Build/Dev:**
- Vite 5.4.2 - Dev server (port 5173) and production build
- Terser - JavaScript minification (aggressive: 3 passes, drop console, unsafe optimizations)
- vite-plugin-compression - Gzip compression for assets
- vite-plugin-pwa 1.2.0 - Progressive Web App support (manifest, service worker)

## Key Dependencies

**Critical:**
- `@supabase/supabase-js` 2.57.4 - Supabase client (database, auth, realtime, storage)
- `@supabase/ssr` 0.6.0 - Server-side rendering support for Supabase (cookie-based auth)
- `react` 18.3.1 + `react-dom` 18.3.1 - Core UI framework
- `react-router-dom` 6.28.0 - Client-side routing

**AI/ML:**
- `@google/generative-ai` 0.24.1 - Google Gemini AI SDK (used via Edge Functions, not directly on client)
- `@tensorflow/tfjs` 4.22.0 - TensorFlow.js for face detection
- `@tensorflow-models/face-landmarks-detection` 1.0.6 - Face landmark detection
- `@mediapipe/face_mesh` 0.4.x - MediaPipe face mesh
- `@mediapipe/pose` 0.5.x - MediaPipe pose detection
- `face-api.js` 0.22.2 - Face API for emotion detection

**UI/UX:**
- `lucide-react` 0.344.0 - Icon library
- `framer-motion` 11.0.0 - Animations
- `react-hot-toast` 2.6.0 - Toast notifications
- `recharts` 3.8.1 - Chart/data visualization
- `katex` 0.16.27 - LaTeX rendering for mathematical formulas
- `dompurify` 3.4.0 - HTML sanitization

**Utilities:**
- `uuid` 13.0.0 - UUID generation
- `lru-cache` 10.2.0 - LRU caching

## Configuration

**Environment Variables (Client-side via Vite):**
- `VITE_SUPABASE_URL` - Supabase project URL
- `VITE_SUPABASE_ANON_KEY` - Supabase anonymous/public key
- `VITE_SUPABASE_SHARD_*_URL` / `VITE_SUPABASE_SHARD_*_ANON_KEY` - Database shard configs (10 shards across 3 regions)

**Environment Variables (Server-side via Supabase Edge Functions):**
- `SUPABASE_URL` - Supabase project URL
- `SUPABASE_SERVICE_ROLE_KEY` - Supabase service role key
- `GENERAL_API_KEY_1`, `GENERAL_API_KEY_2`, `GENERAL_API_KEY_3` - Gemini API keys (key rotation)
- `GEMINI_API_KEY` - Personal Gemini API key (optional)
- `CLOUDINARY_CLOUD_NAME` - Cloudinary cloud name
- `CLOUDINARY_API_KEY` - Cloudinary API key
- `CLOUDINARY_API_SECRET` - Cloudinary API secret
- `CLOUDINARY_UPLOAD_PRESET` - Cloudinary upload preset
- `CLOUDINARY_WEBHOOK_KEY` - Cloudinary webhook authentication key
- `UPSTASH_REDIS_REST_URL` + `UPSTASH_REDIS_REST_TOKEN` - Redis for rate limiting (security analyzer)

**Environment Variables (Vercel Serverless):**
- `SUPABASE_SERVICE_ROLE_KEY` - For `api/signup.ts` server-side user creation

**Build Config Files:**
- `vite.config.ts` - Vite configuration (plugins, build optimization, chunk splitting)
- `tsconfig.json` - TypeScript config (references `tsconfig.app.json` and `tsconfig.node.json`)
- `tsconfig.app.json` - App TypeScript config (ES2020, React JSX, bundler mode)
- `tsconfig.node.json` - Node TypeScript config
- `tailwind.config.js` - Tailwind CSS configuration (dark mode, custom colors, fonts)
- `eslint.config.js` - ESLint flat config (TypeScript + React hooks rules)
- `.stylelintrc.json` - Stylelint config (Tailwind at-rule support)
- `vercel.json` - Vercel deployment config (rewrites, security headers, CSP)
- `.npmrc` - npm configuration

**Deployment:**
- Vercel - Hosting platform
- Build command: `pnpm install && pnpm run build`
- SPA rewrite: All routes → `/index.html`
- Security headers: CSP, X-Frame-Options: DENY, X-Content-Type-Options: nosniff, etc.
- Asset caching: `Cache-Control: public, max-age=31536000, immutable` for `/assets/*`

**PWA Configuration (via `vite.config.ts`):**
- App name: "Masar X"
- Display: standalone
- Orientation: portrait
- Auto-update service worker registration
- Icons: `logo.png` (192x192, 512x512)

---

*Stack analysis: 2026-06-18*
