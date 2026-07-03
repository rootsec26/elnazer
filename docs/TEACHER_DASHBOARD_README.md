# 🎓 نظام لوحة تحكم المدرس - Teacher Dashboard

## 📋 نظرة عامة

تم إنشاء نظام متكامل لـ "لوحة تحكم المدرس" يحتوي على:
- 📊 تحليلات ذكية لأداء الطلاب
- 🚨 نظام تنبيهات تلقائي
- 🎬 توصيات فيديوهات ذكية
- 📈 رسوم بيانية وتنبؤات

## 📁 الملفات المنشأة

### 1. SQL Migrations (Supabase)

| الملف | الوصف |
|-------|--------|
| `03_teacher_dashboard_tables.sql` | الجداول الأساسية + RLS Policies |
| `04_teacher_dashboard_alerts.sql` | نظام التنبيهات + Anomaly Detection |
| `05_video_recommendations.sql` | نظام توصية الفيديوهات |

### 2. TypeScript Types

| الملف | الوصف |
|-------|--------|
| `src/types/teacherDashboard.ts` | جميع أنواع البيانات |

### 3. React Hooks

| الملف | الوصف |
|-------|--------|
| `src/hooks/useTeacherDashboard.ts` | هوكس متكاملة للبيانات |

### 4. UI Components

| الملف | الوصف |
|-------|--------|
| `src/components/teacher/StudentCard.tsx` | بطاقة الطالب |
| `src/components/teacher/AlertCard.tsx` | بطاقة التنبيه |
| `src/components/teacher/RecommendationCard.tsx` | بطاقة التوصية |
| `src/components/teacher/RiskIndicator.tsx` | مؤشر الخطر |
| `src/components/teacher/index.ts` | تصدير المكونات |

### 5. Pages

| الملف | الوصف |
|-------|--------|
| `src/pages/teacher/TeacherDashboard.tsx` | الصفحة الرئيسية |

---

## 🚀 خطوات التفعيل

### الخطوة 1: تطبيق SQL Migrations

```bash
# في Supabase Dashboard > SQL Editor
# نفذ الملفات بالترتيب:

1. 03_teacher_dashboard_tables.sql
2. 04_teacher_dashboard_alerts.sql
3. 05_video_recommendations.sql
```

### الخطوة 2: إضافة العمود `topics` للفيديوهات

```sql
-- تأكد من وجود عمود topics في course_videos
ALTER TABLE course_videos 
ADD COLUMN IF NOT EXISTS topics TEXT[] DEFAULT '{}';

-- إضافة index للبحث السريع
CREATE INDEX IF NOT EXISTS idx_course_videos_topics 
ON course_videos USING GIN(topics);
```

### الخطوة 3: تحديث بيانات الفيديوهات

```sql
-- مثال: تحديث مواضيع الفيديوهات
UPDATE course_videos 
SET topics = ARRAY['grammar', 'tenses', 'present_simple']
WHERE title ILIKE '%present simple%';
```

### الخطوة 4: إضافة المسارات في App.tsx

```typescript
import { TeacherDashboard } from './pages/teacher/TeacherDashboard';

// في App.tsx
<Route path="/teacher/dashboard" element={<TeacherDashboard />} />
```

---

## 🎯 خوارزميات النظام

### 1. Risk Score Algorithm (خوارزمية مؤشر الخطر)

```typescript
// Formula: (grade_drop * 0.4) + (inactivity * 0.3) + (incomplete * 0.2) + (failures * 0.1)

// Low Risk:    0-29
// Medium Risk: 30-59  
// High Risk:   60-100
```

**عوامل الخطر:**
- 🔴 **انخفاض الدرجات** (40%): Z-Score للدرجات الأخيرة
- 🟡 **قلة النشاط** (30%): أيام منذ آخر دخول
- 🟠 **واجبات غير منجزة** (20%)
- 🔵 **نسبة رسوب الاختبارات** (10%)

### 2. Z-Score Anomaly Detection (اكتشاف الانخفاض المفاجئ)

```
Z-Score = (Current Grade - Mean) / Standard Deviation

If Z-Score < -1.5 → Anomaly Detected (انخفاض غير طبيعي)
If Z-Score < -2.0 → Sharp Drop (انخفاض حاد)
```

**نسبة الثقة:**
- 85%+ → Critical (حرج)
- 70-84% → Warning (تحذير)
- <70% → Info (معلومة)

### 3. Video Matching Algorithm (خوارزمية توصية الفيديوهات)

```typescript
// Match Score = (Matching Topics / Total Weak Topics) × 100

Priority Factors:
1. نسبة تطابق المواضيع (Topics Coverage)
2. مستوى الصعوبة (Difficulty Level)
3. مدة الفيديو (Shorter = Higher Priority)
4. تقييمات الطلاب السابقين
```

---

## 📊 الـ Views المُنشأة

### 1. `high_risk_students`
طلاب الخطر العالي مع بياناتهم

### 2. `unread_alerts_with_student`
التنبيهات غير المقروءة مع بيانات الطالب

### 3. `teacher_alerts_summary`
ملخص تنبيهات كل مدرس

### 4. `student_recommendations_enriched`
التوصيات مع بيانات الفيديو الكاملة

### 5. `teacher_recommendations_stats`
إحصائيات فعالية التوصيات

---

## 🔔 أنواع التنبيهات

| النوع | الشرط | السلوك |
|-------|-------|--------|
| `grade_drop` | Z-Score < -1.5 | تنبيه فوري + Toast |
| `inactivity` | >7 أيام غياب | تنبيه يومي |
| `risk_level_change` | Low→Medium أو Medium→High | تنبيه عاجل |
| `quiz_failure` | درجة < 60% | اقتراح فيديوهات |
| `assignment_missing` | موعد تسليم فائت | تذكير |

