import { supabase } from "./supabase";
import {
  COMMUNITY_FILES_BUCKET,
  COMMUNITY_PAGE_SIZE,
  type CommunityGroupEntry,
  type CommunityGroupInfo,
  type CommunityGroupState,
  type CommunityMemberRow,
  type CommunityMembership,
  type CommunityMessage,
  type CommunityPinnedMessage,
  type CommunityRole,
} from "./community";
// Single source of truth shared with the community-messages gateway: the
// same rules run in the browser (instant feedback) and on the server
// (authoritative check before anything is stored).
import { validateCommunityMessageText } from "../../supabase/functions/_shared/communityMessageValidation";
import { logSecurityEvent } from "./errorTelemetry";

export type CommunityErrorCode =
  | "unauthorized"
  | "not_member"
  | "join_required"
  | "banned"
  | "muted"
  | "announcement_mode"
  | "invalid_message"
  | "reply_not_found"
  | "forbidden"
  | "not_found"
  | "already_reviewed"
  | "already_reported"
  | "invalid_reaction"
  | "unknown";

export class CommunityApiError extends Error {
  code: CommunityErrorCode;

  constructor(code: CommunityErrorCode, message?: string) {
    super(message || code);
    this.name = "CommunityApiError";
    this.code = code;
  }
}

function toCommunityErrorCode(value: unknown): CommunityErrorCode {
  return value === "unauthorized" ||
    value === "not_member" ||
    value === "join_required" ||
    value === "banned" ||
    value === "muted" ||
    value === "announcement_mode" ||
    value === "invalid_message" ||
    value === "reply_not_found" ||
    value === "forbidden" ||
    value === "not_found" ||
    value === "already_reviewed" ||
    value === "already_reported" ||
    value === "invalid_reaction"
    ? value
    : "unknown";
}

function unwrapRpcError(error: { message?: string } | null): never {
  throw new CommunityApiError("unknown", error?.message);
}

function assertRpcSuccess(data: unknown): asserts data is Record<string, unknown> {
  if (data && typeof data === "object" && (data as { success?: boolean }).success === false) {
    throw new CommunityApiError(toCommunityErrorCode((data as { error?: unknown }).error));
  }
}

// ------------------------------------------------------------
// community-messages gateway (Edge Function)
//
// The single path for message content: the server encrypts before it is
// stored (AES-256-GCM, migration 126) and decrypts before it is returned.
// The function runs every RPC with the caller's own JWT, so all SQL-side
// membership / moderation checks keep applying.
// ------------------------------------------------------------
const COMMUNITY_GATEWAY_FUNCTION = "community-messages";
// Must stay in sync with the gateway's per-request cap.
const COMMUNITY_GATEWAY_MAX_GET_IDS = 60;

async function gatewayErrorBody(error: unknown): Promise<Record<string, unknown> | null> {
  // supabase-js 2.110: FunctionsHttpError.context is the raw Response;
  // earlier versions exposed the parsed body directly.
  const context = (error as { context?: unknown } | null)?.context;
  try {
    if (context instanceof Response) return (await context.clone().json()) as Record<string, unknown>;
    if (context && typeof context === "object") return context as Record<string, unknown>;
    if (typeof context === "string") return JSON.parse(context) as Record<string, unknown>;
  } catch {
    // No parseable body (network failure, HTML error page, ...)
  }
  return null;
}

async function invokeCommunityGateway<T>(body: Record<string, unknown>): Promise<T> {
  const { data, error } = await supabase.functions.invoke(COMMUNITY_GATEWAY_FUNCTION, { body });
  if (error) {
    const code = await gatewayErrorBody(error).then(
      (parsed) => (typeof parsed?.error === "string" ? parsed.error : "unknown"),
      () => "unknown",
    );
    throw new CommunityApiError(toCommunityErrorCode(code), error.message);
  }
  assertRpcSuccess(data);
  return data as T;
}

export interface CommunityGroupInfoResponse {
  group: CommunityGroupInfo;
  member_count: number;
}

