import { supabase } from './supabase';

// ─────────────────────────────────────────────────────────────
// Secret Room content — vault items, daily secrets, card texts
// Backed by migration 109 (supabase/migrations_manual/109_secret_room_content.sql)
// RLS does the heavy lifting:
//   - students: published rows only + check_secret_room_access()
//   - daily secrets: reveal_date <= today only
//   - admins (is_admin): full CRUD
// We still filter explicitly on the student-facing queries as
// defense-in-depth (admins bypass student policies via admin_all).
// ─────────────────────────────────────────────────────────────

export const SECRET_ROOM_FILES_BUCKET = 'secret-room-files';

export type VaultContentType = 'video' | 'file' | 'text' | 'link';
export type PublishStatus = 'published' | 'draft';

export interface SecretVaultItem {
  id: string;
  title: string;
  description: string | null;
  content_type: VaultContentType;
  content_url: string | null;
  content_text: string | null;
  cover_image_url: string | null;
  display_order: number;
  status: PublishStatus;
  created_by: string | null;
  created_at: string;
  updated_at: string;
}

export interface SecretDailySecret {
  id: string;
  phrase: string;
  meaning_ar: string;
  example_sentence: string | null;
  note: string | null;
  reveal_date: string; // YYYY-MM-DD
  status: PublishStatus;
  created_by: string | null;
  created_at: string;
  updated_at: string;
}

export interface SecretCardText {
  card_key: 'vault' | 'daily';
  title: string;
  body: string;
  updated_at?: string;
}

export interface VaultItemInput {
  title: string;
  description?: string | null;
  content_type: VaultContentType;
  content_url?: string | null;
  content_text?: string | null;
  cover_image_url?: string | null;
  display_order?: number;
  status?: PublishStatus;
}

export interface DailySecretInput {
  phrase: string;
  meaning_ar: string;
  example_sentence?: string | null;
  note?: string | null;
  reveal_date: string; // YYYY-MM-DD
  status?: PublishStatus;
}

// ── helpers ──────────────────────────────────────────────────

