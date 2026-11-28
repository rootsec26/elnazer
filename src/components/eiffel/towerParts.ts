/**
 * Content for each part of the interactive tower.
 * `id` matches the `userData.partId` groups inside EiffelTower.
 * The tower is a visual metaphor for the student's English journey.
 */

export interface TowerPartText {
  ar: string;
  en: string;
}

export interface TowerPartHighlight {
  ar: string;
  en: string;
}

export interface TowerPartWord {
  word: string;
  ar: string;
  example: string;
}

export interface TowerPart {
  id: string;
  order: number;
  /** accent color used for UI highlights of this part */
  accent: string;
  title: TowerPartText;
  tagline: TowerPartText;
  description: TowerPartText;
  /** what the student will learn */
  highlights: TowerPartHighlight[];
  words: TowerPartWord[];
  /** tip from the teacher */
  tip: TowerPartText;
  cta: { label: TowerPartText; href: string };
  /** rough camera defaults — tuned later in the camera step */
  camera: {
    position: [number, number, number];
    target: [number, number, number];
  };
}

export const towerParts: TowerPart[] = [
  {
    id: "legs",
    order: 0,
    accent: "#d4a24e",
    title: { ar: "الأساسات", en: "Foundations" },
    tagline: { ar: "ابني إنجليزيتك على أرض ثابتة", en: "Build your English on solid ground" },
    description: {
      ar: "كل لغة قوية بتبدأ بأساس متين. هنا بتتعلم الحروف والنطق والكلمات والقواعد الأولى بطريقة مبسطة من الصفر.",
      en: "Every strong language starts with a solid base. Learn the alphabet, pronunciation, first words and basic grammar, simply, from zero.",
    },
    highlights: [
      { ar: "الحروف والنطق الصحيح", en: "Alphabet and correct pronunciation" },
      { ar: "أهم الكلمات الأساسية", en: "Your first essential words" },
      { ar: "قواعد الجملة البسيطة", en: "Simple sentence structure" },
    ],
    words: [
      { word: "Foundation", ar: "الأساس", example: "Good grammar is the foundation of fluent English." },
      { word: "Alphabet", ar: "الحروف الأبجدية", example: "Learn the alphabet first." },
      { word: "Pronounce", ar: "ينطق", example: "Listen and pronounce each word clearly." },
    ],
    tip: {
      ar: "ابدأ بخطوات صغيرة كل يوم، الاستمرار أهم من السرعة.",
      en: "Start with small daily steps. Consistency beats speed.",
    },
    cta: { label: { ar: "شوف دروس الفيديو", en: "Watch video lessons" }, href: "/courses" },
    camera: { position: [0, 4, 11], target: [0, 2, 0] },
  },
  {
    id: "arches",
    order: 1,
    accent: "#7fb4ff",
    title: { ar: "بوابة البداية", en: "The Gateway" },
    tagline: { ar: "من هنا تبدأ رحلتك", en: "Your journey starts here" },
    description: {
      ar: "قبل ما تطلع، لازم تعرف مستواك وهدفك. هنا بتفهم إزاي تستخدم المنصة وتحط خطتك الدراسية.",
      en: "Before you climb, know your level and your goal. Learn how to use the platform and set your study plan.",
    },
    highlights: [
      { ar: "تعرّف على مستواك", en: "Find your level" },
      { ar: "حدّد هدفك", en: "Set a clear goal" },
      { ar: "اتعلم تذاكر على المنصة إزاي", en: "Learn how to study on the platform" },
    ],
    words: [
      { word: "Start", ar: "يبدأ", example: "Today is the day to start." },
      { word: "Goal", ar: "هدف", example: "Set a clear goal for this month." },
      { word: "Plan", ar: "خطة", example: "A good plan makes learning easier." },
    ],
    tip: {
      ar: "اكتب هدفك في ورقة وعلّقها قدامك.",
      en: "Write your goal on paper and keep it in front of you.",
    },
    cta: { label: { ar: "ابدأ الآن", en: "Start now" }, href: "/" },
    camera: { position: [0, 4.5, 11], target: [0, 2.5, 0] },
  },
  {
    id: "floor1",
    order: 2,
    accent: "#6ee7b7",
    title: { ar: "المستوى الأول: مبتدئ", en: "Level 1: Beginner" },
    tagline: { ar: "أول جمل وأول محادثات", en: "First sentences, first conversations" },
    description: {
      ar: "تتعلم تعرّف نفسك وتتكلم عن يومك وتكوّن جمل صحيحة بسيطة، وتفهم الأزمنة الأساسية بسهولة.",
      en: "Learn to introduce yourself, talk about your day and build correct simple sentences, with the basic tenses made easy.",
    },
    highlights: [
      { ar: "التعريف بالنفس والحياة اليومية", en: "Introductions and daily life" },
      { ar: "الأزمنة الأساسية", en: "Basic tenses" },
      { ar: "محادثات قصيرة", en: "Short everyday conversations" },
    ],
    words: [
      { word: "Introduce", ar: "يقدّم", example: "Let me introduce myself." },
      { word: "Daily routine", ar: "الروتين اليومي", example: "I wake up early every day." },
      { word: "Simple", ar: "بسيط", example: "Use simple sentences first." },
    ],
    tip: {
      ar: "اتكلم بصوت عالي حتى لو لوحدك.",
      en: "Speak out loud, even when you are alone.",
    },
    cta: { label: { ar: "حمّل ملفات المستوى", en: "Get the study files" }, href: "/subjects" },
    camera: { position: [0, 7, 11], target: [0, 5.7, 0] },
  },
  {
    id: "floor2",
    order: 3,
    accent: "#f0abfc",
    title: { ar: "المستوى الثاني: متوسط", en: "Level 2: Intermediate" },
    tagline: { ar: "كوّن أفكارك وعبّر عنها", en: "Form your ideas and express them" },
    description: {
      ar: "هنا بتقوّي القراءة والكتابة والاستماع، وتتقن الأزمنة، وتبدأ تعبّر عن رأيك بثقة.",
      en: "Strengthen your reading, writing and listening, master the tenses, and start expressing your opinion with confidence.",
    },
    highlights: [
      { ar: "قراءة وفهم نصوص", en: "Reading and comprehension" },
      { ar: "كتابة فقرات منظمة", en: "Writing clear paragraphs" },
      { ar: "استماع وفهم المتحدثين", en: "Listening to real speakers" },
    ],
    words: [
      { word: "Improve", ar: "يحسّن", example: "I want to improve my speaking." },
      { word: "Fluent", ar: "يتحدث بطلاقة", example: "She is fluent in English." },
      { word: "Opinion", ar: "رأي", example: "In my opinion, practice is the key." },
    ],
    tip: {
      ar: "اقرأ أو اسمع حاجة بالإنجليزي كل يوم ولو 10 دقايق.",
      en: "Read or listen to something in English every day, even for 10 minutes.",
    },
    cta: { label: { ar: "جرّب اختبار", en: "Take a quiz" }, href: "/quizzes" },
    camera: { position: [0, 12.5, 10], target: [0, 11.5, 0] },
  },
  {
    id: "upperShaft",
    order: 4,
    accent: "#fbbf24",
    title: { ar: "رحلة التقدّم", en: "The Climb" },
    tagline: { ar: "التدريب هو سر الوصول", en: "Practice is the secret to reaching the top" },
    description: {
      ar: "بين المستويات بتتدرّب وتختبر نفسك وتراجع أخطاءك. كل تمرين بيقرّبك خطوة من القمة.",
      en: "Between levels you practice, test yourself and review your mistakes. Every exercise brings you closer to the top.",
    },
    highlights: [
      { ar: "تمارين واختبارات مستمرة", en: "Ongoing exercises and quizzes" },
      { ar: "مراجعة الأخطاء", en: "Reviewing your mistakes" },
      { ar: "متابعة تقدّمك", en: "Tracking your progress" },
    ],
    words: [
      { word: "Practice", ar: "يتمرّن", example: "Practice makes perfect." },
      { word: "Review", ar: "يراجع", example: "Review the lesson before the quiz." },
      { word: "Mistake", ar: "خطأ", example: "Don't fear mistakes; learn from them." },
    ],
    tip: {
      ar: "الغلط جزء من التعلّم، المهم تعرف غلطت فين.",
      en: "Mistakes are part of learning. What matters is knowing where you slipped.",
    },
    cta: { label: { ar: "ابدأ تدريب", en: "Start practicing" }, href: "/quizzes" },
    camera: { position: [0, 20, 10], target: [0, 19, 0] },
  },
  {
    id: "floor3",
    order: 5,
    accent: "#60a5fa",
    title: { ar: "المستوى الثالث: متقدم", en: "Level 3: Advanced" },
    tagline: { ar: "طلاقة وثقة", en: "Fluency and confidence" },
    description: {
      ar: "هنا بتوصل لمستوى الطلاقة: مفردات أعمق، أسلوب أقوى، وتحضير للاختبارات الدولية.",
      en: "Reach fluency with deeper vocabulary, stronger style and preparation for international exams.",
    },
    highlights: [
      { ar: "مفردات وتعبيرات متقدمة", en: "Advanced vocabulary and expressions" },
      { ar: "كتابة ومحادثة احترافية", en: "Professional writing and speaking" },
      { ar: "تحضير للاختبارات", en: "Exam preparation" },
    ],
    words: [
      { word: "Confident", ar: "واثق", example: "He speaks with confidence." },
      { word: "Achieve", ar: "يحقق", example: "You can achieve your goals." },
      { word: "Master", ar: "يتقن", example: "Master the tenses step by step." },
    ],
    tip: {
      ar: "فكّر بالإنجليزي بدل ما تترجم من العربي.",
      en: "Try to think in English instead of translating from Arabic.",
    },
    cta: { label: { ar: "شوف المحتوى المتقدم", en: "Explore advanced content" }, href: "/courses" },
    camera: { position: [0, 28.5, 9], target: [0, 27.6, 0] },
  },
  {
    id: "antenna",
    order: 6,
    accent: "#f87171",
    title: { ar: "القمة: الشهادات والتميّز", en: "The Summit: Certificates and Beyond" },
    tagline: { ar: "ثمرة تعبك", en: "The reward for your effort" },
    description: {
      ar: "لما توصل القمة بتاخد شهادتك وتكسب مكافآتك، وتبقى جاهز تستخدم إنجليزيتك في الدراسة والشغل والسفر.",
      en: "At the summit you earn your certificate and rewards, ready to use your English for study, work and travel.",
    },
    highlights: [
      { ar: "شهادات معتمدة من المنصة", en: "Platform certificates" },
      { ar: "مكافآت للمتميزين", en: "Rewards for top students" },
      { ar: "إنجليزي جاهز للحياة الحقيقية", en: "English ready for real life" },
    ],
    words: [
      { word: "Certificate", ar: "شهادة", example: "I earned my English certificate." },
      { word: "Reward", ar: "مكافأة", example: "Hard work deserves a reward." },
      { word: "Success", ar: "نجاح", example: "Success starts with one step." },
    ],
    tip: {
      ar: "كل قمة بدأت بخطوة، وأنت بدأت.",
      en: "Every summit started with one step, and you have started.",
    },
    cta: { label: { ar: "شهاداتي", en: "My certificates" }, href: "/student-dashboard" },
    camera: { position: [0, 32.5, 9], target: [0, 31.5, 0] },
  },
];

/** World-space anchor points for the hover label of each part. */
export const PART_ANCHORS: Record<string, [number, number, number]> = {
  legs: [0, 2.6, 0],
  arches: [0, 3.4, 0],
  floor1: [0, 6.8, 0],
  floor2: [0, 11.8, 0],
  upperShaft: [0, 19.5, 0],
  floor3: [0, 28, 0],
  antenna: [0, 31.5, 0],
};