export async function getCommunityGroupInfo(slug: string): Promise<CommunityGroupInfoResponse | null> {
  const { data, error } = await supabase.rpc("get_community_group_info", { p_slug: slug });
  if (error) unwrapRpcError(error);
  return (data as CommunityGroupInfoResponse | null) ?? null;
}

export async function ensureCommunityMembership(slug: string): Promise<CommunityGroupState> {
  const state = await invokeCommunityGateway<CommunityGroupState>({
    action: "state",
    p_slug: slug,
  });
  if (!state?.group) {
    throw new CommunityApiError("unknown", "Invalid community state");
  }
  return state;
}

export async function getCommunityGroups(): Promise<CommunityGroupEntry[]> {
  const { data, error } = await supabase.rpc("get_community_groups");
  if (error) unwrapRpcError(error);
  assertRpcSuccess(data);
  return ((data as { groups?: CommunityGroupEntry[] }).groups ?? []) as CommunityGroupEntry[];
}

export async function requestCommunityMembership(
  groupId: string
): Promise<{ status: "member" | "pending"; membership?: CommunityMembership }> {
  const { data, error } = await supabase.rpc("request_community_membership", {
    p_group_id: groupId,
  });
  if (error) unwrapRpcError(error);
  assertRpcSuccess(data);
  const status = (data as { status?: string }).status;
  if (status !== "member" && status !== "pending") {
    throw new CommunityApiError("unknown", "Unexpected join status");
  }
  return {
    status,
    membership: (data as { membership?: CommunityMembership }).membership,
  };
}

// ------------------------------------------------------------
// Admin RPCs
// ------------------------------------------------------------

export interface CommunityJoinRequestRow {
  group_id: string;
  user_id: string;
  status: "pending" | "approved" | "rejected";
  created_at: string;
  reviewed_at: string | null;
  group_slug: string;
  group_name_ar: string;
  group_name_en: string;
  group_kind?: string;
  batch_key?: string | null;
  display_name: string | null;
  username: string | null;
  email: string | null;
  academic_level: string | null;
  academic_system: string | null;
  avatar_url: string | null;
}

export interface CommunityAdminGroupRow {
  id: string;
  slug: string;
  kind?: string;
  batch_key?: string | null;
  name_ar: string;
  name_en: string;
  avatar_url: string | null;
  is_verified: boolean;
  announcement_mode: boolean;
  member_count: number;
  pending_count: number;
}

export interface CommunityAdminMessageRow {
  id: string;
  group_id: string;
  group_slug: string;
  group_name_ar: string;
  group_name_en: string;
  sender_id: string;
  content: string;
  message_type: string;
  media_url: string | null;
  file_name: string | null;
  is_deleted: boolean;
  deleted_at: string | null;
  deleted_by: string | null;
  deleted_by_display_name: string | null;
  deleted_by_username: string | null;
  sender_role: CommunityRole | null;
  sender_is_platform_admin: boolean;
  sender_is_moderator?: boolean;
  deleted_by_is_moderator?: boolean;
  sender_muted_until: string | null;
  sender_banned_at: string | null;
  sender_banned_until: string | null;
  sender_banned_reason: string | null;
  created_at: string;
  sender_display_name: string | null;
  sender_username: string | null;
  sender_email: string | null;
  sender_avatar_url: string | null;
}

export interface CommunityAdminOverview {
  groups: CommunityAdminGroupRow[];
  requests: CommunityJoinRequestRow[];
}

export async function getCommunityAdminOverview(): Promise<CommunityAdminOverview> {
  const { data, error } = await supabase.rpc("admin_get_community_overview");
  if (error) unwrapRpcError(error);
  assertRpcSuccess(data);
  return {
    groups: ((data as { groups?: CommunityAdminGroupRow[] }).groups ?? []) as CommunityAdminGroupRow[],
    requests: ((data as { requests?: CommunityJoinRequestRow[] }).requests ?? []) as CommunityJoinRequestRow[],
  };
}

