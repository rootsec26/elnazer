# AGENTS.md — أوامر المشروع وقواعد العمل

## البنية
- Frontend: React 18 + TypeScript + Vite (`src/`)
- Backend: Supabase (Postgres + Edge Functions في `supabase/functions/`) + Cloudinary
- النشر: Vercel (`vercel.json`) + Desktop (Electron في `desktop/`) + APK
- Package manager: **pnpm 10** (فيه `package-lock.json` قديم — لا تستخدم npm install)

## أوامر التحقق (شغّلها قبل أي commit)
```bash
npm run typecheck     # tsc --noEmit -p tsconfig.app.json   → يجب 0 أخطاء
npm run lint          # eslint .                            → يجب 0 أخطاء
npm test              # vitest run
npm run build         # vite build
```

## قواعد
- لا تضع أسرار في git. `.env*` متجاهل؛ استخدم `.env.example` فقط.
- لا تضف ملفات ناتجة عن أدوات محلية (`_db_snapshot/`, `_cleanup_quarantine/`, `nul`, `tsc_*.txt`).
- كل تغيير على الداتابيز يمر كـ migration في `supabase/migrations_manual/`.
- الخطة طويلة المدى للبيع: `docs/SALES_READINESS_PLAN.md`.
- **الأداء**: ممنوع إضافة مكتبات 3D/حركة تقيلة (three, @react-three, framer-motion, gsap, lottie...). كل motion imports بتيجي من `@/lib/motion` (بديل داخلي خفيف مبني على WAAPI) — يدعم `motion.*`, `AnimatePresence`, `useReducedMotion`, `useInView` فقط.
