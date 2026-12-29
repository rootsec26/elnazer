import { supabase } from "./supabase";
import { SUPPORT_CONTACT_LIST } from "../config/supportContacts";

export type AccountStatus = "pending" | "active" | "rejected" | "suspended";
export type ActivationTab = "all" | AccountStatus;

export interface MyActivationStatus {
  account_status: AccountStatus | "unknown";
  student_phone: string | null;
  parent_phone: string | null;
  verification_code: string | null;
  student_phone_verified: boolean;
  parent_phone_verified: boolean;
  admin_notes: string | null;
  activated_at: string | null;
  has_activation_row: boolean;
  needs_setup: boolean;
  is_admin: boolean;
}

const PUBLIC_EXACT_PATHS = new Set([
  "/",
  "/home",
  "/news",
  "/courses",
  "/subjects",
  "/teacher",
  "/booking",
  "/biology",
  "/arabic",
  "/login",
  "/signup",
  "/reset-password",
  "/verify-account",
  "/banned",
  "/privacy",
  "/privacy/details",
  "/no-internet",
  "/security-warning",
  "/download",
]);

const PUBLIC_PREFIX_PATHS = ["/auth/", "/parent-report/"];

export function isPublicActivationPath(pathname: string): boolean {
  if (PUBLIC_EXACT_PATHS.has(pathname)) return true;
  return PUBLIC_PREFIX_PATHS.some((prefix) => pathname.startsWith(prefix));
}

// Paths an unverified (gated) student may still visit. Everything else —
// including the public marketing/content pages — redirects to
// /verify-account until the account is activated.
const GATE_ALLOWED_EXACT_PATHS = new Set([
  "/verify-account",
  "/banned",
  "/no-internet",
  "/security-warning",
  "/login",
  "/signup",
  "/reset-password",
]);

const GATE_ALLOWED_PREFIX_PATHS = ["/auth/", "/parent-report/", "/download"];

export function isVerificationGateAllowedPath(pathname: string): boolean {
  if (GATE_ALLOWED_EXACT_PATHS.has(pathname)) return true;
  return GATE_ALLOWED_PREFIX_PATHS.some((prefix) => pathname.startsWith(prefix));
}

// A student must complete WhatsApp verification before using the platform.
// The DB now reports non-staff accounts WITHOUT an activation row as
// 'pending' (no more legacy 'active' fallback), and an 'active' row with a
// missing student_phone/parent_phone still counts as unverified — the
// global phone gate forces those students to /verify-account until both
// numbers are saved and the account is re-activated.
export function requiresVerification(status: MyActivationStatus | null): boolean {
  if (!status || status.is_admin) return false;
  if (
    status.account_status === "pending" ||
    status.account_status === "rejected" ||
    status.account_status === "suspended"
  ) {
    return true;
  }
  if (status.account_status !== "active") return false;
  if (!status.has_activation_row) return true;
  return !status.student_phone?.trim() || !status.parent_phone?.trim();
}

export function getActivationRedirect(
  status: MyActivationStatus | null,
  pathname: string
): string | null {
  if (!requiresVerification(status)) return null;
  if (isVerificationGateAllowedPath(pathname)) return null;
  return "/verify-account";
}

export function isAccountBlocked(status: MyActivationStatus | null): boolean {
  if (!status || status.is_admin) return false;
  return status.account_status === "pending" || status.account_status === "rejected" || status.account_status === "suspended";
}

export async function fetchMyActivationStatus(): Promise<MyActivationStatus> {
  const { data, error } = await supabase.rpc("get_my_activation_status");
  if (error) throw error;
  return (data ?? {
    account_status: "unknown",
    student_phone: null,
    parent_phone: null,
    verification_code: null,
    student_phone_verified: false,
    parent_phone_verified: false,
    admin_notes: null,
    activated_at: null,
    has_activation_row: false,
    needs_setup: false,
    is_admin: false,
  }) as MyActivationStatus;
}

export async function ensureMyActivationProfile(): Promise<MyActivationStatus> {
  const { data, error } = await supabase.rpc("ensure_my_activation_profile");
  if (error) throw error;
  return (data ?? (await fetchMyActivationStatus())) as MyActivationStatus;
}

export async function submitStudentVerification(
  studentPhone: string,
  parentPhone: string
): Promise<MyActivationStatus> {
  const { data, error } = await supabase.rpc("submit_student_verification", {
    p_student_phone: studentPhone,
    p_parent_phone: parentPhone,
  });
  if (error) throw error;
  return data as MyActivationStatus;
}

export function buildWhatsAppUrl(phoneNumber: string, message: string): string {
  const normalized = phoneNumber.replace(/\D/g, "");
  const withCountry = normalized.startsWith("20") ? normalized : `20${normalized.replace(/^0+/, "")}`;
  return `https://wa.me/${withCountry}?text=${encodeURIComponent(message)}`;
}

// Message the STUDENT sends to support from their own phone — confirms the
// student number only. Never mention the parent flow here.
export function verificationWhatsAppMessage(
  code: string,
  studentName?: string | null,
  studentPhone?: string | null
): string {
  const lines = [
    "السلام عليكم، أرجو تأكيد رقم الطالب الخاص بحسابي في منصة الناظر.",
  ];
  if (studentName) lines.push(`الاسم: ${studentName}`);
  if (studentPhone) lines.push(`رقم الطالب: ${studentPhone}`);
  lines.push(`كود التفعيل: ${code}`);
  return lines.join("\n");
}

// Message the student COPIES and forwards to their parent — the parent then
// sends it (or just the code) to support from the parent's own number.
export function parentWhatsAppMessage(
  code: string,
  verificationUrl: string,
  studentName?: string | null,
  studentPhone?: string | null,
  parentPhone?: string | null
): string {
  const lines = [
    "السلام عليكم، هذه رسالة تأكيد من ابني/ابنتي الطالب في منصة الناظر.",
    "الرجاء إرسال كود التفعيل التالي إلى أحد أرقام الدعم من رقمك (رقم ولي الأمر):",
  ];
  lines.push(`كود التفعيل: ${code}`);
  if (studentName) lines.push(`اسم الطالب: ${studentName}`);
  if (studentPhone) lines.push(`رقم الطالب: ${studentPhone}`);
  if (parentPhone) lines.push(`رقم ولي الأمر: ${parentPhone}`);
  lines.push(
    "أرقام الدعم على واتساب:",
    ...SUPPORT_CONTACT_LIST.map((c) => `- ${c.nameAr}: ${c.phone}`),
    `لينك صفحة التحقق: ${verificationUrl}`
  );
  return lines.join("\n");
}
