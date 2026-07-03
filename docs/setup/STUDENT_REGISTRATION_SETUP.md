# خطوات تنفيذ نظام تسجيل الطلاب الجديد

## ✅ خطوات التنفيذ بالتفصيل

### الخطوة 1: تشغيل ملف SQL في Supabase

1. افتح **Supabase Dashboard** → **SQL Editor**
2. انسخ محتوى ملف:
   ```
   f:\final_project\Masar-X-main\supabase\student_registration_system.sql
   ```
3. الصقه في SQL Editor
4. اضغط **Run** ✅

---

### الخطوة 2: إنشaal حساب الطالب (Signup)

بعد تشغيل الـ SQL، استخدم هذا الكود في React:

```typescript
import { supabase } from '@/lib/supabase';

// 1. تسجيل المستخدم في auth.users
const { data: authData, error: authError } = await supabase.auth.signUp({
  email: studentEmail,
  password: password,
  options: {
    data: {
      first_name: firstName,
      last_name: lastName,
    }
  }
});

if (authError) throw authError;

const userId = authData.user!.id;

// 2. إنشاء بيانات الطالب في جدول student_details
const { error: studentError } = await supabase.rpc('create_student_profile', {
  p_user_id: userId,
  p_student_number: studentNumber,      // "مثال: 2024001"
  p_guardian_number: guardianNumber,  // "مثال: 01012345678"
  p_first_name: firstName,              // "أحمد"
  p_last_name: lastName,                // "محمد"
  p_academic_level: academicLevel,      // "ثالثة ثانوي"
  p_department: department              // "علمي"
});

if (studentError) throw studentError;
```

---

### الخطوة 3: التحقق من الحقول المطلوبة (Validation)

```typescript
const validateRegistration = (data: RegistrationData) => {
  const errors = [];
  
  // التحقق من رقم الطالب
  if (!data.studentNumber || data.studentNumber.length < 3) {
    errors.push('رقم الطالب مطلوب وأقل شيء 3 أحرف');
  }
  
  // التحقق من رقم ولي الأمر
  if (!data.guardianNumber || data.guardianNumber.length < 10) {
    errors.push('رقم ولي الأمر مطلوب وأقل شيء 10 أرقام');
  }
  
  // التحقق من الاسم الأول
  if (!data.firstName || data.firstName.length < 2) {
    errors.push('الاسم الأول مطلوب');
  }
  
  // التحقق من اسم العائلة
  if (!data.lastName || data.lastName.length < 2) {
    errors.push('اسم العائلة مطلوب');
  }
  
  return errors;
};
```

---

### الخطوة 4: قراءة بيانات الطالب

```typescript
// قراءة البيانات الكاملة للطالب
const { data, error } = await supabase
  .from('student_full_profiles')
  .select('*')
  .eq('user_id', userId)
  .single();

// النتيجة:
// {
//   user_id: "...",
//   first_name: "أحمد",
//   last_name: "محمد",
//   student_number: "2024001",
//   guardian_number: "01012345678",
//   guardian_name: "..."
// }
```

---

### الخطوة 5: التحقق من تكرار الرقم (فريد)

```typescript
// التحقق قبل التسجيل
const checkStudentNumber = async (number: string) => {
  const { data, error } = await supabase
    .rpc('check_student_number_exists', { 
      p_student_number: number 
    });
  
  return data; // true أو false
};
```

---

## 📋 ملخص الجداول التي تم إنشاؤها

| الجدول | الوصف |
|--------|-------|
| `guardians` | جدول أولياء الأمور (رقم ولي الأمر، الاسم، التلفون) |
| `student_details` | بيانات الطالب الإضافية (رقم الطالب، رقم ولي الأمر) |
| `user_passwords` | معلومات إضافية عن كلمات المرور |
| `profiles` | تم تحديثه بأعمدة `first_name` و `last_name` |

---

## 🔒 الـ RLS Policies (الأمان)

- **الطالب**: يرى فقط بياناته الشخصية
- **الأدمن**: يرى بيانات جميع الطلاب
- **ولي الأمر**: يمكن ربطه بعدة طلاب

---

## 📊 الـ Views (للعرض السريع)

1. `student_full_profiles` → بيانات الطالب الكاملة مع بيانات ولي الأمر
2. `admin_students_list` → قائمة الطلاب للأدمن

---

## ⚠️ ملاحظات مهمة

1. **كلمات المرور** يتم تخزينها بشكل آمن تلقائياً في `auth.users` من Supabase
2. لا يمكن تكرار **رقم الطالب** - يجب أن يكون فريداً
3. **رقم ولي الأمر** يمكن ربطه بعدة طلاب
4. الاسم الكامل يتم توليده تلقائياً من الاسم الأول + اسم العائلة

---

## ✅ بعد التشغيل

1. ✅ جداول قاعدة البيانات جاهزة
2. ✅ الدوال (Functions) جاهزة
3. ✅ سياسات الأمان (RLS) مفعلة
4. ✅ الفهارس (Indexes) للأداء السريع
5. جاهز لإضافة واجهة المستخدم! 🎉
