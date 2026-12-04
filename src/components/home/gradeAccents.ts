/**
 * باليت لونية لكل صف دراسي — نفس لغة "الدرجة الأولى" الغامقة بتاعة
 * كروت المراحل. كل صف ليه accent مختلف مع الحفاظ على الثيم الكحلي الغامق.
 */

export interface GradeAccent {
  /** لون التوهج/الرقم المائي */
  hex: string;
  /** خلفية الكارت: gradient endpoints (تُستخدم مع bg-gradient-to-br) */
  cardBg: string;
  /** شارة الـ metadata pill */
  chip: string;
  /** أيقونة الصف */
  iconChip: string;
  /** الشريط الرفيع العلوي */
  bar: string;
  /** زرار CTA: gradient + glow */
  btn: string;
  hoverBorder: string;
  hoverShadow: string;
}

export const GRADE_ACCENTS: GradeAccent[] = [
  {
    // 01 — Cyan / Blue
    hex: "#22D3EE",
    cardBg: "from-[#0A2532] via-[#0b101b] to-[#131c2e]",
    chip: "border-cyan-300/30 bg-cyan-400/10 text-cyan-200",
    iconChip: "border-cyan-300/30 bg-cyan-400/10 text-cyan-200",
    bar: "bg-gradient-to-r from-cyan-300/70 via-cyan-400/30 to-transparent",
    btn: "bg-gradient-to-r from-cyan-500 to-blue-600 shadow-[0_10px_28px_-8px_rgba(34,211,238,0.5)] transition-all duration-300 group-hover:from-cyan-400 group-hover:to-blue-500 group-hover:shadow-[0_14px_36px_-8px_rgba(34,211,238,0.7)]",
    hoverBorder: "hover:border-cyan-300/40",
    hoverShadow: "hover:shadow-[0_28px_64px_-20px_rgba(34,211,238,0.3)]",
  },
  {
    // 02 — Indigo / Violet
    hex: "#A78BFA",
    cardBg: "from-[#1E1440] via-[#0b101b] to-[#131c2e]",
    chip: "border-violet-300/30 bg-violet-400/10 text-violet-200",
    iconChip: "border-violet-300/30 bg-violet-400/10 text-violet-200",
    bar: "bg-gradient-to-r from-violet-300/70 via-violet-400/30 to-transparent",
    btn: "bg-gradient-to-r from-violet-500 to-indigo-600 shadow-[0_10px_28px_-8px_rgba(167,139,250,0.5)] transition-all duration-300 group-hover:from-violet-400 group-hover:to-indigo-500 group-hover:shadow-[0_14px_36px_-8px_rgba(167,139,250,0.7)]",
    hoverBorder: "hover:border-violet-300/40",
    hoverShadow: "hover:shadow-[0_28px_64px_-20px_rgba(167,139,250,0.3)]",
  },
  {
    // 03 — Emerald
    hex: "#34D399",
    cardBg: "from-[#0A2E24] via-[#0b101b] to-[#131c2e]",
    chip: "border-emerald-300/30 bg-emerald-400/10 text-emerald-200",
    iconChip: "border-emerald-300/30 bg-emerald-400/10 text-emerald-200",
    bar: "bg-gradient-to-r from-emerald-300/70 via-emerald-400/30 to-transparent",
    btn: "bg-gradient-to-r from-emerald-500 to-teal-600 shadow-[0_10px_28px_-8px_rgba(52,211,153,0.5)] transition-all duration-300 group-hover:from-emerald-400 group-hover:to-teal-500 group-hover:shadow-[0_14px_36px_-8px_rgba(52,211,153,0.7)]",
    hoverBorder: "hover:border-emerald-300/40",
    hoverShadow: "hover:shadow-[0_28px_64px_-20px_rgba(52,211,153,0.3)]",
  },
  {
    // fallback — Royal Blue (أنظمة بصف واحد زي البكالوريا)
    hex: "#60A5FA",
    cardBg: "from-[#0B1B3F] via-[#0b101b] to-[#131c2e]",
    chip: "border-blue-300/30 bg-blue-400/10 text-blue-200",
    iconChip: "border-blue-300/30 bg-blue-400/10 text-blue-200",
    bar: "bg-gradient-to-r from-blue-300/70 via-blue-400/30 to-transparent",
    btn: "bg-gradient-to-r from-blue-500 to-indigo-600 shadow-[0_10px_28px_-8px_rgba(96,165,250,0.5)] transition-all duration-300 group-hover:from-blue-400 group-hover:to-indigo-500 group-hover:shadow-[0_14px_36px_-8px_rgba(96,165,250,0.7)]",
    hoverBorder: "hover:border-blue-300/40",
    hoverShadow: "hover:shadow-[0_28px_64px_-20px_rgba(96,165,250,0.3)]",
  },
];

/**
 * صف واحد → Royal Blue. أنظمة متعددة الصفوف → دورة cyan/violet/emerald.
 */
export const gradeAccentFor = (index: number, total: number): GradeAccent =>
  total <= 1
    ? GRADE_ACCENTS[3]
    : GRADE_ACCENTS[index % GRADE_ACCENTS.length];
