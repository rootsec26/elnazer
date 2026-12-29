// Client-side mirror of the server pricing rules in
// supabase/migrations/20261229120000_course_discounts.sql.
// The payment trigger recomputes everything server-side; these helpers
// are only for display/preview.

export interface DiscountableCourse {
  price?: number | string | null;
  discount_price?: number | string | null;
  discount_label?: string | null;
  discount_ends_at?: string | null;
}

export function coursePriceNumber(course: DiscountableCourse): number {
  const p = Number(course.price);
  return Number.isFinite(p) ? p : 0;
}

export function isCourseDiscountActive(
  course: DiscountableCourse,
  now: Date = new Date()
): boolean {
  const price = coursePriceNumber(course);
  const dp = course.discount_price == null ? NaN : Number(course.discount_price);
  if (!Number.isFinite(dp) || dp >= price || price <= 0) return false;
  if (course.discount_ends_at) {
    const end = new Date(course.discount_ends_at).getTime();
    if (!Number.isFinite(end) || end <= now.getTime()) return false;
  }
  return true;
}

export function effectiveCoursePrice(course: DiscountableCourse): number {
  if (isCourseDiscountActive(course)) {
    return Number(course.discount_price);
  }
  return coursePriceNumber(course);
}

export function courseDiscountPercent(course: DiscountableCourse): number | null {
  if (!isCourseDiscountActive(course)) return null;
  const price = coursePriceNumber(course);
  if (price <= 0) return null;
  return Math.round((1 - Number(course.discount_price) / price) * 100);
}

export function formatPrice(value: number): string {
  const n = Number(value);
  if (!Number.isFinite(n)) return "0";
  return Number.isInteger(n) ? String(n) : n.toFixed(2);
}
