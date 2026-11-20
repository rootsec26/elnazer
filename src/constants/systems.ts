import { ACADEMIC_LEVELS } from "./academic";

export const ACADEMIC_SYSTEMS = [
  { id: "general",       grades: ["1", "2", "3"],  defaultGrade: "1" },
  { id: "azhari",        grades: ["1", "2", "3"],  defaultGrade: "1" },
  { id: "baccalaureate", grades: ["2"],            defaultGrade: "2" },
  { id: "preparatory",   grades: ["1", "2", "3"],  defaultGrade: "1" },
] as const;

/**
 * SystemId used to be a union of the 4 core systems. It is now any string:
 * the 4 core ids PLUS any dynamic stage slug created from the admin
 * "إدارة المراحل الدراسية" page (stored in `stage_cards.id`).
 */
export type SystemId = string;
export type GradeId  = string;

// ─────────────────────────────────────────────────────────────
// Dynamic stage registry
//
// Rows of `stage_cards` whose id is NOT one of the 4 core systems are
// treated as extra academic systems with a single implicit grade ("1").
// The registry is hydrated at runtime from the database (see
// src/lib/stageSystems.ts + src/hooks/useStageCards.ts) — the slug (`id`)
// is the stable link key and never changes when the stage is renamed.
// ─────────────────────────────────────────────────────────────

export interface DynamicStageDef {
  id: string;
  nameAr: string;
  nameEn: string;
  descriptionAr: string;
  descriptionEn: string;
  badgeAr: string;
  badgeEn: string;
  isActive: boolean;
}

/** Minimal row shape needed to build a DynamicStageDef (matches StageCardRow). */
export interface StageCardLike {
  id: string;
  name_ar?: string | null;
  name_en?: string | null;
  description_ar?: string | null;
  description_en?: string | null;
  badge_text_ar?: string | null;
  badge_text_en?: string | null;
  is_active?: boolean | null;
}

export function stageRowsToDynamicDefs(rows: StageCardLike[] | null | undefined): DynamicStageDef[] {
  if (!rows) return [];
  return rows
    .filter((row) => row?.id && !CORE_SYSTEM_ID_SET.has(row.id))
    .map((row) => ({
      id: row.id,
      nameAr: row.name_ar ?? "",
      nameEn: row.name_en ?? "",
      descriptionAr: row.description_ar ?? "",
      descriptionEn: row.description_en ?? "",
      badgeAr: row.badge_text_ar ?? "",
      badgeEn: row.badge_text_en ?? "",
      isActive: row.is_active !== false,
    }));
}

const CORE_SYSTEM_ID_SET = new Set<string>(ACADEMIC_SYSTEMS.map((s) => s.id));

let dynamicStages: DynamicStageDef[] = [];
const dynamicListeners = new Set<() => void>();

export function setDynamicSystems(list: DynamicStageDef[]): void {
  dynamicStages = list ?? [];
  dynamicListeners.forEach((listener) => listener());
}

export function subscribeDynamicSystems(listener: () => void): () => void {
  dynamicListeners.add(listener);
  return () => {
    dynamicListeners.delete(listener);
  };
}

/** Stable reference — only changes when setDynamicSystems runs. */
export function getDynamicSystems(): DynamicStageDef[] {
  return dynamicStages;
}

export function getDynamicStage(id: string): DynamicStageDef | undefined {
  return dynamicStages.find((stage) => stage.id === id);
}

export function isDynamicSystemId(id: string | null | undefined): boolean {
  return !!id && dynamicStages.some((stage) => stage.id === id);
}

export interface SystemDef {
  id: string;
  grades: readonly string[];
  defaultGrade: string;
  isDynamic: boolean;
  isActive: boolean;
}

/** All academic systems: the 4 core ones + every dynamic stage (active or not). */
export function getAllSystems(): SystemDef[] {
  const core: SystemDef[] = ACADEMIC_SYSTEMS.map((s) => ({
    id: s.id,
    grades: s.grades,
    defaultGrade: s.defaultGrade,
    isDynamic: false,
    isActive: true,
  }));
  const dynamic: SystemDef[] = dynamicStages.map((stage) => ({
    id: stage.id,
    grades: ["1"],
    defaultGrade: "1",
    isDynamic: true,
    isActive: stage.isActive,
  }));
  return [...core, ...dynamic];
}

export function getSystemDef(id: string): SystemDef | undefined {
  return getAllSystems().find((s) => s.id === id);
}

export const buildRouteId = (systemId: SystemId, gradeId: GradeId): string => `${systemId}-${gradeId}`;

/**
 * Parses a level route id.
 * - "general-1", "azhari-3", ... → { systemId, gradeId }
 * - A dynamic stage slug ("final-review") → { systemId: slug, gradeId: "1" }
 * - "{slug}-{grade}" also works for dynamic stages.
 * - Legacy ids ("1", "2", "3") and unknown values → null.
 * Dynamic slugs may contain dashes, so systems are matched longest-id-first.
 */
