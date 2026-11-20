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
  /** Stage slug — one of the 4 core systems OR a dynamic stage id from stage_cards. */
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

/**
 * صف من جدول stage_cards في قاعدة البيانات.
 * `id` هو نفسه SystemId (preparatory / baccalaureate / general / azhari)
 * وهو المفتاح الثابت اللي بيربط الكارت بنظام المحتوى — الاسم قابل للتعديل
 * بس الـ id مش بيتغير أبداً.
 */
export interface StageCardRow {
  id: string;
  sort_order: number;
  name_ar: string;
  name_en: string;
  description_ar: string;
  description_en: string;
  badge_text_ar: string;
  badge_text_en: string;
  image_url: string | null;
  image_object_position: string;
  image_alt_ar: string;
  image_alt_en: string;
  is_active: boolean;
}

const pick = (value: string | null | undefined, fallback: string): string =>
  value && value.trim() ? value : fallback;

/**
 * يدمج صفوف stage_cards فوق القيم الافتراضية في LEVEL_CARDS.
 * - الـ 4 مراحل الأساسية بتندمج مع بياناتها الافتراضية.
 * - أي مرحلة جديدة (slug مش من الأنظمة الأساسية) بتتبني بالكامل من صف
 *   الداتابيز — الصورة الفاضية بتعرض placeholder "صورة قريبًا".
 * - الصفوف المعطّلة (is_active=false) مش بتظهر للطلاب.
 * - الترتيب بييجي من sort_order في الداتابيز.
 */
export function buildLevelCards(rows: StageCardRow[] | null | undefined): LevelCardData[] {
  if (!rows || rows.length === 0) return LEVEL_CARDS;

  const defaultsById = new Map(LEVEL_CARDS.map((card) => [card.id as string, card]));
  const activeRows = rows
    .filter((row) => row.is_active)
    .sort((a, b) => a.sort_order - b.sort_order);

  if (activeRows.length === 0) return LEVEL_CARDS;

  const seen = new Set<string>();
  const cards: LevelCardData[] = [];

  for (const row of activeRows) {
    const def = defaultsById.get(row.id);
    seen.add(row.id);

    if (!def) {
      // مرحلة ديناميكية جديدة — كل بياناتها من الداتابيز
      const nameAr = pick(row.name_ar, row.name_en || row.id);
      const nameEn = pick(row.name_en, row.name_ar || row.id);
      cards.push({
        id: row.id,
        image: row.image_url?.trim() ? row.image_url : null,
        objectPosition: row.image_object_position?.trim() || "center",
        title: { ar: nameAr, en: nameEn },
        description: {
          ar: row.description_ar?.trim() ?? "",
          en: row.description_en?.trim() ?? "",
        },
        gradesLabel: {
          ar: row.badge_text_ar?.trim() ?? "",
          en: row.badge_text_en?.trim() ?? "",
        },
        imageAlt: {
          ar: pick(row.image_alt_ar, nameAr),
          en: pick(row.image_alt_en, nameEn),
        },
      });
      continue;
    }

    cards.push({
      ...def,
      image: row.image_url?.trim() ? row.image_url : def.image,
      objectPosition: row.image_object_position?.trim() || def.objectPosition,
      title: {
        ar: pick(row.name_ar, def.title.ar),
        en: pick(row.name_en, def.title.en),
      },
      description: {
        ar: pick(row.description_ar, def.description.ar),
        en: pick(row.description_en, def.description.en),
      },
      gradesLabel: {
        ar: pick(row.badge_text_ar, def.gradesLabel.ar),
        en: pick(row.badge_text_en, def.gradesLabel.en),
      },
      imageAlt: {
        ar: pick(row.image_alt_ar, def.imageAlt.ar),
        en: pick(row.image_alt_en, def.imageAlt.en),
      },
    });
  }

  // أي مرحلة موجودة في الكود ومش موجودة في الداتابيز تفضل ظاهرة ببياناتها الافتراضية
  for (const def of LEVEL_CARDS) {
    if (!seen.has(def.id as string)) cards.push(def);
  }

  return cards;
}
