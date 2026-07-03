# AI Monitoring System Setup Guide

## نظام مراقبة الذكاء الاصطناعي (AI Monitoring Module)

### المميزات الرئيسية:

1. **Gaze Tracking (تتبع حركة العين)**
   - إيقاف الفيديو تلقائياً إذا ابتعدت العين عن الشاشة لـ 5 ثوانٍ
   - حظر مشاهدة الفيديو لمدة 5 دقائق عند الانتهاك

2. **Emotion Recognition (تحليل المشاعر)**
   - تحليل تعبيرات الوجه (مرتبك، ملول، مستوعب، إلخ)
   - تسجيل البيانات كل دقيقة في Supabase (مخفية عن الطلاب)

3. **Engagement Score (معدل التفاعل)**
   - تقرير للمدرس بنهاية الفيديو يوضح معدل تركيز الطلاب
   - تحديد الأجزاء المربكة التي تحتاج إعادة شرح

4. **Head Pose & Person Detection (اكتشاف الأشخاص)**
   - اكتشاف وجود أكثر من شخص أمام الكاميرا
   - إنذار بعد 3 انتهاكات، حظر 5 ساعات عند التكرار

5. **Exam Phone Detection (كشف الهواتف في الامتحانات)**
   - اكتشاف استخدام هاتف خارجي أثناء الامتحان
   - حظر 30 دقيقة للمخالفة الأولى، حظر نهائي للتكرار

---

## الملفات المُنشأة:

### 1. Database Migration
`@supabase/migrations_manual/17_ai_monitoring_system.sql`

جدول Supabase يحتوي على:
- `ai_monitoring_logs`: سجلات المراقبة (مخفية عن الطلاب)
- `ai_monitoring_alerts`: الإنذارات الفورية
- `user_violation_bans`: سجل الحظر
- `video_engagement_reports`: تقارير التفاعل للمدرسين

### 2. React Hooks
`@src/hooks/useAIMonitoring.ts`

Hook يدير:
- MediaPipe Face Mesh للكشف عن الوجه
- تتبع العين والمشاعر
- حساب معدل التفاعل
- إرسال البيانات لـ Supabase

### 3. Components

#### `@src/components/ai/AIMonitoredVideoPlayer.tsx`
مشغل فيديو مدمج مع نظام المراقبة:
```tsx
import { AIMonitoredVideoPlayer } from './components/ai';

<AIMonitoredVideoPlayer
  videoUrl="https://..."
  videoId="video-123"
  courseId="course-456"
  title="Video Title"
  onComplete={() => console.log('Completed')}
  onProgress={(p) => console.log('Progress:', p)}
  isEnrolled={true}
/>
```

#### `@src/components/ai/AIExamMonitor.tsx`
غلاف للامتحانات مع مراقبة مشددة:
```tsx
import { AIExamMonitor } from './components/ai';

<AIExamMonitor
  quizId="quiz-123"
  onViolation={(type, severity) => console.log('Violation:', type)}
  onBanned={(reason) => console.log('Banned:', reason)}
>
  <QuizComponent />
</AIExamMonitor>
```

#### `@src/components/ai/EngagementReport.tsx`
تقرير تفاعل الطلاب للمدرس:
```tsx
import { EngagementReport } from './components/ai';

<EngagementReport
  videoId="video-123"
  courseId="course-456"
/>
```

---

## خطوات التفعيل:

### 1. تطبيق الـ Migration على Supabase
```sql
-- في Supabase Dashboard > SQL Editor
-- انسخ محتوى ملف:
-- supabase/migrations_manual/17_ai_monitoring_system.sql
```

### 2. تحديث CourseVideosSection لاستخدام المشغل الجديد

في `@src/components/course/CourseVideosSection.tsx`:

```tsx
// استبدل:
const handleWatchClick = () => {
  openSecureLink(video.video_url);
};

// بـ:
import { AIMonitoredVideoPlayer } from '../ai';

// في مكان عرض الفيديو:
<AIMonitoredVideoPlayer
  videoUrl={video.video_url}
  videoId={video.id}
  courseId={courseId}
  title={video.title}
  isEnrolled={isEnrolled}
  onComplete={handleMarkComplete}
/>
```

### 3. تحديث صفحة الامتحانات

في صفحة الامتحانات (`QuizPlayPage.tsx` أو ما يماثلها):

```tsx
import { AIExamMonitor } from '../../components/ai';

// غلاف للامتحان:
<AIExamMonitor
  quizId={quiz.id}
  onViolation={handleViolation}
  onBanned={handleBan}
>
  <QuizPlayer quiz={quiz} />
</AIExamMonitor>
```

### 4. إضافة تقرير التفاعل للمدرسين

في لوحة تحكم المدرس/الإدمن:

```tsx
import { EngagementReport } from '../../components/ai';

// تبويب التقارير:
<TabsContent value="engagement">
  <EngagementReport
    videoId={selectedVideo.id}
    courseId={courseId}
  />
</TabsContent>
```

---

## نظام العقوبات:

| الانتهاك | العقوبة الأولى | العقوبة المتكررة |
|----------|---------------|-----------------|
| ابتعاد العين > 5 ثواني | إيقاف الفيديو + حظر 5 دقائق | حظر 5 دقائق |
| أكثر من شخص | إنذار ×3 | حظر 5 ساعات |
| هاتف خارجي (فيديو) | إنذار | إنذار |
| هاتف خارجي (امتحان) | حظر 30 دقيقة | حظر نهائي |

---

## ملاحظات أمان مهمة:

1. **خصوصية البيانات**:
   - سجلات المراقبة مخفية عن الطلاب (RLS Policies)
   - فقط الإدمن يمكنه رؤية التقارير
   - البيانات مشفرة في transit و rest

2. **الكاميرا**:
   - يجب طلب إذن المستخدم صراحةً
   - الفيديو لا يُرفع للسيرفر، فقط معالجة محلية
   - يمكن إيقاف المراقبة في أي وقت

3. **الحظر**:
   - الحظر يتم تلقائياً عبر Supabase
   - يمكن للإدمن رفع الحظر يدوياً
   - سجل الانتهاكات محفوظ للمراجع

---

## الاختبار:

1. افتح فيديو كطالب مسجل
2. ابتعد عن الكاميرا لـ 5 ثوانٍ
3. تحقق من إيقاف الفيديو تلقائياً
4. تحقق من ظهور شاشة الحظر لـ 5 دقائق

---

## الدعم:

للمزيد من المعلومات، راجع:
- MediaPipe Docs: https://mediapipe.dev
- TensorFlow.js: https://www.tensorflow.org/js
- Supabase RLS: https://supabase.com/docs/guides/auth/row-level-security
