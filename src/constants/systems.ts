export const ACADEMIC_SYSTEMS = [
  { id: "general",       grades: ["1", "2", "3"],  defaultGrade: "1" },
  { id: "azhari",        grades: ["1", "2", "3"],  defaultGrade: "1" },
  { id: "baccalaureate", grades: ["2"],            defaultGrade: "2" },
  { id: "preparatory",   grades: ["1", "2", "3"],  defaultGrade: "1" },
] as const;

export type SystemId = (typeof ACADEMIC_SYSTEMS)[number]["id"];
export type GradeId  = "1" | "2" | "3";

export const buildRouteId = (systemId: SystemId, gradeId: GradeId): string => `${systemId}-${gradeId}`;
export const parseRouteId = (raw: string): { systemId: SystemId; gradeId: GradeId } | null => {
  const parts = raw.split("-");
  if (parts.length !== 2) return null;
  const [systemId, gradeId] = parts;
  const system = ACADEMIC_SYSTEMS.find((s) => s.id === systemId);
  if (!system) return null;
  if (!system.grades.includes(gradeId)) return null;
  return { systemId: system.id as SystemId, gradeId: gradeId as GradeId };
};
export const isLegacyRouteId = (raw: string): boolean => /^(1|2|3)$/.test(raw);

export const getContentLevel = (systemId: SystemId, gradeId: GradeId): string => {
  switch (systemId) {
    case "general":
      return ["1st Secondary", "2nd Secondary", "3rd Secondary"][parseInt(gradeId) - 1];
    case "azhari":
      return ["Azhari 1st Secondary", "Azhari 2nd Secondary", "Azhari 3rd Secondary"][parseInt(gradeId) - 1];
    case "baccalaureate":
      return "Baccalaureate 2nd Secondary";
    case "preparatory":
      return ["1st Preparatory", "2nd Preparatory", "3rd Preparatory"][parseInt(gradeId) - 1];
  }
};

export const getSystemLabels = (systemId: SystemId, lang: "en" | "ar"): { title: string; description: string; badge: string } => {
  const labels: Record<SystemId, { en: { title: string; description: string; badge: string }; ar: { title: string; description: string; badge: string } }> = {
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
  const sys = labels[systemId];
  return lang === "ar" ? sys.ar : sys.en;
};

/**
 * Normalize a stored `units.secondary_level` (or `grades.name`) value back to
 * its canonical `{ systemId, gradeId }` pair.
 *
 * Units created by older versions of the admin forms may store localized
 * labels (e.g. "أولى ثانوي - أزهر"), English grade labels, or the canonical
 * content level (e.g. "Azhari 1st Secondary"). This helper accepts all of
 * them so filtering never silently drops valid rows.
 */
export const resolveContentLevel = (
  raw: string | null | undefined
): { systemId: SystemId; gradeId: GradeId } | null => {
  if (!raw) return null;
  const normalize = (value: string) => value.trim().toLowerCase().replace(/\s+/g, " ");
  const target = normalize(raw);

  for (const system of ACADEMIC_SYSTEMS) {
    const systemId = system.id as SystemId;
    for (const grade of system.grades) {
      const gradeId = grade as GradeId;
      const candidates = [
        getContentLevel(systemId, gradeId),
        getGradeLabels(gradeId, systemId, "en").title,
        getGradeLabels(gradeId, systemId, "ar").title,
      ];
      if (candidates.some((candidate) => candidate && normalize(candidate) === target)) {
        return { systemId, gradeId };
      }
    }
  }

  return null;
};

export const getGradeLabels = (gradeId: GradeId, systemId: SystemId, lang: "en" | "ar"): { title: string; description: string } => {
  const labels: Record<SystemId, Record<GradeId, { en: { title: string; description: string }; ar: { title: string; description: string } }>> = {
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
  const sys = labels[systemId];
  if (!sys || !sys[gradeId]) return { title: "", description: "" };
  return lang === "ar" ? sys[gradeId].ar : sys[gradeId].en;
};