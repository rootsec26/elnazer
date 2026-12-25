export const COMMUNITY_GROUP_SLUG = "al-nazir";
export const COMMUNITY_FILES_BUCKET = "community-files";
export const COMMUNITY_MAX_MESSAGE_LENGTH = 2000;
export const COMMUNITY_PAGE_SIZE = 80;

export type CommunityRole = "member" | "admin" | "owner";
export type CommunityMessageType = "text" | "image" | "file";
export type CommunityMessageStatus = "sent" | "delivered" | "read";

export type CommunityGroupKind = "platform" | "batch" | "staff" | "announcements" | "forum";
export type CommunityJoinStatus = "member" | "pending" | "rejected" | "banned" | "none";

export interface CommunityGroupInfo {
  id: string;
  slug: string;
  kind?: CommunityGroupKind;
  batch_key?: string | null;
  name_ar: string;
  name_en: string;
  description_ar: string | null;
  description_en: string | null;
  avatar_url: string | null;
  is_verified: boolean;
  announcement_mode: boolean;
  member_count: number;
}

export interface CommunityMembership {
  group_id: string;
  user_id: string;
  role: CommunityRole;
  muted_until: string | null;
  banned_at: string | null;
  banned_until: string | null;
  banned_reason: string | null;
  is_admin: boolean;
  // Student Moderator flag (profiles.is_moderator) + effective power to
  // pin/delete messages in this group (member + not banned + flag).
  is_moderator?: boolean;
  can_moderate_messages?: boolean;
  can_send: boolean;
  send_block_reason: "none" | "banned" | "muted" | "announcement";
}

export interface CommunityPinnedMessage {
  id: string;
  content: string;
  sender_username: string | null;
  sender_display_name: string | null;
  created_at: string;
}

export interface CommunityGroupState {
  group: CommunityGroupInfo;
  membership: CommunityMembership | null;
  join_status?: CommunityJoinStatus;
  pinned_message: CommunityPinnedMessage | null;
}

export interface CommunityGroupEntry {
  group: CommunityGroupInfo;
  status: CommunityJoinStatus;
  membership: CommunityMembership | null;
}

export interface CommunityMessage {
  id: string;
  group_id: string;
  sender_id: string;
  content: string;
  message_type: CommunityMessageType;
  media_url: string | null;
  file_name: string | null;
  file_size: number | null;
  mime_type: string | null;
  reply_to_id: string | null;
  reply_to_content: string | null;
  reply_to_sender_username: string | null;
  is_pinned: boolean;
  is_deleted: boolean;
  status: CommunityMessageStatus;
  sender_display_name: string | null;
  sender_username: string | null;
  sender_avatar_url: string | null;
  sender_is_admin: boolean;
  sender_is_moderator?: boolean;
  created_at: string;
  updated_at: string;
}

export interface CommunityMemberRow {
  user_id: string;
  role: CommunityRole;
  display_name: string | null;
  username: string | null;
  avatar_url: string | null;
  is_moderator?: boolean;
  muted_until: string | null;
  banned_at: string | null;
  banned_until: string | null;
  banned_reason: string | null;
  joined_at: string | null;
}

export function communityGroupName(group: CommunityGroupInfo | null | undefined, language: string): string {
  if (!group) return language === "ar" ? "الناظر" : "Al-Nazir";
  return language === "ar" ? group.name_ar || group.name_en : group.name_en || group.name_ar;
}

export function communityGroupDescription(group: CommunityGroupInfo | null | undefined, language: string): string | null {
  if (!group) return null;
  return language === "ar"
    ? group.description_ar || group.description_en
    : group.description_en || group.description_ar;
}

export function formatCommunityFileSize(bytes: number | null | undefined): string {
  if (!bytes || bytes <= 0) return "";
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export function formatCommunityTime(value: string, language: string): string {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  const now = new Date();
  const sameDay = date.toDateString() === now.toDateString();
  const time = date.toLocaleTimeString(language === "ar" ? "ar-EG" : "en-US", {
    hour: "numeric",
    minute: "2-digit",
  });
  if (sameDay) return time;
  const day = date.toLocaleDateString(language === "ar" ? "ar-EG" : "en-US", {
    day: "numeric",
    month: "short",
  });
  return `${day} ${time}`;
}

export function isCommunityFileMessage(message: Pick<CommunityMessage, "message_type">): boolean {
  return message.message_type === "image" || message.message_type === "file";
}

// Only public storage URLs from the community-files bucket may be rendered
// as href/src. The SQL enforces the same rule on write (migration 123);
// this keeps the DOM safe if a legacy row ever slips through.
const COMMUNITY_MEDIA_URL_PATTERN =
  /^https:\/\/[^/\s]+\/storage\/v1\/object\/public\/community-files\/[A-Za-z0-9/._-]+$/;

export function isSafeCommunityMediaUrl(url: string | null | undefined): boolean {
  return !!url && COMMUNITY_MEDIA_URL_PATTERN.test(url);
}
