# 📋 دليل إدارة الأدمن - بسيط وواضح

## 🚀 خطوة واحدة: شغل الملف
افتح Supabase SQL Editor وشغل:
```
verify_and_manage_admins.sql
```

---

## 👑 الفرق بين الأدمن والسوبر أدمن

| الصلاحية | Super Admin 👑 | Admin ⚡ |
|----------|---------------|----------|
| إضافة/حذف أدمن | ✅ | ❌ |
| تغيير الإعدادات | ✅ | ❌ |
| إدارة المستخدمين | ✅ | ✅ |
| إدارة الكورسات | ✅ | ✅ |
| إدارة الاختبارات | ✅ | ✅ |
| إدارة المدفوعات | ✅ | ✅ |
| التحليلات | ✅ | ✅ |

---

## ➕ إضافة أدمن جديد (بسيط جداً)

### الطريقة 1: بالإيميل مباشرة
```sql
-- إضافة أدمن عادي
SELECT public.add_admin_direct('email@example.com', 'admin');

-- إضافة Super Admin
SELECT public.add_admin_direct('email@example.com', 'super_admin');

-- إضافة Doctor
SELECT public.add_admin_direct('email@example.com', 'doctor');
```

### الطريقة 2: باستخدام الـ ID
```sql
-- لو عايز تستخدم ID مباشرة
INSERT INTO public.admins (user_id, role, permissions, is_active)
VALUES (
    'uuid-here',           -- ID المستخدم
    'admin',               -- أو 'super_admin'
    '{"users": true}'::jsonb,  -- الصلاحيات
    true
);

-- حدث الـ profile
UPDATE public.profiles 
SET user_type = 'admin' 
WHERE id = 'uuid-here';
```

---

## ❌ حذف أدمن
```sql
SELECT public.remove_admin('email@example.com');
```

---

## 👀 عرض الأدمن

### كل المستخدمين:
```sql
SELECT * FROM public.all_users_management;
```

### الأدمن فقط:
```sql
SELECT * FROM public.admins_management;
```

### سوبر أدمن فقط:
```sql
SELECT * FROM public.admins_management WHERE role = 'super_admin';
```

---

## 🔍 التحقق من النظام
شغل الكود ده عشان تتأكد إن كل حاجة شغالة:
```sql
-- جدول الصلاحيات
SELECT * FROM (
    VALUES
        ('إدارة الأدمن', '✅', '❌'),
        ('الإعدادات', '✅', '❌'),
        ('المستخدمين', '✅', '✅'),
        ('الكورسات', '✅', '✅')
) AS t(الصلاحية, Super_Admin, Admin);
```

---

## ⚠️ ملاحظات مهمة

1. **الإيميل لازم يكون مسجل** في النظام (auth.users)
2. **Super Admin** بس هو اللي يقدر يضيف Super Admin تاني
3. **Admin العادي** يقدر يدير كل حاجة إلا الأدمن والإعدادات
4. لو حذفت أدمن، بيرجع **مستخدم عادي** (student)

---

## 💡 مثال كامل

```sql
-- 1. شوف كل المستخدمين
SELECT user_id, email, current_role FROM public.all_users_management;

-- 2. اختار إيميل وحوله لأدمن
SELECT public.add_admin_direct('ahmed@example.com', 'admin');

-- 3. تأكد إنه بقى أدمن
SELECT * FROM public.admins_management WHERE email = 'ahmed@example.com';

-- 4. لو عايز ترفعه لـ Super Admin
SELECT public.add_admin_direct('ahmed@example.com', 'super_admin');

-- 5. لو عايز تحذفه
SELECT public.remove_admin('ahmed@example.com');
```

---

## ✅ تمام؟ جرب وقوللي! 🎉
