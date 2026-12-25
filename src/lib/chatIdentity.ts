import { supabase } from "./supabase";

// Lightweight chat identity (no personal photos): bio + preset avatar +
// quick status chip, all validated server-side by update_my_chat_profile.

export const AVATAR_PRESETS = [
  "sunset", "ocean", "forest", "grape",
  "midnight", "peach", "mint", "rose",
] as const;
export type AvatarPreset = (typeof AVATAR_PRESETS)[number];

export const STATUS_CHIPS = ["studying", "open_to_questions", "final_review"] as const;
export type StatusChip = (typeof STATUS_CHIPS)[number];

export interface ChatProfileCard {
  user_id: string;
  display_name: string | null;
  username: string | null;
  avatar_url: string | null;
  avatar_preset: string | null;
  bio: string | null;
  status_chip: string | null;
  academic_level: string | null;
  badges: string[];
}

export async function updateMyChatProfile(input: {
  bio?: string | null;
  avatarPreset?: string | null;
  statusChip?: string | null;
}): Promise<void> {
  const { data, error } = await supabase.rpc("update_my_chat_profile", {
    p_bio: input.bio ?? null,
    p_avatar_preset: input.avatarPreset ?? null,
    p_status_chip: input.statusChip ?? null,
  });
  if (error) throw new Error(error.message);
  const obj = data as { success?: boolean; error?: string } | null;
  if (obj && obj.success === false) {
    throw new Error(String(obj.error ?? "unknown"));
  }
}

export async function getChatProfileCard(userId: string): Promise<ChatProfileCard | null> {
  const { data, error } = await supabase.rpc("get_chat_profile_card", { p_user_id: userId });
  if (error) throw new Error(error.message);
  const obj = data as ({ success?: boolean; error?: string } & ChatProfileCard) | null;
  if (!obj || obj.success === false) return null;
  return obj;
}
