import type { Language } from "../contexts/LanguageContext";

/** Returns the appropriate Intl locale for the active platform language. */
export function getDateLocale(language: Language): string {
  return language === "ar" ? "ar-EG" : "en-US";
}

/** Formats a date (Date | ISO string | epoch ms) using the active platform language. */
export function formatDate(
  date: Date | string | number,
  language: Language
): string {
  const d = date instanceof Date ? date : new Date(date);
  if (Number.isNaN(d.getTime())) return "";
  return d.toLocaleDateString(getDateLocale(language));
}

/** Formats a date + time using the active platform language. */
export function formatDateTime(
  date: Date | string | number,
  language: Language
): string {
  const d = date instanceof Date ? date : new Date(date);
  if (Number.isNaN(d.getTime())) return "";
  return d.toLocaleString(getDateLocale(language));
}