export const parseRouteId = (raw: string): { systemId: SystemId; gradeId: GradeId } | null => {
  if (!raw || isLegacyRouteId(raw)) return null;
  const systems = [...getAllSystems()].sort((a, b) => b.id.length - a.id.length);
  for (const system of systems) {
    if (raw === system.id) {
      return { systemId: system.id, gradeId: system.defaultGrade };
    }
    const prefix = `${system.id}-`;
    if (raw.startsWith(prefix)) {
      const gradeId = raw.slice(prefix.length);
      if (system.grades.includes(gradeId)) {
        return { systemId: system.id, gradeId };
      }
    }
  }
  return null;
};
export const isLegacyRouteId = (raw: string): boolean => /^(1|2|3)$/.test(raw);

export const getContentLevel = (systemId: SystemId, gradeId: GradeId): string => {
  switch (systemId) {
    case "general":
      return ["1st Secondary", "2nd Secondary", "3rd Secondary"][parseInt(gradeId) - 1] ?? "";
    case "azhari":
      return ["Azhari 1st Secondary", "Azhari 2nd Secondary", "Azhari 3rd Secondary"][parseInt(gradeId) - 1] ?? "";
    case "baccalaureate":
      return "Baccalaureate 2nd Secondary";
    case "preparatory":
      return ["1st Preparatory", "2nd Preparatory", "3rd Preparatory"][parseInt(gradeId) - 1] ?? "";
    default:
      // Dynamic stage: the slug itself is the stable content-level key.
      // It never changes when the stage is renamed, so units/quizzes/summaries
      // keep matching forever.
      return isDynamicSystemId(systemId) ? systemId : "";
  }
};

const CORE_SYSTEM_LABELS: Record<string, { en: { title: string; description: string; badge: string }; ar: { title: string; description: string; badge: string } }> = {
  general: {
    en: {
      title: "General Secondary",
      description: "Secondary education for students aged 15-18",
      badge: "1st/2nd/3rd Secondary",
    },
    ar: {
      title: "الثانوية العامة",
      description: "ثانوية عامة للطلاب من 15-18 عاماً",
      badge: "أولى / ثانية / ثالثة ثانوي",
    },
  },
  azhari: {
    en: {
      title: "Azhari Secondary",
      description: "Secondary education under Al-Azhar",
      badge: "Azhari 1st/2nd/3rd Secondary",
    },
    ar: {
      title: "الثانوية الأزهرية",
      description: "ثانوية أزهرية",
      badge: "أولى أزهر / ثانية أزهر / ثالثة أزهر",
    },
  },
  baccalaureate: {
    en: {
      title: "Baccalaureate",
      description: "2nd Secondary only (Baccalaureate track)",
      badge: "Baccalaureate 2nd Secondary",
    },
    ar: {
      title: "البكالوريا - 2 ثانوي",
      description: "البكالوريا - الصف الثاني ثانوي",
      badge: "بكالوريا - ثانوي ثاني",
    },
  },
  preparatory: {
    en: {
      title: "Preparatory School",
      description: "Preparatory education for intermediate stage",
      badge: "1st/2nd/3rd Preparatory",
    },
    ar: {
      title: " المرحلة الإعدادية",
      description: "المرحلة الإعدادية",
      badge: "أولى / ثانية / ثلاثية إعدادي",
    },
  },
};

export const getSystemLabels = (systemId: SystemId, lang: "en" | "ar"): { title: string; description: string; badge: string } => {
  const dynamic = getDynamicStage(systemId);
  if (dynamic) {
    const pick = (ar: string, en: string) => (lang === "ar" ? (ar || en) : (en || ar));
    return {
      title: pick(dynamic.nameAr, dynamic.nameEn) || dynamic.id,
      description: pick(dynamic.descriptionAr, dynamic.descriptionEn),
      badge: pick(dynamic.badgeAr, dynamic.badgeEn),
    };
  }
  const sys = CORE_SYSTEM_LABELS[systemId];
  if (sys) return lang === "ar" ? sys.ar : sys.en;
  return { title: systemId, description: "", badge: "" };
};

const normalizeLevel = (value: string) => value.trim().toLowerCase().replace(/\s+/g, " ");

/**
 * Normalize a stored `units.secondary_level` (or `grades.name`) value back to
 * its canonical `{ systemId, gradeId }` pair.
 *
 * Units created by older versions of the admin forms may store localized
 * labels (e.g. "أولى ثانوي - أزهر"), English grade labels, or the canonical
 * content level (e.g. "Azhari 1st Secondary"). Dynamic stages store their
 * slug as the content level, so the slug / stage names are also accepted.
 * This helper accepts all of them so filtering never silently drops valid rows.
 */
