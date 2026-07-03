# إعداد بيانات الطلاب الجديدة - خطوات التنفيذ

## 📋 ملخص التغييرات

تم إضافة الحقول التالية لصفحة التسجيل:
1. **الاسم الأول** (First Name) - خانة منفصلة
2. **اسم العائلة** (Last Name) - خانة منفصلة  
3. **رقم الطالب** (Student Phone) - التحقق من صحة الرقم المصري
4. **رقم ولي الأمر** (Parent Phone) - التحقق من صحة الرقم المصري

## 🗄️ الجداول الجديدة في قاعدة البيانات

### 1. جدول `student_profiles`
يخزن بيانات الطالب الموسعة:
- `first_name` - الاسم الأول
- `last_name` - اسم العائلة
- `student_phone` - رقم الطالب (شكل: 01XXXXXXXX)
- `parent_phone` - رقم ولي الأمر (شكل: 01XXXXXXXX)
- `academic_level` - المستوى الدراسي
- `secondary_level` - المستوى الثانوي

### 2. جدول `password_history`
يخزن تاريخ تغييرات كلمة المرور (للأمان والامتثال):
- `password_hash` - كلمة المرور مشفرة (مش نص عادي!)
- `created_at` - وقت التغيير
- `changed_reason` - سبب التغيير

## 🚀 خطوات التنفيذ

### الخطوة 1: تشغيل ملف SQL في Supabase

```bash
# 1. افتح Supabase Dashboard
# اذهب لـ: https://supabase.com/dashboard

# 2. اختر مشروعك ثم اذهب لـ "SQL Editor"

# 3. انسخ محتوى الملف:
# supabase/migrations_manual/06_student_profiles_and_password_history.sql

# 4. الصقه في SQL Editor واضغط "Run"
```

**أو من خلال VS Code + Supabase CLI:**
```bash
# إذا عندك Supabase CLI installed:
supabase db reset

# أو لتشغيل migration معين:
supabase migration up
```

### الخطوة 2: التحقق من إنشاء الجداول

افتح SQL Editor ونفذ:
```sql
-- التحقق من جدول student_profiles
SELECT * FROM student_profiles LIMIT 5;

-- التحقق من جدول password_history
SELECT * FROM password_history LIMIT 5;

-- التحقق من View
SELECT * FROM student_full_profiles LIMIT 5;
```

### الخطوة 3: اختبار التسجيل

1. افتح صفحة التسجيل (`/signup`)
2. جرب تسجيل حساب جديد ببيانات:
   - الاسم الأول: أحمد
   - اسم العائلة: محمد
   - رقم الطالب: 01012345678
   - رقم ولي الأمر: 01187654321
   - البريد الإلكتروني: ahmed@test.com
   - كلمة المرور: 12345678

3. تحقق من نجاح التسجيل

### الخطوة 4: التحقق من حفظ البيانات

افتح SQL Editor ونفذ:
```sql
-- شوف بيانات الطالب اللي اتسجل
SELECT * FROM student_full_profiles 
WHERE email = 'ahmed@test.com';

-- شوف البيانات في الـ auth.users metadata
SELECT raw_user_meta_data 
FROM auth.users 
WHERE email = 'ahmed@test.com';
```

## ✅ التحقق من صحة أرقام الهواتف

النظام بيتحقق تلقائياً من:
- الرقم يبدأ بـ `01`
- الرقم مكون من 11 رقم
- يقبل: 010, 011, 012, 015 (شبكات مصر)

### أمثلة صحيحة:
- ✅ 01012345678
- ✅ 01198765432
- ✅ 01234567890
- ✅ 01511223344

### أمثلة غير صحيحة:
- ❌ 12345678901 (مش بيبدأ بـ 01)
- ❌ 010123456789 (أكتر من 11 رقم)
- ❌ 0101234567 (أقل من 11 رقم)

## 🔐 ملاحظة أمان مهمة

**جدول `password_history` بيحفظ كلمات المرور مشفرة فقط!**
- مش بنحفظ كلمة المرور نص عادي
- بنحفظ الـ `hash` اللي Supabase بيعمله
- ده للأمان والتدقيق فقط

## 📱 مميزات النظام الجديد

1. **تلقائي**: لما المستخدم يسجل، بياناته بتتنقل تلقائياً للـ `student_profiles`
2. **أمان**: كلمة المرور بتتحفظ مشفرة
3. **تاريخ**: أي تغيير في كلمة المرور بيتسجل تلقائياً
4. **Views**: فيه views جاهزة للاستعلامات:
   - `student_full_profiles`: بيانات الطالب كاملة
   - `password_history_view`: تاريخ تغييرات كلمة المرور

## 🔄 Trigger التلقائي

لما أي مستخدم جديد يسجل:
1. بياناته (first_name, last_name, student_phone, parent_phone) بتتخزن في `auth.users.user_metadata`
2. Trigger `on_auth_user_created` بيشغل تلقائياً
3. البيانات بتتنسخ لجدول `student_profiles`
4. لو غيّر رقم التليفون، Trigger بيحدّث الجدول

## 🆘 لو حاجة مشتغلتش

### مشكلة: البيانات مش بتحفظ في `student_profiles`

**الحل:**
```sql
-- شغل الـ Trigger يدوياً للمستخدمين القدامى
INSERT INTO student_profiles (user_id, first_name, last_name, student_phone, parent_phone)
SELECT 
    id,
    raw_user_meta_data->>'first_name',
    raw_user_meta_data->>'last_name',
    raw_user_meta_data->>'student_phone',
    raw_user_meta_data->>'parent_phone'
FROM auth.users
WHERE raw_user_meta_data ? 'first_name'
ON CONFLICT (user_id) DO UPDATE SET
    first_name = EXCLUDED.first_name,
    last_name = EXCLUDED.last_name,
    student_phone = EXCLUDED.student_phone,
    parent_phone = EXCLUDED.parent_phone,
    updated_at = now();
```

### مشكلة: التسجيل بيفشل

**الحلول:**
1. تأكد إن SQL migration اتشغل
2. افتح Console (F12) وشوف الخطأ
3. تأكد من صحة رقم التليفون (11 رقم، يبدأ بـ 01)

## 📞 دعم فني

لو حاجة مشتغلتش، افتح SQL Editor ونفذ:
```sql
-- تحقق من وجود الجداول
SELECT tablename FROM pg_tables WHERE schemaname = 'public';

-- تحقق من وجود الـ Triggers
SELECT trigger_name, event_object_table 
FROM information_schema.triggers 
WHERE trigger_schema = 'public';
```
