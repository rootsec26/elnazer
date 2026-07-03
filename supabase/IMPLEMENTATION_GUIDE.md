# دليل تنفيذ إصلاحات Supabase

## 📋 ملخص المشاكل

1. ❌ **500 Error** - `/user_roles` endpoint
2. ❌ **400 Error** - `/units` endpoint (fetch & add)
3. ⚠️ **Security alerts subscription** - CLOSED status

---

## 🚀 خطوات التنفيذ

### **الخطوة 1: تنفيذ SQL في Supabase Dashboard**

افتح Supabase Dashboard → SQL Editor → انسخ والصق كل ملف SQL بالترتيب:

#### 1.1 إصلاح RLS Policies
```sql
-- نفذ محتوى الملف: supabase/fix_rls_policies.sql
```

#### 1.2 التحقق من Schema
```sql
-- نفذ محتوى الملف: supabase/verify_schema.sql
```

#### 1.3 تفعيل Realtime
```sql
-- نفذ محتوى الملف: supabase/enable_realtime.sql
```

---

### **الخطوة 2: التحقق من التنفيذ**

بعد تنفيذ كل SQL script، تحقق من النتائج:

```sql
-- تحقق من RLS Policies
SELECT * FROM pg_policies 
WHERE tablename IN ('user_roles', 'units')
ORDER BY tablename, policyname;

-- تحقق من Realtime
SELECT * FROM pg_publication_tables
WHERE pubname = 'supabase_realtime'
ORDER BY tablename;

-- تحقق من هيكل الجداول
SELECT column_name, data_type 
FROM information_schema.columns
WHERE table_name IN ('units', 'user_roles')
ORDER BY table_name, ordinal_position;
```

---

### **الخطوة 3: اختبار API endpoints**

بعد تنفيذ SQL، اختبر الـ APIs:

```typescript
// في Console المتصفح
const testUnitsAPI = async () => {
  const { data, error } = await supabase
    .from('units')
    .select('*')
    .limit(1);
  
  console.log('Units API Test:', { data, error });
};

const testUserRolesAPI = async () => {
  const { data, error } = await supabase
    .from('user_roles')
    .select('*')
    .limit(1);
  
  console.log('User Roles API Test:', { data, error });
};

// نفذ الدوال
await testUnitsAPI();
await testUserRolesAPI();
```

---

## ✅ قائمة التحقق

- [ ] نفذت `supabase/fix_rls_policies.sql`
- [ ] نفذت `supabase/verify_schema.sql`
- [ ] نفذت `supabase/enable_realtime.sql`
- [ ] تحققت من RLS Policies
- [ ] تحققت من Realtime activation
- [ ] اختبرت `/units` endpoint
- [ ] اختبرت `/user_roles` endpoint
- [ ] تحققت من عدم وجود أخطاء في Console

---

## 🔧 إذا استمرت الأخطاء

### مشكلة 1: 500 Error على user_roles
```sql
-- تحقق من وجود الجدول
SELECT * FROM information_schema.tables 
WHERE table_name = 'user_roles';

-- إذا لم يكن موجوداً، أنشئه
CREATE TABLE IF NOT EXISTS user_roles (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE,
  role TEXT NOT NULL DEFAULT 'user',
  created_at TIMESTAMPTZ DEFAULT NOW(),
  UNIQUE(user_id)
);
```

### مشكلة 2: 400 Error على units
```sql
-- تحقق من الأعمدة
SELECT column_name FROM information_schema.columns 
WHERE table_name = 'units';

-- أضف الأعمدة المفقودة
ALTER TABLE units 
ADD COLUMN IF NOT EXISTS secondary_level TEXT,
ADD COLUMN IF NOT EXISTS unit_number INTEGER,
ADD COLUMN IF NOT EXISTS description TEXT;
```

### مشكلة 3: Realtime subscription CLOSED
```sql
-- تحقق من الـ publication
SELECT * FROM pg_publication;

-- أضف الجداول المفقودة
ALTER PUBLICATION supabase_realtime ADD TABLE IF NOT EXISTS security_alerts;
ALTER PUBLICATION supabase_realtime ADD TABLE IF NOT EXISTS units;
```

---

## 📞 الدعم

إذا واجهت أي مشاكل:
1. تحقق من Supabase Dashboard → Logs
2. تحقق من Browser Console للأخطاء
3. تأكد من تنفيذ جميع SQL scripts بالترتيب

---

## 🎯 النتيجة المتوقعة

بعد التنفيذ الصحيح:
- ✅ لا توجد أخطاء 500 أو 400
- ✅ Realtime subscriptions تعمل بشكل صحيح
- ✅ جميع APIs تستجيب بشكل طبيعي
- ✅ Console نظيف بدون أخطاء حمراء