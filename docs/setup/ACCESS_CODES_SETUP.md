# Access Codes System - دليل الإعداد

## نظام أكواد الوصول للمحتوى

### المميزات:

1. **أكواد وصول للمحاضرات والفيديوهات والاختبارات والملفات**
   - المدرس يختار أي محتوى يحتاج كود وصول
   - الكود مرتبط بالبريد الإلكتروني للطالب (لا يعمل مع طالب آخر)
   - المدرس يحدد عدد مرات الاستخدام (1 أو أكثر)

2. **ملف PDF للأكواد**
   - عند إنشاء الأكواد، يتم إنشاء ملف PDF قابل للتنزيل
   - يحتوي على اسم الطالب والكود الخاص به
   - البريد الإلكتروني لا يظهر في الـ PDF للخصوصية

3. **تجديد الأكواد تلقائياً**
   - إذا غيّر المدرس معرف المحتوى (ID)، تُلغى الأكواد القديمة
   - يجب إنشاء أكواد جديدة للمحتوى المُحدّث

4. **حماية المحتوى**
   - الطالب لا يمكنه فتح المحتوى بدون إدخال الكود الصحيح
   - يظهر شعار 🔒 "يتطلب كود" على المحتوى المحمي
   - يظهر نموذج إدخال الكود عند محاولة الوصول

---

## الملفات المُنشأة:

### 1. Database Migration
`@supabase/migrations_manual/18_access_codes_system.sql`

جدول Supabase يحتوي على:
- `access_codes`: جدول الأكواد مع ربط بالطالب والمحتوى
- `content_access_settings`: إعدادات الوصول للمحتوى
- `access_code_verifications`: سجل محاولات استخدام الأكواد

### 2. React Hooks
`@src/hooks/useAccessCodes.ts`

Hook يدير:
- التحقق من المحتوى إذا كان يتطلب كود
- التحقق من صحة الكود
- إنشاء أكواد للطلاب
- إدارة الأكواد

### 3. Components

#### `@src/components/access/AccessCodeGenerator.tsx`
مولد الأكواد للمدرس:
```tsx
<AccessCodeGenerator
  contentType="video"
  contentId="video-123"
  contentTitle="عنوان الفيديو"
  courseId="course-456"
  unitId="unit-789"
  onGenerated={() => console.log('Generated!')}
/>
```

#### `@src/components/access/AccessCodeInput.tsx`
نموذج إدخال الكود للطالب:
```tsx
<AccessCodeInput
  contentType="video"
  contentId="video-123"
  contentTitle="عنوان الفيديو"
  onVerified={() => console.log('Verified!')}
  onCancel={() => console.log('Cancelled')}
/>
```

#### `@src/components/access/ContentAccessManager.tsx`
لوحة تحكم المدرس لإدارة أكواد الوحدة:
```tsx
<ContentAccessManager
  unitId="unit-789"
  courseId="course-456"
  videos={[{ id: 'v1', title: 'Video 1', type: 'video' }]}
  quizzes={[{ id: 'q1', title: 'Quiz 1', type: 'quiz' }]}
  files={[{ id: 'f1', title: 'File 1', type: 'file' }]}
  summaries={[{ id: 's1', title: 'Summary 1', type: 'summary' }]}
/>
```

---

## خطوات التفعيل:

### 1. تطبيق الـ Migration على Supabase
```sql
-- في Supabase Dashboard > SQL Editor
-- انسخ محتوى ملف:
-- supabase/migrations_manual/18_access_codes_system.sql
```

### 2. اختبار النظام

#### للمدرس (Super Admin):
1. افتح صفحة الوحدة (`/level/1/unit/Unit%201`)
2. ستظهر تبويبة "أكواد الوصول" في الأعلى
3. اضغط عليها
4. اختر المحتوى (فيديو/اختبار/ملف) المراد حمايته
5. أدخل قائمة بريد إلكترونيات الطلاب
6. حدد عدد مرات الاستخدام (مثلاً: 1 أو 3)
7. اضغط "إنشاء الأكواد"
8. اضغط "تحميل PDF" لتحميل ملف الأكواد

#### للطالب:
1. يفتح صفحة الوحدة
2. يشاهد علامة 🔒 "يتطلب كود" على المحتوى المحمي
3. عند الضغط على المحتوى، يظهر نموذج إدخال الكود
4. يدخل الكود الذي استلمه من المدرس
5. يتم فتح المحتوى مباشرة

---

## كيفية استخدام النظام في صفحة الوحدة:

تم دمج النظام في `UnitContentPage.tsx` بالفعل:

