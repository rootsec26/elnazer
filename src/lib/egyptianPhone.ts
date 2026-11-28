export type EgyptianPhoneValidation =
  | { ok: true; normalized: string }
  | { ok: false; error: "invalid" | "empty" };

const EGYPTIAN_MOBILE_NATIONAL = /^01[0-2,5][0-9]{8}$/;
const EGYPTIAN_MOBILE_INTERNATIONAL = /^20[0-9]{10}$/;
const EGYPTIAN_MOBILE_SIGNIFICANT = /^1[0-2,5][0-9]{8}$/;
const EGYPTIAN_MOBILE_FINAL = /^20(10|11|12|15)[0-9]{8}$/;

export function normalizeEgyptianPhone(input: string | null | undefined): string | null {
  if (!input) return null;
  let digits = input.replace(/\D/g, "");
  if (!digits) return null;

  if (digits.startsWith("00")) {
    digits = digits.slice(2);
  }

  if (EGYPTIAN_MOBILE_NATIONAL.test(digits)) {
    return `2${digits}`;
  }
  if (EGYPTIAN_MOBILE_INTERNATIONAL.test(digits)) {
    return digits;
  }
  if (EGYPTIAN_MOBILE_SIGNIFICANT.test(digits)) {
    return `20${digits}`;
  }
  return digits;
}

export function isValidEgyptianPhone(input: string | null | undefined): boolean {
  const normalized = normalizeEgyptianPhone(input);
  return !!normalized && EGYPTIAN_MOBILE_FINAL.test(normalized);
}

export function validateEgyptianPhone(input: string): EgyptianPhoneValidation {
  const trimmed = input.trim();
  if (!trimmed) return { ok: false, error: "empty" };
  const normalized = normalizeEgyptianPhone(trimmed);
  if (!normalized || !EGYPTIAN_MOBILE_FINAL.test(normalized)) {
    return { ok: false, error: "invalid" };
  }
  return { ok: true, normalized };
}

export function phonesAreDifferent(
  studentPhone: string,
  parentPhone: string
): boolean {
  const student = normalizeEgyptianPhone(studentPhone);
  const parent = normalizeEgyptianPhone(parentPhone);
  if (!student || !parent) return false;
  return student !== parent;
}

export function formatEgyptianPhoneForDisplay(input: string | null | undefined): string {
  const normalized = normalizeEgyptianPhone(input);
  if (!normalized || !EGYPTIAN_MOBILE_FINAL.test(normalized)) return input ?? "";
  const national = `0${normalized.slice(2)}`;
  return `${national.slice(0, 3)} ${national.slice(3, 7)} ${national.slice(7)}`;
}