export const resolveContentLevel = (
  raw: string | null | undefined
): { systemId: SystemId; gradeId: GradeId } | null => {
  if (!raw) return null;
  const target = normalizeLevel(raw);

  // Dynamic stages: secondary_level stores the slug; also accept the
  // stage names so hand-entered/legacy values still resolve.
  for (const stage of dynamicStages) {
    if (
      normalizeLevel(stage.id) === target ||
      (stage.nameEn && normalizeLevel(stage.nameEn) === target) ||
      (stage.nameAr && normalizeLevel(stage.nameAr) === target)
    ) {
      return { systemId: stage.id, gradeId: "1" };
    }
  }

  for (const system of ACADEMIC_SYSTEMS) {
    const systemId = system.id as SystemId;
    for (const grade of system.grades) {
      const gradeId = grade as GradeId;
      const candidates = [
        getContentLevel(systemId, gradeId),
        getGradeLabels(gradeId, systemId, "en").title,
        getGradeLabels(gradeId, systemId, "ar").title,
      ];
      if (candidates.some((candidate) => candidate && normalizeLevel(candidate) === target)) {
        return { systemId, gradeId };
      }
    }
  }

  return null;
};

const CORE_GRADE_LABELS: Record<string, Record<string, { en: { title: string; description: string }; ar: { title: string; description: string } }>> = {
  general: {
    "1": { en: { title: "1st Secondary", description: "First Year of Secondary School" }, ar: { title: "أولى ثانوي", description: "السنة الأولى من المرحلة الثانوية" } },
    "2": { en: { title: "2nd Secondary", description: "Second Year of Secondary School" }, ar: { title: "ثانية ثانوي", description: "السنة الثانية من المرحلة الثانوية" } },
    "3": { en: { title: "3rd Secondary", description: "Third Year of Secondary School" }, ar: { title: "ثالثة ثانوي", description: "السنة الثالثة من المرحلة الثانوية (Thanawya)" } },
  },
  azhari: {
    "1": { en: { title: "Azhari 1st Secondary", description: "First Year of Azhari Secondary" }, ar: { title: "أولى ثانوي - أزهر", description: "السنة الأولى ثانوي أزهر" } },
    "2": { en: { title: "Azhari 2nd Secondary", description: "Second Year of Azhari Secondary" }, ar: { title: "ثانية ثانوي - أزهر", description: "السنة الثانية ثانوي أزهر" } },
    "3": { en: { title: "Azhari 3rd Secondary", description: "Third Year of Azhari Secondary" }, ar: { title: "ثالثة ثانوي - أزهر", description: "السنة الثالثة ثانوي أزهر" } },
  },
  baccalaureate: {
    "2": { en: { title: "Baccalaureate 2nd Secondary", description: "Baccalaureate track" }, ar: { title: "بكالوريا - 2 ثانوي", description: "البكالوريا - 2 ثانوي" } },
  },
  preparatory: {
    "1": { en: { title: "1st Preparatory", description: "First Year of Preparatory" }, ar: { title: "أولى إعدادي", description: "السنة الأولى إعدادي" } },
    "2": { en: { title: "2nd Preparatory", description: "Second Year of Preparatory" }, ar: { title: "ثانية إعدادي", description: "السنة الثانية إعدادي" } },
    "3": { en: { title: "3rd Preparatory", description: "Third Year of Preparatory" }, ar: { title: "ثالثة إعدادي", description: "السنة الثالثة إعدادي" } },
  },
};

export const getGradeLabels = (gradeId: GradeId, systemId: SystemId, lang: "en" | "ar"): { title: string; description: string } => {
  const dynamic = getDynamicStage(systemId);
  if (dynamic) {
    const pick = (ar: string, en: string) => (lang === "ar" ? (ar || en) : (en || ar));
    return {
      title: pick(dynamic.nameAr, dynamic.nameEn) || dynamic.id,
      description: pick(dynamic.descriptionAr, dynamic.descriptionEn),
    };
  }
  const sys = CORE_GRADE_LABELS[systemId];
  const entry = sys?.[gradeId];
  if (!entry) return { title: "", description: "" };
  return lang === "ar" ? entry.ar : entry.en;
};

/**
 * Human-friendly label for a stored content-level value
 * (units.secondary_level / summaries.year / grades.name / ...).
 * Dynamic stages show the stage name instead of the raw slug;
 * everything else is returned unchanged (it already is the label).
 */
export const getContentLevelDisplay = (
  raw: string | null | undefined,
  lang: "en" | "ar" = "en"
): string => {
  if (!raw) return "";
  const resolved = resolveContentLevel(raw);
  if (resolved && isDynamicSystemId(resolved.systemId)) {
    const labels = getSystemLabels(resolved.systemId, lang);
    return labels.title || raw;
  }
  return raw;
};

export interface AcademicLevelOption {
  /** Value stored in DB columns (secondary_level / year / academic_level). */
  value: string;
  en: string;
  ar: string;
}

/**
 * All selectable academic-level values: the 10 canonical content levels
 * plus one entry per dynamic stage (value = slug, label = stage name).
 * Use this anywhere a dropdown/filter lists "academic levels" so newly
 * created stages appear automatically.
 */
export function getAcademicLevelOptions(): AcademicLevelOption[] {
  const core: AcademicLevelOption[] = ACADEMIC_LEVELS.map((level) => ({
    value: level,
    en: level,
    ar: level,
  }));
  const dynamic: AcademicLevelOption[] = dynamicStages.map((stage) => ({
    value: stage.id,
    en: stage.nameEn || stage.id,
    ar: stage.nameAr || stage.nameEn || stage.id,
  }));
  return [...core, ...dynamic];
}