1. **الاستيراد** (موجود بالفعل):
```tsx
import { AccessCodeInput, ContentAccessManager } from "../components/access";
import { useAccessCodes } from "../hooks/useAccessCodes";
```

2. **الحالة** (موجودة بالفعل):
```tsx
const { checkContentAccess, verifyCode } = useAccessCodes();
const [accessCodeDialog, setAccessCodeDialog] = useState(...);
const [verifiedCodes, setVerifiedCodes] = useState(new Set());
const [contentAccessStatus, setContentAccessStatus] = useState({});
```

3. **التحقق من الوصول** (موجود بالفعل):
```tsx
const handleProtectedAccess = async (contentType, contentId, contentTitle, contentUrl, onSuccess) => {
  // إذا كان المحتوى محمي، يظهر نموذج إدخال الكود
  // إذا لم يكن محمي، يتم فتح المحتوى مباشرة
};
```

4. **التبويبة للمدرس** (موجودة بالفعل):
```tsx
{isSuperAdmin && (
  <TabsContent value="access-codes">
    <ContentAccessManager ... />
  </TabsContent>
)}
```

5. **نموذج إدخال الكود** (موجود بالفعل):
```tsx
{accessCodeDialog?.isOpen && (
  <div className="fixed inset-0 bg-black/50 ...">
    <AccessCodeInput ... />
  </div>
)}
```

---

## خصائص الكود:

| الخاصية | الوصف |
|---------|-------|
| `code` | الكود الفريد (LNZR-2026-XXXXXX) |
| `content_type` | نوع المحتوى (video/quiz/file/summary) |
| `content_id` | معرف المحتوى |
| `student_email` | البريد الإلكتروني للطالب |
| `student_name` | اسم الطالب (للعرض في PDF) |
| `max_uses` | عدد مرات الاستخدام المسموح بها |
| `current_uses` | عدد مرات الاستخدام الحالية |
| `is_active` | هل الكود مفعل؟ |
| `expires_at` | تاريخ انتهاء الصلاحية |
| `batch_id` | معرف الدفعة (لتجميع الأكواد) |

---

## الدوال المساعدة في Supabase:

### `generate_access_code()`
توليد كود فريد تلقائياً

### `verify_access_code(code, content_type, content_id, user_email)`
التحقق من صحة الكود وتسجيل الاستخدام

### `generate_access_codes_batch(...)`
توليد أكواد متعددة لقائمة من الطلاب

### `regenerate_codes_on_content_change(...)`
إلغاء الأكواد القديمة عند تغيير معرف المحتوى

---

## ملاحظات أمان:

1. **خصوصية البيانات**:
   - الأكواد مخزنة مشفرة
   - البريد الإلكتروني لا يظهر في ملف PDF
   - فقط المدرس يمكنه رؤية قائمة الأكواد

2. **التحقق**:
   - الكود مرتبط بالبريد الإلكتروني (لا يعمل مع طالب آخر)
   - يتم تسجيل كل محاولة استخدام (نجاح/فشل)
   - يمكن تحديد عدد مرات الاستخدام

3. **صلاحية الكود**:
   - يمكن تحديد تاريخ انتهاء الصلاحية
   - يمكن إلغاء الكود يدوياً
   - يتم إلغاء جميع الأكواد تلقائياً عند تغيير معرف المحتوى

---

## الاختبار:

1. **كمدرس**:
   - سجّل دخول كـ Super Admin
   - افتح وحدة دراسية
   - اذهب لتبويبة "أكواد الوصول"
   - أنشئ أكواد لفيديو
   - حمّل ملف PDF
   - تأكد من وجود الأكواد في PDF

2. **كطالب**:
   - سجّل دخول بحساب طالب
   - افتح نفس الوحدة
   - حاول فتح الفيديو المحمي
   - أدخل الكود الخاص بك
   - تأكد من فتح الفيديو

---

## الدعم:

للمزيد من المعلومات، راجع:
- Supabase Docs: https://supabase.com/docs
- React Query: https://tanstack.com/query/latest

---

## تم الإنجاز:

✅ Database Schema مع RLS Policies
✅ React Hook (useAccessCodes)
✅ AccessCodeGenerator Component (للمدرس)
✅ AccessCodeInput Component (للطالب)
✅ ContentAccessManager Component (لوحة تحكم)
✅ PDF Generation (تنزيل ملف الأكواد)
✅ Integration في UnitContentPage
✅ Lock Indicators (🔒 يتطلب كود)
✅ تبويبة "أكواد الوصول" للمدرس
✅ نموذج إدخال الكود للطالب

النظام جاهز للاستخدام! 🎉
