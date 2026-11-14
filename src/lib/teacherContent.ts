// Static marketing content for the public /teacher page.
// Edit the Arabic/English strings here — the page picks the right one
// automatically based on the active site language.
// Anything marked "TODO" is a placeholder waiting for real data.

export interface LocalizedText {
  ar: string;
  en: string;
}

const L = (ar: string, en: string): LocalizedText => ({ ar, en });

export const teacherContent = {
  // ── Hero ──────────────────────────────────────────────────────────
  hero: {
    role: L('مدرس اللغة الإنجليزية', 'English Language Teacher'),
    intro: L(
      'أهلاً بيك! أنا Mr Mido، ومدرّس إنجليزي بتحب اللغة تتبسّط للطالب وتدخل في حياته اليومية — مش بس تتحفظ في الامتحان. معايا هتلاقي شرح واضح، تدريبات مستمرة، ومتابعة لحد ما توصل.',
      'Hey! I\'m Mr Mido, an English teacher who believes the language should be simple, useful, and part of daily life — not just something to memorize for exams. You\'ll find clear explanations, constant practice, and follow-up until you get there.'
    ),
    startLearning: L('ابدأ التعلم', 'Start Learning'),
    followFacebook: L('تابعني على فيسبوك', 'Follow me on Facebook'),
    floatingBadge: L('متاح على المنصة', 'Available on the platform'),
  },

  // ── Stats — "بالأرقام" ────────────────────────────────────────────
  // Real numbers come from the teacher_profile / get_teacher_stats RPC.
  // No placeholder numbers: missing data renders as "—" on the page.
  stats: {
    studentsLabel: L('طالب على المنصة', 'Students on the platform'),
    experienceLabel: L('سنين خبرة', 'Years of experience'),
    coursesLabel: L('كورس على المنصة', 'Courses on the platform'),
    lessonsLabel: L('درس وملخص', 'Lessons & summaries'),
  },

  // ── About ─────────────────────────────────────────────────────────
  about: {
    title: L('نبذة عن المستر', 'About Mr. Mido'),
    // Fallback paragraph if the DB bio fields are empty.
    fallbackBio: L(
      'مدرس لغة إنجليزية بيهتم يبسّط اللغة للطالب ويخليه يفهمها ويستخدمها في الحياة، مش بس يحفظها للامتحان. شرحي مبني على التبسيط من الأساس، أمثلة من الواقع اليومي، ومتابعة مستمرة مع كل طالب لحد ما يوصل للمستوى اللي يريده.',
      'An English teacher who believes in simplifying the language so students understand it and actually use it in life — not just memorize it for exams. My approach is built on simplicity from the ground up, real-life examples, and continuous follow-up with every student until they reach their goals.'
    ),
    wordTitle: L('كلمة من Mr Mido', 'A word from Mr. Mido'),
  },

  // ── Why learn with him ────────────────────────────────────────────
  why: {
    title: L('ليه تتعلم مع Mr Mido؟', 'Why learn with Mr. Mido?'),
    subtitle: L(
      'مش بس دروس — ده أسلوب تعليم بيفرق معاك فعلاً.',
      'Not just lessons — a teaching style that actually makes a difference.'
    ),
    cards: [
      {
        icon: 'simplify',
        title: L('شرح مبسّط من الأساس', 'Simplified from the basics'),
        desc: L('كل درس بيبدأ من الصفر وبأسلوب سهل يفهمه أي حد، من غير مصطلحات معقدة.', 'Every lesson starts from zero in a way anyone can understand — no complicated jargon.'),
      },
      {
        icon: 'practice',
        title: L('تدريبات بعد كل درس', 'Practice after every lesson'),
        desc: L('واجبات وتمارين تطبيقية بعد كل حصة عشان المعلومة تثبت مش تعدي.', 'Homework and practical exercises after every session so knowledge sticks.'),
      },
      {
        icon: 'followup',
        title: L('متابعة مستمرة', 'Continuous follow-up'),
        desc: L('أسئلة الطلاب بتتابع وتتحل على طول، ومفيش حد بيفضل لوحده.', 'Student questions are followed up and answered right away — nobody is left alone.'),
      },
      {
        icon: 'exam',
        title: L('مراجعات قبل الامتحانات', 'Pre-exam reviews'),
        desc: L('مراجعات منظمة وتدريبات مركزة قبل أي امتحان عشان تدخل وأنت واثق.', 'Organized reviews and focused drills before any exam so you walk in confident.'),
      },
      {
        icon: 'speaking',
        title: L('محادثة واستماع', 'Speaking & listening'),
        desc: L('تركيز على المهارات اللي بتفرق فعلاً: التحدث والفهم مش الحفظ بس.', 'Focus on the skills that truly matter: speaking and comprehension, not just memorization.'),
      },
      {
        icon: 'anytime',
        title: L('محتوى متاح في أي وقت', 'Content available anytime'),
        desc: L('الدروس والمراجعات موجودة على المنصة تقدر ترجع لها في أي وقت.', 'Lessons and reviews live on the platform — come back to them anytime.'),
      },
    ],
  },

  // ── Teaching method ───────────────────────────────────────────────
  method: {
    title: L('طريقة الشرح', 'How I teach'),
    subtitle: L('خطوات مرتبة عشان كل درس يبقى ليه معنى.', 'A clear path so every lesson has a purpose.'),
    steps: [
      { icon: 'explain', title: L('اشرح', 'Explain'), desc: L('القاعدة أو المهارة بتتشرح ببساطة مع أمثلة من الواقع.', 'The rule or skill is explained simply with real-life examples.') },
      { icon: 'apply', title: L('طبّق', 'Apply'), desc: L('تدريبات وأمثلة تطبيقية تثبّت المعلومة في دماغك.', 'Exercises and practical examples to lock the knowledge in.') },
      { icon: 'test', title: L('اختبر نفسك', 'Test yourself'), desc: L('اختبارات قصيرة بعد كل جزء تتأكد بيها إنك فاهم.', 'Short quizzes after each part to make sure you got it.') },
      { icon: 'review', title: L('راجع', 'Review'), desc: L('مراجعات دورية ومتابعة مستمرة على مدار السنة.', 'Periodic reviews and continuous follow-up all year long.') },
    ],
  },

  // ── Subjects / levels ─────────────────────────────────────────────
  subjects: {
    title: L('إيه اللي هتتعلمه؟', 'What will you learn?'),
    subtitle: L('مجالات مركزة بتغطي أساسيات الإنجليزي كامل.', 'Focused areas covering the full basics of English.'),
    cards: [
      { icon: 'grammar', title: L('القواعد', 'Grammar'), desc: L('أساسيات الجرامر بشكل مرتب ومبسّط.', 'Grammar fundamentals, organized and simplified.') },
      { icon: 'vocabulary', title: L('المفردات', 'Vocabulary'), desc: L('كلمات وجمل بتستخدمها في الكلام والكتابة.', 'Words and sentences you actually use in speech and writing.') },
      { icon: 'speaking', title: L('المحادثة', 'Speaking'), desc: L('مهارات التحدث والنطق بثقة.', 'Speaking and pronunciation skills with confidence.') },
      { icon: 'listening', title: L('الاستماع', 'Listening'), desc: L('فهم الإنجليزي المسموع بلهجات مختلفة.', 'Understanding spoken English across different accents.') },
      { icon: 'exam', title: L('مراجعات الامتحانات', 'Exam reviews'), desc: L('تدريبات ومراجعات منظمة قبل الامتحان.', 'Organized drills and reviews before exams.') },
    ],
    latestTitle: L('أحدث الدروس والأخبار', 'Latest lessons & news'),
  },

  // ── Testimonials ──────────────────────────────────────────────────
  testimonials: {
    title: L('آراء الطلاب', 'What students say'),
    subtitle: L('كلام حقيقي من طلاب فعلاً بيتعلموا معاه.', 'Real words from students actually learning with him.'),
    // TODO: replace with real student testimonials
    items: [
      {
        quote: L('الشرح بسيط جدًا، والمراجعات قبل الامتحان ساعدتني أرتّب معلوماتي.', 'The explanation is super simple, and the pre-exam reviews helped me organize everything.'),
        name: L('أحمد م. — طالب ثانوية', 'Ahmed M. — High school student'),
      },
      {
        quote: L('كنت بكره الإنجليزي، بس الطريقة دي خلتني أفهم وأتكلم بثقة.', 'I used to hate English, but this method made me understand and speak with confidence.'),
        name: L('سارة ع. — طالبة إعدادية', 'Sara A. — Prep school student'),
      },
      {
        quote: L('المتابعة المستمرة هي اللي فرقت — مفيش سؤال بيفضل من غير رد.', 'The continuous follow-up is what made the difference — no question goes unanswered.'),
        name: L('كريم ح. — طالب ثانوية', 'Karim H. — High school student'),
      },
    ],
  },

  // ── Follow ────────────────────────────────────────────────────────
  follow: {
    title: L('تابع Mr Mido', 'Follow Mr. Mido'),
    desc: L(
      'تابعني على فيسبوك عشان أحدث الدروس، النصايح، والمراجعات المجانية.',
      'Follow me on Facebook for the latest lessons, tips, and free reviews.'
    ),
    button: L('تابع على فيسبوك', 'Follow on Facebook'),
  },

  // ── Final CTA ─────────────────────────────────────────────────────
  cta: {
    title: L('جاهز تبدأ رحلتك مع الإنجليزي؟', 'Ready to start your English journey?'),
    desc: L(
      'سجّل دلوقتي وابدأ أول خطوة نحو إتقان اللغة مع Mr Mido.',
      'Sign up now and take your first step toward mastering English with Mr. Mido.'
    ),
    primary: L('سجّل دلوقتي', 'Sign up now'),
    secondary: L('تصفح الكورسات', 'Browse courses'),
  },
};

/** Pick the active-language variant of a LocalizedText. */
export const pick = (text: LocalizedText, isAr: boolean): string => (isAr ? text.ar : text.en);
