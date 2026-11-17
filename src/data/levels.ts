import type { SystemId } from "../constants/systems";

/**
 * بيانات كروت "اختار مستواك" في الصفحة الرئيسية.
 *
 * ── صور المراحل ──
 * place them in: public/images/levels/
 *
 *   preparatory.webp       → المرحلة الإعدادية   (موجودة بالفعل)
 *   baccalaureate.webp     → البكالوريا
 *   general-secondary.webp → الثانوية العامة
 *   azhari.webp            → الثانوية الأزهرية
 *
 * لو ملف الصورة مش موجود أو فشل تحميله، الكارت بيعرض placeholder "صورة قريبًا"
 * تلقائيًا — يعني تقدر تضيف الصور بالترتيب ده من غير أي تعديل كود.
 *
 * المقاس المفضل للتصاميم: 1200×900px (نسبة 4:3) — PNG بخلفية شفافة أو WebP —
 * أقل من 200KB. منطقة الصورة في الكارت بنسبة 910/591.
 * لو الصورة شبه مربعة والوش في أعلىها، حط objectPosition: "center 12%".
 */

export interface LevelCardData {
  id: SystemId;
  /** مسار الصورة داخل public/ — null أو ملف غير موجود = placeholder */
  image: string | null;
  /** object-position للصورة (افتراضي: center) */
  objectPosition?: string;
  title: { ar: string; en: string };
  /** وصف قصير مختلف عن العنوان — يظهر في سطر واحد (truncate) */
  description: { ar: string; en: string };
  /** شارة الصفوف (أولى / تانية / تالتة ...) */
  gradesLabel: { ar: string; en: string };
  imageAlt: { ar: string; en: string };
}

/**
 * الترتيب: من الأصغر للأكبر — الإعدادية ← البكالوريا ← الثانوية العامة ← الأزهرية.
 * في RTL أول عنصر يظهر على اليمين تلقائيًا.
 */
export const LEVEL_CARDS: LevelCardData[] = [
  {
    id: "preparatory",
    image: "/images/levels/preparatory.webp",
    objectPosition: "center 12%",
    title: { ar: "المرحلة الإعدادية", en: "Preparatory Stage" },
    description: {
      ar: "أساسيات الإنجليزية من أولى لتالتة إعدادي",
      en: "English basics from 1st to 3rd preparatory",
    },
    gradesLabel: { ar: "أولى / تانية / تالتة إعدادي", en: "1st / 2nd / 3rd Preparatory" },
    imageAlt: { ar: "المرحلة الإعدادية - أستاذ ميدو", en: "Preparatory Stage - Mr. Mido" },
  },
  {
    id: "baccalaureate",
    image: "/images/levels/baccalaureate.webp",
    objectPosition: "center 25%",
    title: { ar: "البكالوريا", en: "Baccalaureate" },
    description: {
      ar: "مراجعات نهائية ونماذج امتحانات البكالوريا",
      en: "Final reviews & baccalaureate exam models",
    },
    gradesLabel: { ar: "تاني ثانوي بس", en: "2nd Secondary only" },
    imageAlt: { ar: "البكالوريا - أستاذ ميدو", en: "Baccalaureate - Mr. Mido" },
  },
  {
    id: "general",
    image: "/images/levels/general-secondary.webp",
    objectPosition: "center 25%",
    title: { ar: "الثانوية العامة", en: "General Secondary" },
    description: {
      ar: "ملخصات وقواعد وتدريبات لكل صفوف الثانوية",
      en: "Summaries, grammar & practice for all grades",
    },
    gradesLabel: { ar: "أولى / تانية / تالتة ثانوي", en: "1st / 2nd / 3rd Secondary" },
    imageAlt: { ar: "طلاب الثانوية العامة", en: "General secondary students" },
  },
  {
    id: "azhari",
    image: "/images/levels/azhari.webp",
    objectPosition: "center 25%",
    title: { ar: "الثانوية الأزهرية", en: "Azhari Secondary" },
    description: {
      ar: "محتوى شامل لصفوف الثانوية الأزهرية",
      en: "Full content for all Azhari secondary grades",
    },
    gradesLabel: { ar: "أولى / تانية / تالتة ثانوي أزهر", en: "1st / 2nd / 3rd Azhari" },
    imageAlt: { ar: "الثانوية الأزهرية - أستاذ ميدو", en: "Azhari Secondary - Mr. Mido" },
  },
];