export async function getCommunityAdminMessages(
  groupId?: string | null,
  limit = 100
): Promise<CommunityAdminMessageRow[]> {
  const data = await invokeCommunityGateway<{ messages?: CommunityAdminMessageRow[] }>({
    action: "admin-list",
    p_group_id: groupId ?? null,
    p_limit: limit,
  });
  return data.messages ?? [];
}

export async function reviewCommunityJoinRequest(
  groupId: string,
  userId: string,
  approve: boolean
): Promise<{ status: "approved" | "rejected" }> {
  const { data, error } = await supabase.rpc("admin_review_community_request", {
    p_group_id: groupId,
    p_user_id: userId,
    p_approve: approve,
  });
  if (error) unwrapRpcError(error);
  assertRpcSuccess(data);
  const status = (data as { status?: string }).status;
  if (status !== "approved" && status !== "rejected") {
    throw new CommunityApiError("unknown", "Unexpected review status");
  }
  return { status };
}

export async function getCommunityMessages(
  groupId: string,
  before?: string | null
): Promise<CommunityMessage[]> {
  const data = await invokeCommunityGateway<{ messages?: CommunityMessage[] }>({
    action: "list",
    p_group_id: groupId,
    p_limit: COMMUNITY_PAGE_SIZE,
    p_before: before ?? null,
  });
  // The gateway returns oldest-first already.
  return data.messages ?? [];
}

// Point read used by the realtime path: INSERT payloads only carry ids and
// metadata (content is encrypted at rest), so the page fetches the decrypted
// text of just the new messages through the gateway.
export async function getCommunityMessagesByIds(ids: string[]): Promise<CommunityMessage[]> {
  const unique = [...new Set(ids)].slice(0, COMMUNITY_GATEWAY_MAX_GET_IDS);
  if (unique.length === 0) return [];
  const data = await invokeCommunityGateway<{ messages?: CommunityMessage[] }>({
    action: "get",
    p_ids: unique,
  });
  return data.messages ?? [];
}

export interface SendCommunityMessageInput {
  groupId: string;
  content: string;
  messageType?: "text" | "image" | "file";
  mediaUrl?: string | null;
  fileName?: string | null;
  fileSize?: number | null;
  mimeType?: string | null;
  replyToId?: string | null;
  // Client-parsed @username mentions (content is encrypted at rest, so the
  // gateway cannot extract them). @all is sent as mentionAll and is
  // restricted to platform admins server-side.
  mentionUsernames?: string[];
  mentionAll?: boolean;
  // Forum replies: set to post inside a Q&A thread instead of the group feed.
  threadId?: string | null;
}

// Internal monitoring: burst detector for the community send path.
// Counts sends per rolling minute; crossing the threshold reports a
// 'spam_burst' security event (throttled inside errorTelemetry).
const SEND_BURST_WINDOW_MS = 60_000;
const SEND_BURST_THRESHOLD = 20;
const recentSends: number[] = [];
let lastBurstReport = 0;

function noteCommunitySend(): void {
  const now = Date.now();
  recentSends.push(now);
  while (recentSends.length && now - recentSends[0] > SEND_BURST_WINDOW_MS) {
    recentSends.shift();
  }
  if (recentSends.length >= SEND_BURST_THRESHOLD && now - lastBurstReport > SEND_BURST_WINDOW_MS) {
    lastBurstReport = now;
    logSecurityEvent("spam_burst", { sends_in_window: recentSends.length, window_ms: SEND_BURST_WINDOW_MS });
  }
}

