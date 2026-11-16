# Deploy Runbook — security-hardening → Production

> للجمهور المستهدف: مش مبرمج. كل خطوة مكتوبة بالترتيب. متعملش أي حاجة بره الخطوات دي.

## أ) قبل الدمج — Preview على Vercel

1. ادفع الـ branch `security-hardening` على GitHub (لو لسه محلي: `git push -u origin security-hardening`).
2. افتح https://vercel.com → اختار المشروع → **Pull Requests** أو **Deployments**.
3. Vercel هيعمل **Preview deployment** تلقائياً للـ branch. لو مش تلقائي: **Add New → Project → Import** نفس الريبو، واختار الـ branch.
4. استنى لما الـ deployment يخلص (حالة Ready). هتاخد رابط زي `https://project-git-security-hardening-xxx.vercel.app`.

## ب) Environment Variables على Vercel

من **Project Settings → Environment Variables** — لازم تكون موجودة للـ **Production** و**Preview** (وعلامة ✓ على الاتنين):

| الاسم | ليه |
|---|---|
| `VITE_SUPABASE_URL` | الواجهة + api/ بتقرأه |
| `VITE_SUPABASE_ANON_KEY` | الواجهة + api/captcha |
| `VITE_RECAPTCHA_SITE_KEY` | الـ captcha في الواجهة |
| `VITE_PUBLIC_SITE_URL` | روابط عامة |
| `RECAPTCHA_SECRET_KEY` | api/recaptcha/verify.ts (server-side) |
| `SUPABASE_SERVICE_ROLE_KEY` | api/captcha/check.ts + signup.ts (server-side — **مش VITE_**) |

> `VERCEL_ENV` بيتعمله provide تلقائياً — متحطّوش يدوي.

## ج) اختبارات الـ Preview (إلزامية قبل الدمج)

1. **دخول طالب جديد بجوجل**: افتح رابط الـ Preview → Sign in with Google → حساب جوجل **جديد** → أكمل onboarding → لازم توصل للصفحة الرئيسية بدون أخطاء.
2. **حساب قديم**: سجل خروج → ادخل بنفس حساب جوجل **مستخدم قبل كده** → لازم تشوف بياناتك القديمة (اسمك، تقدّمك).
3. **حساب أدمن**: ادخل بحساب الأدمن → افتح لوحة التحكم → جرّب رفع ملف في محتوى (unit_files/unit_videos) → لازم ينجح (ده كان مكسور قبل الإصلاحات).
4. **انتظار >5 دقايق على شاشة جوجل**: بعد ما توصل لشاشة "تسجيل الدخول بجوجل" سيبها أكتر من 5 دقايق → ارجع وكمل → لازم تكمل عادي (الـ nonce/captcha مش بيموت بسرعة).
5. **صفحة /subjects**: افتح `/subjects` → لازم تعرض المواد بدون أخطاء.
6. **الصفحة الرئيسية**: `/` → كل الأقسام تتحمّل.
7. **رفع ملف**: من حساب الأدمن ارفع ملف اختبار → اتأكد إنه ظهر.
8. **لو أي حاجة broke**: سجّل screenshot + الـ URL الظاهر في الـ console (F12) وبلّغني.

## د) الدمج

1. من GitHub: **Pull Request** من `security-hardening` → `main` → **Merge** (squash أو merge commit — أيهما معتمد عندكم).
2. Vercel هيعمل **Production deployment** تلقائياً. استنى حالة Ready.
3. كرر اختبارات (ج) بسرعة على دومين الإنتاج الحقيقي.

## هـ) لو الإنتاج اتكسر — Instant Rollback

1. Vercel Dashboard → **Deployments**.
2. اختار آخر deployment **Ready** قبل دمج الـ branch ده.
3. **⋯ → Instant Rollback** (أو Promote) → أكّد.
4. الموقع يرجع للنسخة السابقة خلال ثواني — **من غير ما تمسح الـ branch أو الـ commits**.
5. قاعدة البيانات: الـ migrations متطبقة already ومش بتترجع بـ Vercel rollback — لو فيه مشكلة DB بلّغني قبل ما تعمل أي حاجة.

## و) لو الـ Preview فشل قبل الدمج

- متدمجش. ابعتلي: اسم الـ deployment + الخطأ + screenshot. الإصلاح هيبقى commit جديد على نفس الـ branch.
