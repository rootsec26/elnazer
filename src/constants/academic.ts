export const ACADEMIC_LEVELS = [
    "1st Secondary",
    "2nd Secondary",
    "3rd Secondary",
] as const;

export type AcademicLevel = (typeof ACADEMIC_LEVELS)[number];

export const DEPARTMENTS = [
    "English Department",
] as const;

export type Department = (typeof DEPARTMENTS)[number];
