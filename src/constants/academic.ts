import { isDynamicSystemId } from "./systems";

export const ACADEMIC_LEVELS = [
    "1st Secondary",
    "2nd Secondary",
    "3rd Secondary",
    "Azhari 1st Secondary",
    "Azhari 2nd Secondary",
    "Azhari 3rd Secondary",
    "Baccalaureate 2nd Secondary",
    "1st Preparatory",
    "2nd Preparatory",
    "3rd Preparatory",
] as const;

export type AcademicLevel = (typeof ACADEMIC_LEVELS)[number];

export const DEPARTMENTS = [
    "English Department",
] as const;

export type Department = (typeof DEPARTMENTS)[number];

const LEVEL_MAP: Record<string, string> = {
    "1": "1st Secondary",
    "1st": "1st Secondary",
    "first": "1st Secondary",
    "1st secondary": "1st Secondary",
    "2": "2nd Secondary",
    "2nd": "2nd Secondary",
    "second": "2nd Secondary",
    "2nd secondary": "2nd Secondary",
    "3": "3rd Secondary",
    "3rd": "3rd Secondary",
    "third": "3rd Secondary",
    "3rd secondary": "3rd Secondary",
};

export function normalizeAcademicLevel(raw: unknown): string | null {
    if (!raw) return null;
    const str = String(raw).trim();
    const lower = str.toLowerCase();
    if (LEVEL_MAP[lower]) return LEVEL_MAP[lower];
    if (ACADEMIC_LEVELS.includes(str as AcademicLevel)) return str;
    for (const level of ACADEMIC_LEVELS) {
        if (level.toLowerCase() === lower) return level;
    }
    // Dynamic stage slugs are stored verbatim as academic_level / year /
    // secondary_level — accept them unchanged so student filters keep working.
    if (isDynamicSystemId(str)) return str;
    return null;
}
