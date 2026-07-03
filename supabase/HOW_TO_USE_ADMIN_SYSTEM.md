# 📚 دليل استخدام نظام الصلاحيات المتقدم

## 🎯 الخطوات اللي تعملها

### الخطوة 1: شغل الملف الرئيسي
افتح Supabase SQL Editor وشغل الملف:
```
supabase/admin_permissions_and_invitations.sql
```

---

## 🔐 فهم الصلاحيات الجديدة

### Super Admin (السوبر أدمن)
| الصلاحية | التفاصيل |
|----------|----------|
| ✅ كل الصلاحيات | يقدر يدير كل حاجة |
| ✅ إدارة الأدمن | يقدر يضيف/يحذف/يعدل أي أدمن |
| ✅ الإعدادات | يقدر يغير إعدادات النظام |
| ✅ التحليلات | يشوف كل الإحصائيات |
| ✅ المدفوعات | يدير المدفوعات |

### Admin (الأدمن العادي)
| الصلاحية | التفاصيل |
|----------|----------|
| ✅ المستخدمين | يدير الطلاب |
| ✅ الكورسات | يضيف/يعدل/يحذف كورسات |
| ✅ الاختبارات | يدير الاختبارات |
| ✅ الملخصات | يدير الملخصات |
| ✅ الأخبار | يدير الأخبار |
| ✅ التسجيلات | يدير تسجيلات الطلاب |
| ❌ إدارة الأدمن | **مش يقدر** يضيف/يحذف أدمن |
| ❌ الإعدادات | **مش يقدر** يغير الإعدادات |

---

## 📧 كيف تضيف أدمن جديد؟

### الطريقة 1: من Supabase Dashboard
```sql
-- إنشاء دعوة لأدمن جديد
SELECT public.create_admin_invitation(
    'email@example.com',    -- الإيميل
    'admin',                -- النوع: admin, doctor, moderator, super_admin
    NULL,                   -- صلاحيات مخصصة (optional)
    'ملاحظات عن الأدمن',    -- ملاحظات (optional)
    'your-user-id-here'     -- ID بتاعك (optional)
);
```

### الطريقة 2: API من الكود
```javascript
// استدعاء الدالة من التطبيق
const { data, error } = await supabase.rpc('create_admin_invitation', {
    p_email: 'newadmin@example.com',
    p_role: 'admin',
    p_notes: 'أدمن جديد للكورسات'
});

if (data.success) {
    console.log('رابط الدعوة:', `/accept-invitation?token=${data.token}`);
}
```

---

## ✅ كيف يقبل الأدمن الدعوة؟

### من الكود:
```javascript
const { data, error } = await supabase.rpc('accept_admin_invitation', {
    p_token: 'token-from-email',
    p_user_id: currentUser.id
});

if (data.success) {
    alert('تم قبول الدعوة! أنت الآن أدمن.');
}
```

---

## 🔍 دوال التحقق من الصلاحيات (تستخدمها في الكود)

### 1. التحقق من Super Admin
```sql
SELECT public.is_super_admin('user-id-here');
-- ترجع: true أو false
```

### 2. التحقق من Admin
```sql
SELECT public.is_admin('user-id-here');
-- ترجع: true أو false
```

### 3. التحقق من صلاحية محددة
```sql
SELECT public.has_admin_permission('user-id-here', 'courses');
-- ترجع: true لو عنده صلاحية الكورسات
```

### 4. التحقق من إدارة جدول
```sql
SELECT public.can_manage_table('user-id-here', 'courses');
-- ترجع: true لو يقدر يدير الكورسات
```

---

## 📝 جدول admin_invitations (بنية الجدول)

| العمود | الوصف |
|--------|-------|
| `email` | إيميل الأدمن المدعو |
| `invited_role` | نوع الأدمن (admin, doctor, moderator, super_admin) |
| `status` | حالة الدعوة (pending, accepted, declined, expired) |
| `invitation_token` | التوكن الفريد للدعوة |
| `expires_at` | تاريخ انتهاء الدعوة (7 أيام افتراضياً) |
| `invited_by` | من دعى الأدمن |
| `accepted_by` | من قبل الدعوة |

---

## 🔄 تحديث صلاحيات أدمن موجود

```sql
-- تحديث صلاحيات أدمن
UPDATE public.admins 
SET permissions = '{
    "users": true,
    "courses": true,
    "quizzes": false,
    "summaries": true,
    "news": false,
    "enrollments": true,
    "admins": false,
    "analytics": false,
    "settings": false,
    "payments": true
}'::jsonb
WHERE user_id = 'admin-user-id-here';
```

---

## ⚠️ ملاحظات مهمة

1. **السوبر أدمن** بس هو اللي يقدر يضيف أدمن جديد
2. الدعوات بتنتهي بعد **7 أيام** تلقائياً
3. لو الإيميل مدعو ومستنى، مش هينفع تدعوه تاني
4. Super Admin يقدر يحذف أي أدمن **إلا Super Admin تاني**
5. Admin العادي يقدر يحدث بياناته بس، مش بيانات أدمن تاني

---

## 🎉 تمام؟ جرب وقوللي!

لو عندك أي سؤال أو محتاج تعديل، أنا هنا! 🚀
