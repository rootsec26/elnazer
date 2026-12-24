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

export function getActivationRedirect(
  status: MyActivationStatus | null,
  pathname: string
): string | null {
  if (!status) return null;
  if (status.is_admin) return null;
  if (status.account_status === "active" || status.account_status === "unknown") return null;
  if (isPublicActivationPath(pathname)) return null;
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

export function verificationWhatsAppMessage(
  code: string,
  studentName?: string | null,
  parentPhone?: string | null
): string {
  const lines = [`كود التفعيل: ${code}`];
  if (studentName) lines.push(`الاسم: ${studentName}`);
  if (parentPhone) lines.push(`رقم ولي الأمر: ${parentPhone}`);
  return lines.join("\n");
}

export function parentWhatsAppMessage(
  code: string,
  verificationUrl: string,
  studentName?: string | null,
  parentPhone?: string | null
): string {
  const lines = [`كود التفعيل: ${code}`];
  if (studentName) lines.push(`الاسم: ${studentName}`);
  if (parentPhone) lines.push(`رقم ولي الأمر: ${parentPhone}`);
  lines.push(
    "ابعت الكود ده على واتساب من رقمك لأي رقم من الأرقام دي:",
    ...SUPPORT_CONTACT_LIST.map((c) => `- ${c.nameAr}: ${c.phone}`),
    `لينك صفحة التحقق: ${verificationUrl}`
  );
  return lines.join("\n");
}
