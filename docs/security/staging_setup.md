# Staging Setup — نسخة تجريبية على Supabase تاني

الهدف: تطبيق كل الـ migrations على مشروع منفصل قبل الإنتاج، بدون لمس البيانات الحية.

## 1) اعمل مشروع Supabase جديد (Staging)

1. supabase.com → New Project → اختار.region قريب → سجّل بيانات الدخول.
2. استنى لحد ما يجهز (~2 دقيقة).
3. من Project Settings → Database خُد: `Project URL` + `anon key` + `service_role key` (للاختبار المحلي فقط — **متتحطش في git**).

## 2) انسخ الـ Schema من الإنتاج

من جهازك (PowerShell):

```powershell
# لازم supabase CLI + Docker
supabase link --project-ref <PROD_PROJECT_REF>     # المشروع الحي — للقراءة فقط
supabase db dump --linked --schema public -f prod_schema.sql

# على مشروع الـ staging
supabase link --project-ref <STAGING_PROJECT_REF>
supabase db push --include-all   # أو نفّذ الملف يدوي في SQL Editor
```

بديل أبسط (بدون CLI): من Dashboard الإنتاج → SQL Editor → شغّل
`supabase/audit/` queries للنسخ، أو استخدم `pg_dump` من أي جهاز متصل.

> ملاحظة: `auth.users` مش بينسخ بالـ schema dump العادي — المستخدمين التجريبيين هتعملهم يدوي (خطوة 3).

## 3) اعمل 4 مستخدمين تجريبيين

من Dashboard → Authentication → Users → Add user (أو SQL على staging):

| الدور | إزاي |
|-------|------|
| `student_sub` | Auth user عادي + INSERT في `enrollments(status='active')` لكورس مدفوع + صف في `profiles` |
| `student_free` | Auth user عادي فقط |
| `teacher` | Auth user + صف في `courses.instructor_id` أو `user_roles` |
| `admin` | Auth user + INSERT في `admins(user_id, role='admin')` |

## 4) طبّق الـ migrations بالترتيب

من SQL Editor على staging، نفّذ ملفات `supabase/migrations_manual/` بالترتيب:

```
101 → 101a → 102 → 103* → 104 → 105 → 105b → 106a → 107a → 107c
(* انشر فرونت الكويز الجديد على vercel preview الأول لو هتجرب الـ fallback)
ثم مجموعة "بعد النشر": 95b → 101b-2 → 106b
```

## 5) شغّل الاختبارات

- `supabase/audit/attack_tests.sql` — داخل معاملة، تستبدل الـ UUIDs التجريبية، لازم كل "EXPECT" يطابق.
- `supabase/audit/post_migration_verification.sql` — كل SELECTs المفروض ترجع القيم المتوقعة.
- `supabase/audit/metadata_vs_roles_check.sql` + `instructors_check.sql` — حجم مستخدمي metadata-only وال مدرسين.

## 6) لو نجح → نفس الملفات على الإنتاج بنفس الترتيب

خطة التراجع لكل ملف موجودة في آخر كل migration (قسم ROLLBACK).

---

# تحديث: النسخ بدون Docker (pg_dump مباشر)

Docker غير موجود — استخدم `pg_dump` من جهازك:

```powershell
# 1) ثبّت أدوات PostgreSQL على Windows:
#    winget install PostgreSQL.PostgreSQL   (أو postgres binaries فقط)

# 2) خُد connection string من Dashboard → Project Settings → Database
#    ( dạng postgresql://postgres.<ref>:<pass>@aws-0-<region>.pooler.supabase.com:6543/postgres )

# 3) انسخ الـ schema فقط (بدون بيانات طلاب):
pg_dump "<PROD_CONNECTION_STRING>" --schema=public --schema-only --no-owner --no-privileges -f prod_schema.sql

# 4) على staging: نفّذ الملف في SQL Editor (أو psql -f)
psql "<STAGING_CONNECTION_STRING>" -f prod_schema.sql
```

> `--no-privileges` يشيل الـ GRANTs — بعد النسخ راجع إن anon/authenticated
> لسه عندهم SELECT/INSERT/UPDATE/DELETE على الجداول (RLS هو الحماية الحقيقية).
> بيانات طلاب حقيقية **ماتتنسخش** — اعمل seed بسيط (4 مستخدمين تجريبيين).

# مقارنة الحي ↔ staging قبل الاختبار
شغّل `supabase/audit/schema_fingerprint.sql` على المشروعين — لازم الـ
fingerprints متطابقة (policies/functions/triggers/views/rls_tables).

# قاعدة الـ MCP refs
قبل أي كتابة على MCP staging: اطبع `SELECT current_setting('request.jwt.claims')`
ومقارنة project ref — **ارفض الكتابة لو الـ ref بتاع الحي**. ابعتلي الـ refs
وقتها وأنا هلتزم بيها.
