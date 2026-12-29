import { supabase } from "./supabase";

export type SupportTicketCategory = "payment" | "course" | "technical" | "account" | "other";
export type SupportTicketStatus = "open" | "in_progress" | "resolved" | "closed";
export type SupportTicketPriority = "low" | "normal" | "high";

export const SUPPORT_TICKET_BUCKET = "support-attachments";
export const SUPPORT_ATTACHMENT_MAX_BYTES = 5 * 1024 * 1024;
export const SUPPORT_ATTACHMENT_TYPES = ["image/png", "image/jpeg", "image/webp", "image/gif", "application/pdf"];

export interface SupportTicket {
  id: string;
  ticket_number: string;
  user_id: string;
  category: SupportTicketCategory;
  priority: SupportTicketPriority;
  subject: string;
  description: string;
  attachment_url: string | null;
  page_url: string | null;
  status: SupportTicketStatus;
  admin_reply: string | null;
  created_at: string;
  updated_at: string;
  resolved_at: string | null;
}

export interface AdminSupportTicket extends SupportTicket {
  student_name: string | null;
  student_email: string | null;
  student_phone: string | null;
  academic_level: string | null;
}

export const SUPPORT_CATEGORIES: {
  value: SupportTicketCategory;
  ar: string;
  en: string;
  icon: "payment" | "course" | "technical" | "account" | "other";
}[] = [
  { value: "payment", ar: "مشكلة دفع", en: "Payment issue", icon: "payment" },
  { value: "course", ar: "مشكلة في الكورس", en: "Course issue", icon: "course" },
  { value: "technical", ar: "مشكلة تقنية", en: "Technical issue", icon: "technical" },
  { value: "account", ar: "مشكلة في الحساب", en: "Account issue", icon: "account" },
  { value: "other", ar: "أخرى", en: "Other", icon: "other" },
];

export function categoryLabel(category: string, ar: boolean): string {
  return SUPPORT_CATEGORIES.find((c) => c.value === category)?.[ar ? "ar" : "en"] ?? category;
}

export function statusLabel(status: string, ar: boolean): string {
  const map: Record<string, { ar: string; en: string }> = {
    open: { ar: "مفتوحة", en: "Open" },
    in_progress: { ar: "قيد المراجعة", en: "In progress" },
    resolved: { ar: "تم الحل", en: "Resolved" },
    closed: { ar: "مغلقة", en: "Closed" },
  };
  return map[status]?.[ar ? "ar" : "en"] ?? status;
}

/** Upload an optional attachment into the student's own folder. Returns the storage path or null. */
export async function uploadSupportAttachment(userId: string, file: File): Promise<string> {
  const safeName = file.name.replace(/[^a-zA-Z0-9._-]/g, "_").slice(-60);
  const path = `${userId}/${Date.now()}-${safeName}`;
  const { error } = await supabase.storage.from(SUPPORT_TICKET_BUCKET).upload(path, file, {
    cacheControl: "3600",
    upsert: false,
  });
  if (error) throw error;
  return path;
}

export async function createSupportTicket(input: {
  userId: string;
  category: SupportTicketCategory;
  subject: string;
  description: string;
  attachmentPath?: string | null;
  pageUrl?: string | null;
}): Promise<SupportTicket> {
  const { data, error } = await supabase
    .from("support_tickets")
    .insert({
      user_id: input.userId,
      category: input.category,
      subject: input.subject.trim(),
      description: input.description.trim(),
      attachment_url: input.attachmentPath ?? null,
      page_url: input.pageUrl ?? (typeof window !== "undefined" ? window.location.href : null),
    })
    .select("*")
    .single();
  if (error) throw error;
  return data as SupportTicket;
}

export async function fetchMySupportTickets(userId: string): Promise<SupportTicket[]> {
  const { data, error } = await supabase
    .from("support_tickets")
    .select("*")
    .eq("user_id", userId)
    .order("created_at", { ascending: false })
    .limit(100);
  if (error) throw error;
  return (data ?? []) as SupportTicket[];
}

/** Signed URL for viewing an attachment (works for owner + admins). */
export async function getSupportAttachmentUrl(path: string): Promise<string | null> {
  const { data, error } = await supabase.storage
    .from(SUPPORT_TICKET_BUCKET)
    .createSignedUrl(path, 3600);
  if (error) return null;
  return data.signedUrl;
}

/** Admin: full ticket list with student info (RPC, admin-only). */
export async function fetchAdminSupportTickets(): Promise<AdminSupportTicket[]> {
  const { data, error } = await supabase.rpc("admin_support_tickets_list");
  if (error) throw error;
  return (data ?? []) as AdminSupportTicket[];
}

/** Admin: update status and/or reply. */
export async function adminUpdateSupportTicket(
  ticketId: string,
  status: SupportTicketStatus | null,
  adminReply: string | null
): Promise<void> {
  const { error } = await supabase.rpc("admin_support_ticket_update", {
    p_ticket_id: ticketId,
    p_status: status,
    p_admin_reply: adminReply,
  });
  if (error) throw error;
}
