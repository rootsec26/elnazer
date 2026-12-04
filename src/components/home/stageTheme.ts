import type { LevelCardData } from "../../data/levels";

/**
 * باليت لونية لكل مرحلة — متناسقة مع هوية المنصة.
 * بتتشارك بين كروت المراحل في الصفحة الرئيسية وصفحة اختيار الصفوف
 * (/stage/:stageId) عشان الشكل يفضل موحّد.
 */
export interface StagePalette {
  hex: string;
  bar: string;
  chip: string;
  cardBg: string;
  iconChip: string;
}

/**
 * باليت لكل مرحلة — متناسقة مع هوية المنصة الزرقاء.
 * ترتيبها مرتبط بالأنظمة الأساسية، وأي مرحلة ديناميكية جديدة
 * بتاخد باليت إضافية من الدورة تلقائيًا.
 */
export const PALETTES: StagePalette[] = [
  {
    // blue — الثانوية العامة
    hex: "#2563EB",
    bar: "bg-blue-500",
    chip: "border-blue-200/70 bg-blue-50 text-blue-700 dark:border-blue-500/30 dark:bg-blue-500/10 dark:text-blue-300",
    cardBg:
      "bg-gradient-to-br from-blue-50 via-white to-indigo-50 dark:from-[#0B1B3F] dark:via-[#0b101b] dark:to-[#131c2e]",
    iconChip: "bg-blue-100 text-blue-600 dark:bg-blue-500/15 dark:text-blue-300",
  },
  {
    // emerald — الثانوية الأزهرية
    hex: "#059669",
    bar: "bg-emerald-500",
    chip: "border-emerald-200/70 bg-emerald-50 text-emerald-700 dark:border-emerald-500/30 dark:bg-emerald-500/10 dark:text-emerald-300",
    cardBg:
      "bg-gradient-to-br from-emerald-50 via-white to-teal-50 dark:from-[#0A2E24] dark:via-[#0b101b] dark:to-[#131c2e]",
    iconChip: "bg-emerald-100 text-emerald-600 dark:bg-emerald-500/15 dark:text-emerald-300",
  },
  {
    // amber — البكالوريا
    hex: "#D97706",
    bar: "bg-amber-500",
    chip: "border-amber-200/70 bg-amber-50 text-amber-700 dark:border-amber-500/30 dark:bg-amber-500/10 dark:text-amber-300",
    cardBg:
      "bg-gradient-to-br from-amber-50 via-white to-orange-50 dark:from-[#3A2408] dark:via-[#0b101b] dark:to-[#131c2e]",
    iconChip: "bg-amber-100 text-amber-600 dark:bg-amber-500/15 dark:text-amber-300",
  },
  {
    // violet — المرحلة الإعدادية
    hex: "#7C3AED",
    bar: "bg-violet-500",
    chip: "border-violet-200/70 bg-violet-50 text-violet-700 dark:border-violet-500/30 dark:bg-violet-500/10 dark:text-violet-300",
    cardBg:
      "bg-gradient-to-br from-violet-50 via-white to-purple-50 dark:from-[#221245] dark:via-[#0b101b] dark:to-[#131c2e]",
    iconChip: "bg-violet-100 text-violet-600 dark:bg-violet-500/15 dark:text-violet-300",
  },
  {
    // rose — مراحل ديناميكية إضافية
    hex: "#E11D48",
    bar: "bg-rose-500",
    chip: "border-rose-200/70 bg-rose-50 text-rose-700 dark:border-rose-500/30 dark:bg-rose-500/10 dark:text-rose-300",
    cardBg:
      "bg-gradient-to-br from-rose-50 via-white to-pink-50 dark:from-[#3A0F22] dark:via-[#0b101b] dark:to-[#131c2e]",
    iconChip: "bg-rose-100 text-rose-600 dark:bg-rose-500/15 dark:text-rose-300",
  },
  {
    // cyan — مراحل ديناميكية إضافية
    hex: "#0891B2",
    bar: "bg-cyan-500",
    chip: "border-cyan-200/70 bg-cyan-50 text-cyan-700 dark:border-cyan-500/30 dark:bg-cyan-500/10 dark:text-cyan-300",
    cardBg:
      "bg-gradient-to-br from-cyan-50 via-white to-sky-50 dark:from-[#0A2A33] dark:via-[#0b101b] dark:to-[#131c2e]",
    iconChip: "bg-cyan-100 text-cyan-600 dark:bg-cyan-500/15 dark:text-cyan-300",
  },
];

const PALETTE_BY_ID: Record<string, number> = {
  general: 0,
  azhari: 1,
  baccalaureate: 2,
  preparatory: 3,
};

export const paletteFor = (level: LevelCardData, index: number): StagePalette =>
  PALETTES[PALETTE_BY_ID[level.id] ?? (4 + index) % PALETTES.length];

/** نفس منطق paletteFor لكن بالـ stage id مباشرة (لصفحة /stage/:stageId). */
export const paletteForId = (id: string, index: number): StagePalette =>
  PALETTES[PALETTE_BY_ID[id] ?? (4 + Math.max(0, index)) % PALETTES.length];