export async function sendCommunityMessage(input: SendCommunityMessageInput): Promise<CommunityMessage> {
  const messageType = input.messageType ?? "text";
  // Same rules the gateway enforces on the server (length, empty text,
  // active content) — this gives instant feedback before the request.
  const content = validateCommunityMessageText(input.content, {
    allowEmpty: messageType !== "text",
  });
  if (!content.ok) throw new CommunityApiError("invalid_message");
  if (messageType !== "text" && !input.mediaUrl) {
    throw new CommunityApiError("invalid_message");
  }

  const data = await invokeCommunityGateway<{ message?: CommunityMessage }>({
    action: "send",
    p_group_id: input.groupId,
    p_content: content.text,
    p_message_type: messageType,
    p_media_url: input.mediaUrl ?? null,
    p_file_name: input.fileName ?? null,
    p_file_size: input.fileSize ?? null,
    p_mime_type: input.mimeType ?? null,
    p_reply_to_id: input.replyToId ?? null,
    p_mention_usernames: input.mentionUsernames ?? null,
    p_mention_all: input.mentionAll ?? false,
    p_thread_id: input.threadId ?? null,
  });
  const message = data.message;
  if (!message?.id) throw new CommunityApiError("unknown", "Message was not created");
  noteCommunitySend();
  return message;
}

export async function deleteCommunityMessage(messageId: string): Promise<void> {
  const { data, error } = await supabase.rpc("delete_community_message", { p_message_id: messageId });
  if (error) unwrapRpcError(error);
  assertRpcSuccess(data);
}

export async function restoreCommunityMessage(messageId: string): Promise<void> {
  const { data, error } = await supabase.rpc("admin_restore_community_message", {
    p_message_id: messageId,
  });
  if (error) unwrapRpcError(error);
  assertRpcSuccess(data);
}

export async function permanentlyDeleteCommunityMessage(messageId: string): Promise<void> {
  const { data, error } = await supabase.rpc("admin_permanently_delete_community_message", {
    p_message_id: messageId,
  });
  if (error) unwrapRpcError(error);
  assertRpcSuccess(data);
}

export async function toggleCommunityMessagePin(messageId: string): Promise<{ pinned: boolean }> {
  const { data, error } = await supabase.rpc("toggle_community_message_pin", { p_message_id: messageId });
  if (error) unwrapRpcError(error);
  assertRpcSuccess(data);
  return { pinned: Boolean((data as { pinned?: boolean }).pinned) };
}

export async function setCommunityAnnouncementMode(groupId: string, enabled: boolean): Promise<void> {
  const { data, error } = await supabase.rpc("set_community_announcement_mode", {
    p_group_id: groupId,
    p_enabled: enabled,
  });
  if (error) unwrapRpcError(error);
  assertRpcSuccess(data);
}

export type CommunityModerationAction = "mute" | "unmute" | "ban" | "unban";

export async function moderateCommunityMember(
  groupId: string,
  userId: string,
  action: CommunityModerationAction,
  reason?: string | null,
  durationHours?: number | null
): Promise<CommunityMembership> {
  const { data, error } = await supabase.rpc("moderate_community_member", {
    p_group_id: groupId,
    p_user_id: userId,
    p_action: action,
    p_reason: reason ?? null,
    p_duration_hours: durationHours ?? null,
  });
  if (error) unwrapRpcError(error);
  assertRpcSuccess(data);
  const membership = (data as { membership?: CommunityMembership }).membership;
  if (!membership) throw new CommunityApiError("unknown", "Membership was not returned");
  return membership;
}

export async function getCommunityMembers(groupId: string): Promise<{ members: CommunityMemberRow[]; isModerator: boolean }> {
  const { data, error } = await supabase.rpc("get_community_members", { p_group_id: groupId });
  if (error) unwrapRpcError(error);
  assertRpcSuccess(data);
  return {
    members: ((data as { members?: CommunityMemberRow[] }).members ?? []) as CommunityMemberRow[],
    isModerator: Boolean((data as { is_moderator?: boolean }).is_moderator),
  };
}

export async function removeCommunityMember(groupId: string, userId: string): Promise<void> {
  const { data, error } = await supabase.rpc("remove_community_member", {
    p_group_id: groupId,
    p_user_id: userId,
  });
  if (error) unwrapRpcError(error);
  assertRpcSuccess(data);
}

// ------------------------------------------------------------
// Reports
// ------------------------------------------------------------

