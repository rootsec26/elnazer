# 🛠️ دليل استكشاف وإصلاح الأخطاء — منصة الناظر (Al-Nazir Platform)

> **هدف الدليل ده:** يجمع كل المشاكل الحقيقية اللي اتحلت في المنصة وإزاي تتعرف عليها وتحلها بسرعة.

---

## 📋 فهرس المشاكل

| # | المشكلة | القسم |
|---|---------|-------|
| 1 | خطأ UUID: "39" — فشل إنشاء الكويز | [اضغط هنا](#1-مشكلة-خطأ-uuid-39-فشل-إنشاء-الكويز) |
| 2 | أخطاء 500 في صفحات الكورسات | [اضغط هنا](#2-أخطاء-500-في-صفحات-الكورسات) |
| 3 | الوحدات مش بتظهر في قائمة الكويزات | [اضغط هنا](#3-الوحدات-مش-بتظهر-في-قائمة-الكويزات) |
| 4 | مشاكل توجيهات اللوكال (Routing) | [اضغط هنا](#4-مشاكل-توجيهات-اللوكال-routing) |
| 5 | الطالب مش قادر يدخل المنصة (حظر / Banned) | [اضغط هنا](#5-الطالب-مش-قادر-يدخل-المنصة-حظر--banned) |
| 6 | الكويز مش بيحفظ أو بيرجع خطأ عند الإنشاء | [اضغط هنا](#6-الكويز-مش-بيحفظ-أو-بيرجع-خطأ-عند-الإنشاء) |
| 7 | فيديوهات مش بتظهر أو بتظهر فارغة | [اضغط هنا](#7-فيديوهات-مش-بتظهر-أو-بتظهر-فارغة) |
| 8 | مشكلة الصلاحيات — أدمن مش قادر يوصل لتبويب | [اضغط هنا](#8-مشكلة-الصلاحيات--أدمن-مش-قادر-يوصل-لتبويب) |
| 9 | مشكلة فلترة الصفوف في الكويز | [اضغط هنا](#9-مشكلة-فلترة-الصفوف-في-الكويز) |
| 10 | أخطاء TypeScript عند البيلد | [اضغط هنا](#10-أخطاء-typescript-عند-البيلد) |

---

## 1. مشكلة خطأ UUID: "39" — فشل إنشاء الكويز

### وصف المشكلة:

لما بتحاول تعمل كويز جديد، المنصة بترجع خطأ زي ده:

```
invalid input syntax for type uuid: "39"
```

أو خطأ عام:
```
Failed to create quiz
```

---

### السبب الجذري:

الجدول `quizzes` في Supabase عنده عمود `unit_id` من نوع **UUID**. الوحدات (units) بتتخزن في جدول `units` بـ **ID رقمي عادي** (مثلاً: 39, 40, 41). المنصة كانت بتبعت الـ ID الرقمي (39) مباشرةً لعمود UUID — وده كان بيسبب الخطأ.

**شرح تقني:**

```
جدول units:
  id = 39           (INTEGER — المفتاح الرئيسي القديم)
  uuid_id = "xxxx-xxxx-..."  (UUID — المضاف لاحقاً)

جدول quizzes:
  unit_id = UUID    (يقبل UUID فقط — مش رقم!)

الخطأ القديم: بعت 39 لـ unit_id
الحل الصحيح: بعت uuid_id بتاعت الوحدة
```

---

### الحل المُطبَّق:

تم إصلاح الكود في ملف `src/lib/uuid.ts` عبر إضافة دوال:

| الدالة | الوظيفة |
|--------|---------|
| `isValidUuid(value)` | بتشيك لو القيمة UUID صحيحة |
| `toUuidOrNull(value)` | بتحوّل القيمة لـ UUID أو بترجع `null` لو مش UUID |
| `resolveUnitUuid(unit)` | بتجيب الـ `uuid_id` من الوحدة وبتتجاهل الـ ID الرقمي |

وتم تحديث `CreateQuizModal.tsx` عشان يستخدم `resolveUnitUuid` بدل الـ ID الرقمي المباشر.

---

### إزاي تتأكد المشكلة اتحلت:

1. افتح Supabase → جدول `units`
2. تأكد إن كل وحدة عندها `uuid_id` محلوش (مش NULL)
3. لو في وحدات مالهاش `uuid_id`، اعملهالها UUID من Supabase:

```sql
UPDATE units
SET uuid_id = gen_random_uuid()
WHERE uuid_id IS NULL;
```

---

### الوقاية في المستقبل:

- **مش تبعتش ID رقمي لأي عمود UUID في Supabase أبداً**
- كل ما بتعمل Insert في `quizzes`، استخدم `uuid_id` بتاعت الوحدة مش `id`

---

## 2. أخطاء 500 في صفحات الكورسات

### وصف المشكلة:

الصفحة بترجع HTTP 500 لما تحاول تفتح أي صفحة تانية الكورسات على Vercel أو عند إعادة التحميل (Refresh).

---

### السبب الجذري:

المنصة شغّالة على React SPA (Single Page Application) — يعني الراوتنج بيتعمل كله في جهة الفرونت إند. لما المستخدم بيعمل Refresh لصفحة زي `/courses/123`، السيرفر بيدور على ملف اسمه `courses/123/index.html` — وطبعاً مش موجود — فبيرجع 500.

---

### الحل المُطبَّق:

تم إضافة ملف `vercel.json` في جذر المشروع بالإعدادات دي:

```json
{
  "rewrites": [
    {
      "source": "/((?!api/).*)",
      "destination": "/index.html"
    }
  ]
}
```

ده بيقول لـ Vercel: "أي طلب مش بيبدأ بـ `/api/`، وجّهه لـ `index.html` عشان React Router يتحكم فيه."

---

### التحقق من الإصلاح:

1. Deploy المشروع على Vercel
2. افتح أي صفحة مباشرة بدون ما تمشي من الهوم
3. اعمل Refresh على صفحة كورس أو وحدة
4. المفروض تشتغل بدون 500

---

### لو المشكلة رجعت:

تأكد إن `vercel.json` موجود في الـ root وصح:

```bash
# تأكد الملف موجود
ls vercel.json

# شوف محتواه
cat vercel.json
```

---

## 3. الوحدات مش بتظهر في قائمة الكويزات

### وصف المشكلة:

الأدمن بيختار النظام والصف في فورم الكويز، لكن قايمة الوحدات بتظهر فاضية أو بتقول "لا توجد وحدات".

---

### الأسباب المحتملة والحلول:

| السبب | الشرح | الحل |
|-------|-------|-------|
| **الوحدة مش موجودة أصلاً** | لم تُضف وحدة للنظام/الصف ده | أضف الوحدة الأول من تبويب الوحدات |
| **النظام مش متطابق** | الوحدة اتحفظت بـ system مختلف | راجع system الوحدة في Supabase |
| **الصف مش متطابق** | الوحدة اتحفظت بـ secondary_level مختلف | راجع secondary_level الوحدة |
| **الوحدة عندها ID رقمي بس (مالهاش uuid_id)** | الوحدة القديمة مالهاش UUID | اعمل UPDATE في Supabase زي فوق |
| **المستخدم اختار الصف قبل النظام** | الفلترة مش صح | ابدأ دايماً باختيار النظام أولاً |

---

### التشخيص — خطوات:

**الخطوة 1:** افتح Supabase وروح لجدول `units`

```sql
SELECT id, uuid_id, unit_name, secondary_level, system
FROM units
ORDER BY id;
```

**الخطوة 2:** اتأكد إن `system` بتاع الوحدة هو نفس اللي بتختاره في الكويز:

| النظام في الفورم | القيمة المحفوظة المتوقعة |
|-----------------|------------------------|
| الثانوية العامة | `general` |
| الأزهرية | `azhari` |
| البكالوريا | `baccalaureate` |
| الإعدادية | `preparatory` |

**الخطوة 3:** تأكد إن `secondary_level` بتاع الوحدة هو نفس الصيغة المتوقعة:

| الصف | القيمة المتوقعة (إنجليزي) |
|------|--------------------------|
| أولى ثانوي | `1st Secondary` |
| ثانية ثانوي | `2nd Secondary` |
| ثالثة ثانوي | `3rd Secondary` |
| أولى أزهر | `Azhari 1st Secondary` |
| بكالوريا ثانية ثانوي | `Baccalaureate 2nd Secondary` |
| أولى إعدادي | `1st Preparatory` |

---

### الإصلاح السريع:

لو وحدات عندها `secondary_level` بصيغة غلط، صلحها في Supabase:

```sql
-- مثال: تصحيح وحدات كتب فيها "1 Secondary" بدل "1st Secondary"
UPDATE units
SET secondary_level = '1st Secondary'
WHERE secondary_level = '1 Secondary' AND system = 'general';
```

---

## 4. مشاكل توجيهات اللوكال (Routing)

### وصف المشكلة (أ): الصفحة مش بتفتح على اللوكال

الرابط `http://localhost:5173/unit/5` بيرجع خطأ.

### الحل:

المنصة بتستخدم React Router. **مش المفروض تفتح الصفحات مباشرة من الـ browser address bar** غير لو التطبيق شغّال. تأكد إن:

```bash
pnpm dev
# أو
npm run dev
```

شغّال أولاً، وبعدين افتح الرابط.

---

### وصف المشكلة (ب): صفحة المسارات القديمة (Legacy Routes)

روابط قديمة زي `/level/1` مش بتشتغل.

### الحل المُطبَّق:

المنصة بتشيك على الـ route ID. لو كان رقم بس (`1`, `2`, `3`)، بتعتبره legacy route وبتوجّهه صح. ده بيحصل في `src/constants/systems.ts`:

```typescript
export const isLegacyRouteId = (raw: string): boolean => /^(1|2|3)$/.test(raw);
```

لو عندك روابط قديمة مش شغّالة، تأكد إن الراوتر بيعمل redirect صح.

---

### وصف المشكلة (ج): مشكلة في `vercel.json` على الـ Production

الموقع شغّال محلياً بس مش على Vercel.

### الحل:

راجع `vercel.json` في جذر المشروع:

```json
{
  "rewrites": [
    {
      "source": "/((?!api/).*)",
      "destination": "/index.html"
    }
  ]
}
```

لو ملف `vercel.json` مش موجود، أضفه في الـ root وعمل deploy تاني.

---

## 5. الطالب مش قادر يدخل المنصة (حظر / Banned)

### وصف المشكلة:

طالب بيشتكي إنه مش قادر يدخل المنصة وبتظهرله شاشة حظر.

### خطوات التحقق:

1. افتح لوحة التحكم → تبويب **"الحظر"** (`student_bans`)
2. ابحث عن اسم أو إيميل الطالب
3. شوف سبب الحظر

### خطوات رفع الحظر:

**الطريقة العادية:**

1. روح لتبويب **"الحظر"**
2. ابحث عن الطالب
3. اضغط **"رفع الحظر"**
4. اكتب سبب رفع الحظر
5. اضغط **"تأكيد"**

**الطريقة الحرجة (للـ Super Admin فقط):**

لو الحظر "حرج" (Critical Ban)، تقدر ترفعه من تبويب `critical_unban`:

1. افتح لوحة التحكم → `critical_unban`
2. ابحث عن الطالب
3. اتبع إجراءات التحقق الإضافي

---

### الطالب محظور بسبب تبديل الأجهزة (Device Kickout):

المنصة بتراقب تسجيل الدخول من أجهزة متعددة. لو الطالب دخل من جهاز ثاني، ممكن يتقال له "تم تسجيل خروجك". ده مش حظر كامل — بيقدر يسجل دخول تاني.

لو الطالب مش قادر بالرغم من ده:

```
1. اطلب منه يعمل Clear Cookies للمتصفح
2. يجرب يدخل من Incognito Mode
3. لو مش شغّال، راجع حالته في Supabase
```

---

## 6. الكويز مش بيحفظ أو بيرجع خطأ عند الإنشاء

### وصف المشكلة:

لما الأدمن بيضغط "إنشاء الاختبار"، بيظهر خطأ أو ما بيحصلش حاجة.

### خطوات التشخيص:

**الخطوة 1:** افتح Developer Tools في المتصفح (`F12`) → Console

ابحث عن رسائل بتبدأ بـ:
```
[CreateQuizModal] Error:
[CreateQuizModal] Code:
```

**الخطوة 2:** حدد نوع الخطأ:

| رسالة الخطأ | السبب | الحل |
|------------|-------|-------|
| `invalid input syntax for type uuid` | UUID غلط | راجع [المشكلة 1](#1-مشكلة-خطأ-uuid-39-فشل-إنشاء-الكويز) |
| `violates foreign key constraint` | الوحدة أو الصف غير موجودين | تأكد إن الوحدة والصف موجودين في الداتابيز |
| `null value in column "grade_id"` | ما اخترتش صف | اختار صف قبل الإرسال |
| `null value in column "unit_id"` | ما اخترتش وحدة | اختار وحدة قبل الإرسال |
| `permission denied` | مش عندك صلاحية | تواصل مع Super Admin |
| `Quiz title is required` | العنوان فاضي | اكتب عنوان للكويز |

---

### الحقول المطلوبة في الكويز:

```
عنوان الاختبار    (مطلوب)
النظام الدراسي    (مطلوب — الافتراضي "general")
الصف              (مطلوب — لازم تختاره)
الوحدة            (مطلوب — لازم تختارها بعد الصف)
```

كل الحقول التانية اختيارية.

---

## 7. فيديوهات مش بتظهر أو بتظهر فارغة

### وصف المشكلة:

صفحة الوحدة بتظهر تبويب الفيديوهات فاضي رغم إن في فيديوهات متضافة.

### الأسباب المحتملة:

| السبب | كيف تشوفه | الحل |
|-------|-----------|-------|
| الفيديو اتضاف لكورس مش لوحدة | شوف في Supabase هل في `course_videos` أو `content_items` | تأكد إنك اخترت الوحدة الصح وقت الإضافة |
| رابط الفيديو غلط | افتح الرابط يدوياً في المتصفح | حدّث الرابط لرابط صحيح |
| رابط YouTube مش embed | الرابط كان `watch?v=` مش `embed/` | المنصة بتصلح ده أوتوماتيكياً. لو مش بيصلح، استخدم رابط embed مباشر |
| مشكلة في RLS (Row Level Security) | خطأ 403 في Console | تواصل مع Super Admin عشان يراجع الـ policies |

---

### تحويل روابط YouTube يدوياً:

```
من:  https://www.youtube.com/watch?v=VIDEO_ID
لـ:  https://www.youtube.com/embed/VIDEO_ID

من:  https://youtu.be/VIDEO_ID
لـ:  https://www.youtube.com/embed/VIDEO_ID
```

---

## 8. مشكلة الصلاحيات — أدمن مش قادر يوصل لتبويب

### وصف المشكلة:

أدمن بيحاول يفتح تبويب معين (زي `super_control` أو `critical_unban`) ومش بيقدر أو بيترحّل لتبويب تاني.

### السبب:

التبويبات دي محمية ومتاحة للـ `super_admin` بس:

```
التبويبات المحمية:
  - critical_unban
  - admin_management
  - super_analytics
  - super_control
```

لو دورك `admin` أو `doctor`، مش هتقدر توصل لأي تبويب من دول.

### الحل:

- لو محتاج صلاحيات أكثر، اطلب من الـ Super Admin يرفع دورك لـ `super_admin`
- لو الـ Super Admin نسي يضيفك، يدخل Supabase ويعمل:

```sql
UPDATE admins
SET admin_role = 'super_admin'
WHERE email = 'your-email@example.com';
```

---

## 9. مشكلة فلترة الصفوف في الكويز

### وصف المشكلة:

الأدمن بيختار نظام معين في الكويز، لكن بتظهرله صفوف من أنظمة تانية في قايمة الصفوف.

### السبب:

الصفوف (grades) في الداتابيز ممكن ما يكونش عندهم `system` field محدودة. الكود بيعمل فلترة بس لو الـ grade عنده `system` أو ممكن يحلّه من اسمه.

### التحقق:

افتح Supabase → جدول `grades`:

```sql
SELECT id, name, system
FROM grades
ORDER BY system, name;
```

### الحل:

لو في grades مالهاش system محددة، حدّثها:

```sql
-- مثال: تحديد system لصفوف الثانوية العامة
UPDATE grades
SET system = 'general'
WHERE name LIKE '%Secondary%' AND name NOT LIKE '%Azhari%' AND name NOT LIKE '%Baccalaureate%';

UPDATE grades
SET system = 'azhari'
WHERE name LIKE '%Azhari%';

UPDATE grades
SET system = 'baccalaureate'
WHERE name LIKE '%Baccalaureate%';

UPDATE grades
SET system = 'preparatory'
WHERE name LIKE '%Preparatory%';
```

---

## 10. أخطاء TypeScript عند البيلد

### وصف المشكلة:

لما تشغّل `npx tsc --noEmit`، بتظهرك أخطاء.

### إزاي تفهم الأخطاء:

```bash
# شغّل الأمر ده
npx tsc --noEmit 2>&1

# أو احفظ النتيجة في ملف
npx tsc --noEmit > tsc_result.txt 2>&1
```

### أشهر أنواع أخطاء TypeScript في المشروع ده:

| الخطأ | المعنى | الحل |
|-------|--------|-------|
| `Type 'string' is not assignable to type 'SystemId'` | بتبعت string عادي لحقل SystemId | استخدم `as SystemId` أو اعمل validation |
| `Object is possibly 'null'` | قيمة ممكن تكون null | استخدم Optional Chaining `?.` |
| `Property 'uuid_id' does not exist` | الـ type مش بيشمل uuid_id | أضف `uuid_id?: string` للـ interface |
| `Cannot find module` | import من ملف مش موجود | تأكد من مسار الـ import |

---

### أخطاء معروفة ومحلولة:

**خطأ `baccalaureate` grades:**

```
Type error: Property '1' does not exist on type Record<"2", ...>
```

السبب: البكالوريا عندها صف واحد بس (grade "2"). لو حاولت توصل لـ grade "1" أو "3" في بكالوريا، هتاخد خطأ.

الحل في الكود: إضافة `if (!sys || !sys[gradeId]) return { title: "", description: "" };` في دالة `getGradeLabels`.

---

## 🚨 ماذا تفعل في حالات الطوارئ

### لو المنصة وقفت خالص:

1. تحقق من حالة Supabase: [status.supabase.com](https://status.supabase.com)
2. تحقق من حالة Vercel: [vercel-status.com](https://vercel-status.com)
3. راجع آخر deployment على Vercel — لو في deploy فاشل، اعمل rollback

### لو في بيانات اتمسحت غلط:

1. **لا تعمل حاجة تانية** عشان متكتبش فوق البيانات
2. افتح Supabase → SQL Editor
3. شوف إذا كان عندك `soft delete` (حقل `deleted_at`)
4. لو مفيش soft delete، راجع Supabase Logs عشان تشوف آخر التغييرات

### لو مش قادر تدخل لوحة التحكم:

```
1. تأكد إن الإيميل بتاعك موجود في جدول "admins" في Supabase
2. تأكد إن admin_role مش null
3. جرب تعمل Sign Out وتدخل تاني
4. امسح الـ cookies والـ cache وجرب تاني
```

---

## 🔍 أدوات التشخيص السريعة

### Console Commands للتشخيص:

```javascript
// شوف الـ user الحالي في الـ console
const { data: { user } } = await supabase.auth.getUser();
console.log(user);

// شوف بيانات الأدمن
const { data } = await supabase.from('admins').select('*').eq('user_id', user.id);
console.log(data);

// شوف الوحدات الموجودة
const { data: units } = await supabase.from('units').select('id, uuid_id, unit_name, system, secondary_level');
console.log(units);
```

### فحص الـ Network Requests:

1. افتح `F12` → تبويب **Network**
2. فلتر على **Fetch/XHR**
3. ابحث عن طلبات Supabase اللي بترجع خطأ (لونها أحمر)
4. اضغط عليها وشوف الـ **Response** بالتفصيل

---

## 📞 متى تتواصل مع الـ Super Admin

تواصل مع الـ Super Admin لو:

- محتاج تصحح بيانات مباشرة في Supabase
- في مشكلة في الـ Row Level Security (RLS)
- محتاج ترفع صلاحية أدمن
- في بيانات اتمسحت وعايز تسترجعها
- المشكلة مش موجودة في الدليل ده

---

*آخر تحديث: أكتوبر 2026 | منصة الناظر (Al-Nazir Platform)*