---

## 🎬 نظام التوصيات

### التدفق:
```
Quiz Completed
    ↓
Error Analysis (quiz_error_analysis)
    ↓
Extract Weak Topics
    ↓
Find Matching Videos (topics && weak_topics)
    ↓
Calculate Match Score
    ↓
Save Recommendations (7 days expiry)
    ↓
Notify Student (Real-time)
```

### التقييم:
- الطالب يشاهد الفيديو → `is_viewed = true`
- الطالب يقيّم → `is_helpful` + feedback
- المدرس يرى نسبة الفعالية

---

## 🔧 دوال SQL الرئيسية

### `calculate_risk_score()`
حساب مؤشر الخطر للطالب

### `detect_grade_anomaly()`
اكتشاف الانخفاض المفاجئ باستخدام Z-Score

### `create_grade_drop_alert()`
إنشاء تنبيه انخفاض تلقائي

### `generate_video_recommendations()`
توليد توصيات فيديوهات

### `save_video_recommendations()`
حفظ التوصيات في الجدول

### `update_student_analytics()`
تحديث تحليلات الطالب (يُستدعى بعد كل اختبار)

---

## ⚡ Real-time Features

### Supabase Realtime Subscriptions:

```typescript
// التنبيهات الجديدة
channel(`teacher_alerts_${teacherId}`)
  .on('INSERT', (payload) => {
    toast.warning(payload.new.message);
    playNotificationSound(); // اختياري
  });

// تحديثات الطلاب
channel(`teacher_students_${teacherId}`)
  .on('*', () => refetchStudents());
```

---

## 📱 استخدام الـ Hooks

### `useTeacherDashboardStats()`
```typescript
const { stats, loading, refetch } = useTeacherDashboardStats();
// stats: totalStudents, criticalStudents, unreadAlerts, etc.
```

### `useTeacherStudents()`
```typescript
const { students, loading } = useTeacherStudents(
  { riskLevel: ['high'], searchQuery: 'أحمد' },
  'riskScore',
  'desc'
);
```

### `useTeacherAlerts()`
```typescript
const { 
  alerts, 
  unreadCount, 
  markAsRead, 
  dismissAlert,
  markAllAsRead 
} = useTeacherAlerts({ severity: ['critical', 'warning'] });
```

### `useVideoRecommendations()`
```typescript
const { 
  recommendations, 
  generateRecommendations,
  markAsViewed,
  rateRecommendation 
} = useVideoRecommendations(studentId);
```

### `useTeacherActions()`
```typescript
const { 
  createAlert, 
  checkGradeDrop,
  generateAllRecommendations 
} = useTeacherActions();
```

---

## 🎨 المكونات UI

### StudentCard
```tsx
<StudentCard 
  student={student}
  isSelected={selectedId === student.studentId}
  onClick={setSelectedStudent}
  compact={false}
/>
```

### AlertCard
```tsx
<AlertCard 
  alert={alert}
  onMarkRead={markAsRead}
  onDismiss={dismissAlert}
  compact={false}
/>
```

### RecommendationCard
```tsx
<RecommendationCard 
  recommendation={recommendation}
  onMarkViewed={markAsViewed}
  onRate={rateRecommendation}
/>
```

### RiskIndicator
```tsx
<RiskIndicator 
  level="high" 
  score={75} 
  showScore={true}
  size="md"
/>
```

---

## 🔒 RLS Policies

### Teacher Alerts:
- SELECT: المدرس يشوف تنبيهاته فقط
- UPDATE: المدرس يحدث تنبيهاته
- INSERT: النظام فقط

### Student Analytics:
- SELECT: المدرس + الطالب نفسه + Admin
- UPDATE: المدرس فقط

### Recommendations:
- SELECT: الطالب + المدرس
- UPDATE: الطالب (لـ is_viewed, is_helpful)
- INSERT: المدرس + النظام

---

## 📈 Future Enhancements

### المرحلة 2 (مقترحة):
- [ ] Heatmap visualization للأداء
- [ ] Grade trend charts (Recharts)
- [ ] Predictive analytics (Linear regression)
- [ ] Student comparison tools
- [ ] Automated intervention suggestions

### المرحلة 3 (مقترحة):
- [ ] AI-powered chatbot for teachers
- [ ] Automated parent notifications
- [ ] Personalized study plan generator
- [ ] Peer grouping (students with similar weaknesses)

---

## 🆘 Troubleshooting

### المشكلة: التنبيهات لا تظهر
**الحل:** تأكد من:
1. تشغيل SQL migrations
2. إعداد RLS policies بشكل صحيح
3. تشغيل Supabase Realtime

### المشكلة: توصيات الفيديوهات فارغة
**الحل:** تأكد من:
1. إضافة عمود `topics` للفيديوهات
2. ملء بيانات `topics` بشكل صحيح
3. وجود أخطاء في `quiz_error_analysis`

### المشكلة: Risk Score = 0 دائماً
**الحل:** تأكد من:
1. وجود اختبارات سابقة للطالب
2. تشغيل `update_student_analytics()` بعد كل اختبار
3. وجود بيانات في `student_analytics`

---

## 📞 دعم

لأي مشاكل أو اقتراحات، يرجى مراجعة:
1. Logs في Supabase Dashboard
2. Browser Console للـ React Errors
3. Network Tab للـ API Calls

---

**✅ النظام جاهز للاستخدام!**
