import { supabase } from "./supabase";

export type DmStatus =
  | "pending"
  | "approved_waiting_code"
  | "active"
  | "rejected"
  | "blocked";

export interface DmConversationSummary {
  id: string;
  status: DmStatus;
  i_am_requester: boolean;
  partner_id: string;
  partner_name: string;
  partner_username: string | null;
  partner_avatar_url: string | null;
  created_at: string;
  updated_at: string;
  last_message: string | null;
  last_message_at: string | null;
  last_message_from_me: boolean;
  unread_count: number;
}

export interface DmPartner {
  partner_id: string;
  partner_name: string;
  partner_username: string | null;
  partner_avatar_url: string | null;
}

export interface DmMessage {
  id: string;
  sender_id: string;
  content: string;
  is_read: boolean;
  created_at: string;
}

export interface DmConversationDetail {
  status: DmStatus;
  i_am_requester: boolean;
  verify_attempts: number;
  partner: DmPartner | null;
  messages: DmMessage[];
}

export class DmApiError extends Error {
  code: string;
  constructor(code: string) {
    super(code);
    this.code = code;
  }
}

function unwrap(data: unknown): Record<string, unknown> {
  const obj = data as Record<string, unknown> | null;
  if (!obj || obj.success !== true) {
    throw new DmApiError(String(obj?.error ?? "unknown"));
  }
  return obj;
}

export async function requestDmChat(userId: string): Promise<{ id: string; status: DmStatus }> {
  const { data, error } = await supabase.rpc("dm_request_chat", { p_user_id: userId });
  if (error) throw new DmApiError(error.message);
  const res = unwrap(data);
  const conv = res.conversation as { id: string; status: DmStatus };
  return { id: conv.id, status: conv.status };
}

export async function respondDmRequest(conversationId: string, accept: boolean): Promise<void> {
  const { data, error } = await supabase.rpc("dm_respond", {
    p_conversation_id: conversationId,
    p_accept: accept,
  });
  if (error) throw new DmApiError(error.message);
  unwrap(data);
}

export async function sendMyDmCode(conversationId: string): Promise<void> {
  const { data, error } = await supabase.rpc("dm_send_my_code", {
    p_conversation_id: conversationId,
  });
  if (error) throw new DmApiError(error.message);
  unwrap(data);
}

export async function verifyDmCode(conversationId: string, code: string): Promise<DmStatus> {
  const { data, error } = await supabase.rpc("dm_verify_code", {
    p_conversation_id: conversationId,
    p_code: code,
  });
  if (error) throw new DmApiError(error.message);
  const res = unwrap(data);
  return (res.conversation as { status: DmStatus }).status;
}

export async function blockDmConversation(conversationId: string): Promise<void> {
  const { data, error } = await supabase.rpc("dm_block", {
    p_conversation_id: conversationId,
  });
  if (error) throw new DmApiError(error.message);
  unwrap(data);
}

export async function listDmConversations(): Promise<DmConversationSummary[]> {
  const { data, error } = await supabase.rpc("dm_list_conversations");
  if (error) throw new DmApiError(error.message);
  return (data as DmConversationSummary[] | null) ?? [];
}

export async function getDmMessages(
  conversationId: string,
  limit = 80,
  before?: string | null
): Promise<DmConversationDetail> {
  const { data, error } = await supabase.rpc("dm_get_messages", {
    p_conversation_id: conversationId,
    p_limit: limit,
    p_before: before ?? null,
  });
  if (error) throw new DmApiError(error.message);
  const res = unwrap(data);
  return {
    status: res.status as DmStatus,
    i_am_requester: Boolean(res.i_am_requester),
    verify_attempts: Number(res.verify_attempts ?? 0),
    partner: (res.partner as DmPartner | null) ?? null,
    messages: (res.messages as DmMessage[] | null) ?? [],
  };
}

export async function sendDmMessage(conversationId: string, content: string): Promise<DmMessage> {
  const { data, error } = await supabase.rpc("dm_send_message", {
    p_conversation_id: conversationId,
    p_content: content,
  });
  if (error) throw new DmApiError(error.message);
  const res = unwrap(data);
  return res.message as DmMessage;
}

export async function markDmRead(conversationId: string): Promise<void> {
  const { data, error } = await supabase.rpc("dm_mark_read", {
    p_conversation_id: conversationId,
  });
  if (error) throw new DmApiError(error.message);
  unwrap(data);
}

export async function getMyDmCode(): Promise<string | null> {
  const { data, error } = await supabase.rpc("dm_get_my_code");
  if (error) throw new DmApiError(error.message);
  const res = unwrap(data);
  return (res.code as string | null) ?? null;
}