export interface CommunityReportRow {
  id: string;
  group_id: string;
  group_slug: string;
  group_name_ar: string;
  group_name_en: string;
  group_kind?: string;
  batch_key?: string | null;
  reporter_id: string;
  reported_user_id: string;
  message_id: string | null;
  reason: string;
  details: string | null;
  status: "pending" | "reviewed" | "dismissed";
  review_note: string | null;
  reviewed_at: string | null;
  created_at: string;
  reporter_username: string | null;
  reporter_display_name: string | null;
  reporter_email: string | null;
  reporter_avatar_url: string | null;
  reported_username: string | null;
  reported_display_name: string | null;
  reported_email: string | null;
  reported_avatar_url: string | null;
  message_content: string | null;
  message_created_at: string | null;
}

export async function submitCommunityReport(input: {
  groupId: string;
  reportedUserId: string;
  reason: string;
  details?: string | null;
  messageId?: string | null;
}): Promise<void> {
  const { data, error } = await supabase.rpc("submit_community_report", {
    p_group_id: input.groupId,
    p_reported_user_id: input.reportedUserId,
    p_reason: input.reason,
    p_details: input.details ?? null,
    p_message_id: input.messageId ?? null,
  });
  if (error) unwrapRpcError(error);
  assertRpcSuccess(data);
}

export async function getCommunityReports(
  status: "pending" | "reviewed" | "dismissed" | null = null,
  limit = 200
): Promise<CommunityReportRow[]> {
  const data = await invokeCommunityGateway<{ reports?: CommunityReportRow[] }>({
    action: "admin-reports",
    p_status: status,
    p_limit: limit,
  });
  return data.reports ?? [];
}

export async function reviewCommunityReport(
  reportId: string,
  status: "reviewed" | "dismissed",
  note?: string | null
): Promise<void> {
  const { data, error } = await supabase.rpc("admin_review_community_report", {
    p_report_id: reportId,
    p_status: status,
    p_note: note ?? null,
  });
  if (error) unwrapRpcError(error);
  assertRpcSuccess(data);
}

export async function markCommunityMessagesRead(groupId: string): Promise<void> {
  const { error } = await supabase.rpc("mark_community_messages_read", { p_group_id: groupId });
  if (error) unwrapRpcError(error);
}

const COMMUNITY_ALLOWED_MIME = new Set([
  "image/png",
  "image/jpeg",
  "image/webp",
  "image/gif",
  "application/pdf",
]);
const COMMUNITY_MAX_FILE_SIZE = 10 * 1024 * 1024;

export async function uploadCommunityFile(file: File, userId: string): Promise<{ url: string; path: string }> {
  if (!COMMUNITY_ALLOWED_MIME.has(file.type)) {
    throw new CommunityApiError("invalid_message", "Unsupported file type");
  }
  if (file.size <= 0 || file.size > COMMUNITY_MAX_FILE_SIZE) {
    throw new CommunityApiError("invalid_message", "File is too large");
  }
  const safeName = file.name.replace(/[^a-zA-Z0-9._-]/g, "_").slice(-80) || "file";
  const path = `${userId}/${Date.now()}_${safeName}`;
  const { error } = await supabase.storage
    .from(COMMUNITY_FILES_BUCKET)
    .upload(path, file, { contentType: file.type, upsert: false });
  if (error) throw error;
  const { data } = supabase.storage.from(COMMUNITY_FILES_BUCKET).getPublicUrl(path);
  return { url: data.publicUrl, path };
}

export function communityModerationLabel(language: string): {
  title: string;
  members: string;
  mute1h: string;
  mute24h: string;
  ban: string;
  unban: string;
  unmute: string;
} {
  return language === "ar"
    ? {
        title: "إدارة المجتمع",
        members: "الأعضاء",
        mute1h: "كتم ساعة",
        mute24h: "كتم 24 ساعة",
        ban: "حظر",
        unban: "إلغاء الحظر",
        unmute: "إلغاء الكتم",
      }
    : {
        title: "Community controls",
        members: "Members",
        mute1h: "Mute 1h",
        mute24h: "Mute 24h",
        ban: "Ban",
        unban: "Unban",
        unmute: "Unmute",
      };
}