function todayISODate(): string {
  const d = new Date();
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export function isSafeHttpUrl(url: string | null | undefined): boolean {
  if (!url) return false;
  try {
    const u = new URL(url);
    return u.protocol === 'https:' || u.protocol === 'http:';
  } catch {
    return false;
  }
}

/** Upload a vault file / cover image to the secret-room-files bucket. */
export async function uploadSecretRoomFile(
  file: File,
  kind: 'content' | 'cover'
): Promise<{ url?: string; path?: string; error?: string }> {
  const safeName = file.name.replace(/[^\w.\-]+/g, '_');
  const path = `${kind}/${Date.now()}-${Math.random().toString(36).slice(2, 8)}-${safeName}`;
  const { error } = await supabase.storage
    .from(SECRET_ROOM_FILES_BUCKET)
    .upload(path, file, { cacheControl: '3600', upsert: false });
  if (error) return { error: error.message };
  const { data } = supabase.storage.from(SECRET_ROOM_FILES_BUCKET).getPublicUrl(path);
  return { url: data.publicUrl, path };
}

export async function deleteSecretRoomFileByUrl(url: string | null | undefined): Promise<void> {
  if (!url || !url.includes(`/${SECRET_ROOM_FILES_BUCKET}/`)) return;
  const marker = `/${SECRET_ROOM_FILES_BUCKET}/`;
  const idx = url.indexOf(marker);
  if (idx === -1) return;
  const path = decodeURIComponent(url.slice(idx + marker.length).split('?')[0]);
  if (!path) return;
  await supabase.storage.from(SECRET_ROOM_FILES_BUCKET).remove([path]);
}

// ── student-facing reads (explicit filters = defense in depth) ──

export async function getPublishedVaultItems(): Promise<SecretVaultItem[]> {
  const { data, error } = await supabase
    .from('secret_vault_items')
    .select('*')
    .eq('status', 'published')
    .order('display_order', { ascending: true })
    .order('created_at', { ascending: false });
  if (error) {
    console.error('[SecretRoom] getPublishedVaultItems failed:', error.code);
    return [];
  }
  return (data || []) as SecretVaultItem[];
}

export async function getVaultItemById(id: string): Promise<SecretVaultItem | null> {
  const { data, error } = await supabase
    .from('secret_vault_items')
    .select('*')
    .eq('id', id)
    .eq('status', 'published')
    .maybeSingle();
  if (error || !data) return null;
  return data as SecretVaultItem;
}

export async function getRevealedDailySecrets(): Promise<SecretDailySecret[]> {
  const { data, error } = await supabase
    .from('secret_daily_secrets')
    .select('*')
    .eq('status', 'published')
    .lte('reveal_date', todayISODate())
    .order('reveal_date', { ascending: false });
  if (error) {
    console.error('[SecretRoom] getRevealedDailySecrets failed:', error.code);
    return [];
  }
  return (data || []) as SecretDailySecret[];
}

/** Today's secret only (reveal_date = today, published). */
export async function getTodayDailySecret(): Promise<SecretDailySecret | null> {
  const { data, error } = await supabase
    .from('secret_daily_secrets')
    .select('*')
    .eq('status', 'published')
    .eq('reveal_date', todayISODate())
    .order('created_at', { ascending: false })
    .limit(1)
    .maybeSingle();
  if (error || !data) return null;
  return data as SecretDailySecret;
}

/** Card texts for the two room cards; falls back to defaults on failure. */
export async function getSecretCardTexts(): Promise<SecretCardText[]> {
  const { data, error } = await supabase
    .from('secret_room_card_texts')
    .select('card_key, title, body, updated_at');
  if (error || !data || data.length === 0) return [];
  return data as SecretCardText[];
}

// ── admin CRUD — RLS restricts to is_admin ───────────────────

export async function adminGetVaultItems(): Promise<SecretVaultItem[]> {
  const { data, error } = await supabase
    .from('secret_vault_items')
    .select('*')
    .order('display_order', { ascending: true })
    .order('created_at', { ascending: false });
  if (error) {
    console.error('[SecretRoom] adminGetVaultItems failed:', error.code);
    return [];
  }
  return (data || []) as SecretVaultItem[];
}

export async function adminUpsertVaultItem(
  input: VaultItemInput,
  id?: string,
  userId?: string
): Promise<{ success: boolean; error?: string; id?: string }> {
  const payload: Record<string, unknown> = {
    title: input.title.trim(),
    description: input.description?.trim() || null,
    content_type: input.content_type,
    content_url: input.content_url?.trim() || null,
    content_text: input.content_type === 'text' ? input.content_text ?? null : null,
    cover_image_url: input.cover_image_url?.trim() || null,
    display_order: input.display_order ?? 0,
    status: input.status ?? 'draft',
    updated_at: new Date().toISOString(),
  };
  if (!id && userId) payload.created_by = userId;

  const query = id
    ? supabase.from('secret_vault_items').update(payload).eq('id', id)
    : supabase.from('secret_vault_items').insert(payload);

  const { data, error } = await query.select('id').single();
  if (error) return { success: false, error: error.message };
  return { success: true, id: data?.id };
}

export async function adminDeleteVaultItem(id: string): Promise<{ success: boolean; error?: string }> {
  const { error } = await supabase.from('secret_vault_items').delete().eq('id', id);
  if (error) return { success: false, error: error.message };
  return { success: true };
}

export async function adminReorderVaultItem(id: string, displayOrder: number): Promise<void> {
  await supabase
    .from('secret_vault_items')
    .update({ display_order: displayOrder, updated_at: new Date().toISOString() })
    .eq('id', id);
}

export async function adminGetDailySecrets(): Promise<SecretDailySecret[]> {
  const { data, error } = await supabase
    .from('secret_daily_secrets')
    .select('*')
    .order('reveal_date', { ascending: false })
    .order('created_at', { ascending: false });
  if (error) {
    console.error('[SecretRoom] adminGetDailySecrets failed:', error.code);
    return [];
  }
  return (data || []) as SecretDailySecret[];
}

export async function adminUpsertDailySecret(
  input: DailySecretInput,
  id?: string,
  userId?: string
): Promise<{ success: boolean; error?: string; id?: string }> {
  const payload: Record<string, unknown> = {
    phrase: input.phrase.trim(),
    meaning_ar: input.meaning_ar.trim(),
    example_sentence: input.example_sentence?.trim() || null,
    note: input.note?.trim() || null,
    reveal_date: input.reveal_date,
    status: input.status ?? 'draft',
    updated_at: new Date().toISOString(),
  };
  if (!id && userId) payload.created_by = userId;

  const query = id
    ? supabase.from('secret_daily_secrets').update(payload).eq('id', id)
    : supabase.from('secret_daily_secrets').insert(payload);

  const { data, error } = await query.select('id').single();
  if (error) return { success: false, error: error.message };
  return { success: true, id: data?.id };
}

export async function adminDeleteDailySecret(id: string): Promise<{ success: boolean; error?: string }> {
  const { error } = await supabase.from('secret_daily_secrets').delete().eq('id', id);
  if (error) return { success: false, error: error.message };
  return { success: true };
}

export async function adminGetCardTexts(): Promise<SecretCardText[]> {
  const { data, error } = await supabase
    .from('secret_room_card_texts')
    .select('card_key, title, body, updated_at');
  if (error) {
    console.error('[SecretRoom] adminGetCardTexts failed:', error.code);
    return [];
  }
  return (data || []) as SecretCardText[];
}

export async function adminUpsertCardText(
  cardKey: 'vault' | 'daily',
  title: string,
  body: string,
  userId?: string
): Promise<{ success: boolean; error?: string }> {
  const { error } = await supabase
    .from('secret_room_card_texts')
    .upsert(
      {
        card_key: cardKey,
        title: title.trim(),
        body: body.trim(),
        updated_by: userId ?? null,
        updated_at: new Date().toISOString(),
      },
      { onConflict: 'card_key' }
    );
  if (error) return { success: false, error: error.message };
  return { success: true };
}

export { todayISODate };
export default {
  getPublishedVaultItems,
  getVaultItemById,
  getRevealedDailySecrets,
  getTodayDailySecret,
  getSecretCardTexts,
  adminGetVaultItems,
  adminUpsertVaultItem,
  adminDeleteVaultItem,
  adminReorderVaultItem,
  adminGetDailySecrets,
  adminUpsertDailySecret,
  adminDeleteDailySecret,
  adminGetCardTexts,
  adminUpsertCardText,
  uploadSecretRoomFile,
  deleteSecretRoomFileByUrl,
};