export type {
  CommunityGroupEntry,
  CommunityGroupInfo,
  CommunityGroupState,
  CommunityMemberRow,
  CommunityMembership,
  CommunityMessage,
  CommunityPinnedMessage,
  CommunityRole,
};

// ---------------------------------------------------------------------------
// Reactions (community_message_reactions)
// ---------------------------------------------------------------------------

export interface CommunityReactionSummary {
  emoji: string;
  count: number;
  user_ids: string[];
}

export async function getCommunityReactions(groupId: string): Promise<Record<string, CommunityReactionSummary[]>> {
  const { data, error } = await supabase
    .from("community_message_reactions")
    .select("message_id, emoji, user_id")
    .eq("group_id", groupId);
  if (error) throw error;
  const byMessage: Record<string, CommunityReactionSummary[]> = {};
  for (const row of data ?? []) {
    const list = (byMessage[row.message_id] ??= []);
    const existing = list.find((r) => r.emoji === row.emoji);
    if (existing) {
      existing.count += 1;
      existing.user_ids.push(row.user_id);
    } else {
      list.push({ emoji: row.emoji, count: 1, user_ids: [row.user_id] });
    }
  }
  return byMessage;
}

export async function toggleCommunityReaction(
  messageId: string,
  emoji: string
): Promise<{ reacted: boolean; reactions: CommunityReactionSummary[] }> {
  const { data, error } = await supabase.rpc("toggle_community_reaction", {
    p_message_id: messageId,
    p_emoji: emoji,
  });
  if (error) throw error;
  if (!data?.success) throw new CommunityApiError(toCommunityErrorCode(data?.error), String(data?.error ?? "unknown"));
  return { reacted: !!data.reacted, reactions: (data.reactions as CommunityReactionSummary[]) ?? [] };
}

// ------------------------------------------------------------
// Forum (Q&A threads) — community kind='forum'
// ------------------------------------------------------------

export interface CommunityThread {
  id: string;
  group_id: string;
  author_id: string;
  title: string;
  is_solved: boolean;
  solved_by: string | null;
  solved_at: string | null;
  created_at: string;
  updated_at: string;
  author_name: string | null;
  author_username: string | null;
  reply_count: number;
  last_reply_at: string | null;
}

export async function listCommunityThreads(
  groupId: string,
  limit = 50,
  before?: string | null
): Promise<CommunityThread[]> {
  const data = await invokeCommunityGateway<{ threads?: CommunityThread[] }>({
    action: "threads",
    p_group_id: groupId,
    p_limit: limit,
    p_before: before ?? null,
  });
  return data.threads ?? [];
}

export async function createCommunityThread(groupId: string, title: string): Promise<CommunityThread> {
  const trimmed = title.trim();
  if (trimmed.length < 3 || trimmed.length > 140) {
    throw new CommunityApiError("invalid_message");
  }
  const data = await invokeCommunityGateway<{ thread?: CommunityThread }>({
    action: "thread-create",
    p_group_id: groupId,
    p_title: trimmed,
  });
  if (!data.thread?.id) throw new CommunityApiError("unknown", "Thread was not created");
  return data.thread;
}

export async function getCommunityThreadMessages(
  threadId: string,
  limit = 80,
  before?: string | null
): Promise<CommunityMessage[]> {
  const data = await invokeCommunityGateway<{ messages?: CommunityMessage[] }>({
    action: "thread-messages",
    p_thread_id: threadId,
    p_limit: limit,
    p_before: before ?? null,
  });
  return data.messages ?? [];
}

export async function solveCommunityThread(
  threadId: string,
  solved = true
): Promise<CommunityThread | null> {
  const data = await invokeCommunityGateway<{ thread?: CommunityThread }>({
    action: "thread-solve",
    p_thread_id: threadId,
    p_solved: solved,
  });
  return data.thread ?? null;
}
