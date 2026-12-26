import { createBrowserClient } from '@supabase/ssr';
import type { SupabaseClient } from '@supabase/supabase-js';
import { RealtimeChannel } from '@supabase/supabase-js';
import { MessageWithSender, AISummary, ChatWithDetails } from '../types/database';
import { getCurrentUser } from './currentUser';

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL;
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY;

// Environment variables loaded successfully
// Supabase initialized successfully

if (!supabaseUrl || !supabaseAnonKey) {
  console.error('Supabase URL:', supabaseUrl ? 'Present' : 'MISSING');
  console.error('Supabase Anon Key:', supabaseAnonKey ? 'Present' : 'MISSING');
  throw new Error('Missing Supabase environment variables. Please check your .env files.');
}

// Dispatched on window when any Supabase call is rejected by RLS
// (SQLSTATE 42501 / "row-level security" / "permission denied").
// useBanGuard listens for it, re-checks the ban status and redirects
// to /banned — this is how a mid-session ban is enforced in the UI.
export const BAN_POLICY_VIOLATION_EVENT = 'supabase:ban-policy-violation';

// Dispatched for every failed Supabase HTTP call (REST/RPC/Edge Functions)
// with timing + URL info. errorTelemetry listens and forwards to the
// internal monitoring tables. Detail level is intentionally coarse —
// never include request bodies (they may carry message content).
export const SUPABASE_API_ERROR_EVENT = 'supabase:api-error';
export interface SupabaseApiErrorDetail {
  url: string;
  method: string;
  status: number;
  durationMs: number;
  rpc?: string;
  functionName?: string;
  errorMessage?: string;
}

// Re-entrancy guard: the is_user_banned() check below goes through this
// same fetch wrapper — never recurse into the RLS-denial path twice.
let banCheckInFlight = false;

const banAwareFetch: typeof fetch = async (input, init) => {
  const startedAt = performance.now();
  const response = await fetch(input, init);
  try {
    const url = typeof input === 'string' ? input : input instanceof URL ? input.href : input.url;
    if (!response.ok && url) {
      const rpcMatch = /\/rest\/v1\/rpc\/([^/?]+)/.exec(url);
      const fnMatch = /\/functions\/v1\/([^/?]+)/.exec(url);
      let errorMessage: string | undefined;
      try {
        const body = await response.clone().text();
        const parsed = JSON.parse(body) as { message?: string; error?: string };
        errorMessage = parsed?.message || parsed?.error || body.slice(0, 300);
      } catch {
        errorMessage = undefined;
      }
      window.dispatchEvent(
        new CustomEvent<SupabaseApiErrorDetail>(SUPABASE_API_ERROR_EVENT, {
          detail: {
            url,
            method: init?.method || 'GET',
            status: response.status,
            durationMs: Math.round(performance.now() - startedAt),
            rpc: rpcMatch?.[1],
            functionName: fnMatch?.[1],
            errorMessage,
          },
        })
      );
    }
    if (response.status === 401 || response.status === 403) {
      const body = await response.clone().text();
      if (/row.level security|42501|permission denied/i.test(body) && !banCheckInFlight) {
        // Only escalate when the CURRENT user is actually banned.
        // Normal RLS denials for guests / non-banned users are ignored,
        // so their error handling stays exactly as before.
        banCheckInFlight = true;
        try {
          const { data: { user } } = await supabase.auth.getUser();
          if (user) {
            const { data: banned } = await supabase.rpc("is_user_banned", { uid: user.id });
            if (banned === true) {
              window.dispatchEvent(new CustomEvent(BAN_POLICY_VIOLATION_EVENT));
            }
          }
        } finally {
          banCheckInFlight = false;
        }
      }
    }
  } catch {
    // Never let the interceptor break a request
  }
  return response;
};

// Create Supabase client using @supabase/ssr's createBrowserClient.
// This stores auth sessions in COOKIES (not localStorage), which is required
// for the Edge Middleware (middleware.ts) to see authenticated users.
// The middleware uses createServerClient from @supabase/ssr which reads cookies,
// so both client and server must use the same cookie-based session storage.
export const supabase: SupabaseClient = createBrowserClient(supabaseUrl, supabaseAnonKey, {
  global: { fetch: banAwareFetch },
  cookieOptions: {
    name: 'sb',
    domain: undefined,
    maxAge: 60 * 60 * 24 * 365, // 1 year
    path: '/',
    sameSite: 'lax',
    secure: window.location.protocol === 'https:',
  },
});

// Anonymous-only client for public counters/lists. It never attaches a user
// access token, so stale/expired sessions cannot turn public reads into 401s.
export const anonSupabase: SupabaseClient = createBrowserClient(supabaseUrl, supabaseAnonKey, {
  auth: {
    persistSession: false,
    autoRefreshToken: false,
    detectSessionInUrl: false,
  },
});

// Logging removed - was causing connection errors

// Health check function to test Supabase connection
export async function checkSupabaseConnection(): Promise<{ ok: boolean; error?: string }> {
  try {
    // Try a simple health check by getting the current session
    const { data, error } = await supabase.auth.getSession();
    if (error) {
      console.error("Supabase connection check failed:", error.code);
      return { ok: false, error: 'Connection failed' };
    }
    return { ok: true };
  } catch (err: any) {
    console.error("Supabase connection check error:", err);
    return { ok: false, error: 'Connection error' };
  }
}

// Define interfaces for chat helpers
// Valid action_type values: 'view', 'click', 'download', 'share', 'enroll', 'quiz_attempt'
// Valid content_type values: 'summary', 'quiz', 'course', 'video', 'file', 'news'
interface AnalyticsData {
  userId: string;
  actionType: 'view' | 'click' | 'download' | 'share' | 'enroll' | 'quiz_attempt';
  contentType: 'summary' | 'quiz' | 'course' | 'video' | 'file' | 'news';
  contentId?: string;
  metadata?: Record<string, any>;
}

interface AssistantMessageData {
  userId: string;
  sessionId: string;
  userMessage: string;
  assistantResponse: string;
  responseTimeMs?: number;
  aiModelUsed?: string;
  metadata?: Record<string, any>;
}

interface ChatHelpers {
  createChat(participants: string[], name?: string): Promise<any>;
  findIndividualChat(userId1: string, userId2: string): Promise<any>;
  sendMessage(chatId: string, content: string): Promise<any>;
  getChatMessages(chatId: string, limit?: number, offset?: number): Promise<any>;
  getUserChats(): Promise<any>;
  getChatParticipants(chatId: string): Promise<any>;
  addParticipant(chatId: string, userId: string): Promise<any>;
  removeParticipant(chatId: string, userId?: string): Promise<any>;
  deleteChat(chatId: string): Promise<any>;
  markMessagesAsRead(chatId: string): Promise<any>;
  getChatAISummaries(chatId: string): Promise<any>;
  searchUsers(searchTerm: string, searchType: "email" | "username" | "id"): Promise<any[]>;
  resolveParticipantToUserId(identifier: string, type: "email" | "username" | "id"): Promise<string | null>;
  recordAnalytics(data: AnalyticsData): Promise<void>;
  saveAssistantMessage(data: AssistantMessageData): Promise<void>;
  getAdminAnalyticsSummary(): Promise<any>;
  getAssistantMessages(userId?: string, limit?: number): Promise<any>;
  generateResetToken(): string;
  verifyPasswordResetToken(token: string): Promise<{ valid: boolean; userId?: string; email?: string; error?: string }>;
  markTokenAsUsed(token: string): Promise<boolean>;
}

// Chat-related helper functions
export const chatHelpers: ChatHelpers = {
  // Create a new chat (individual or group)
  async createChat(participants: string[], name?: string) {
    const currentUser = await getCurrentUser();
    if (!currentUser) throw new Error('User not authenticated');

    // Filter out invalid participants (test users that don't exist in auth)
    const validParticipants = participants.filter(participantId => {
      // For now, consider any UUID-like string as potentially valid
      // In production, you might want to validate against actual users
      const uuidRegex = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
      return uuidRegex.test(participantId);
    });

    // For individual chats, find existing chat between these users (only if we have valid participants)
    if (!name && validParticipants.length === 2) {
      try {
        const existingChat = await this.findIndividualChat(validParticipants[0], validParticipants[1]);
        if (existingChat) {
          return existingChat;
        }
      } catch (error) {
        // If finding existing chat fails, continue with creating new chat
        console.warn('Could not find existing individual chat, creating new one:', error);
      }
    }

    // Determine chat type
    const isGroupChat = name || validParticipants.length > 1;

    const { data: chat, error: chatError } = await supabase
      .from('chats')
      .insert({
        name,
        type: isGroupChat ? 'group' : 'individual',
        created_by: currentUser.id,
      })
      .select("id, name, type, created_by, created_at")
      .single();

    if (chatError) throw chatError;

    // Add participants to the chat (only valid ones plus current user)
const participantInserts = [...validParticipants, currentUser.id].map(userId => ({
      chat_id: chat.id,
      user_id: userId,
    }));

    // Only try to insert participants if we have any
    if (participantInserts.length > 0) {
      const { error: participantsError } = await supabase
        .from('chat_participants')
        .insert(participantInserts);

      if (participantsError) {
        // If participant insertion fails, log warning but don't fail the chat creation
        console.warn('Could not add all participants to chat:', participantsError);
      }
    }

    return chat;
  },

  // Find existing individual chat between two users
  async findIndividualChat(userId1: string, userId2: string) {
    // Validate that both user IDs are valid UUIDs
    const uuidRegex = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

    if (!uuidRegex.test(userId1) || !uuidRegex.test(userId2)) {
      // If either user ID is not a valid UUID, return null (no existing chat)
      return null;
    }

    const { data, error } = await supabase
      .from('chats')
      .select("id, name, type, created_by, created_at, updated_at, chat_participants!inner(user_id)")
      .eq('type', 'individual')
      .eq('chat_participants.user_id', userId1)
      .eq('chat_participants.user_id', userId2);

    if (error) throw error;
    return data?.[0] || null;
  },

  // Send a message to a chat
  async sendMessage(chatId: string, content: string) {
    const currentUser = await getCurrentUser();
    if (!currentUser) throw new Error('User not authenticated');

    const { data, error } = await supabase
      .from('messages')
      .insert({
        chat_id: chatId,
        sender_id: currentUser.id,
        content,
      })
      .select()
      .single();

    if (error) throw error;
    return data;
  },

  // Get chat messages with pagination
  async getChatMessages(chatId: string, limit = 50, offset = 0) {
    const { data, error } = await supabase
      .from('messages')
      .select("id, chat_id, sender_id, content, created_at")
      .eq('chat_id', chatId)
      .order('created_at', { ascending: false })
      .range(offset, offset + limit - 1);

    if (error) throw error;

    const messages = (data || []).reverse(); // Reverse to show oldest first

    // Resolve sender names/emails through profiles (never query auth.users directly)
    const senderIds = Array.from(new Set(messages.map((m: any) => m.sender_id).filter(Boolean)));
    const senderMap = new Map<string, any>();
    if (senderIds.length > 0) {
      const { data: profiles, error: profilesError } = await supabase
        .from('public_profiles_safe')
        .select("id, display_name, username, avatar_url")
        .in('id', senderIds);
      if (!profilesError && profiles) {
        profiles.forEach((p: any) => senderMap.set(p.id, p));
      }
    }

    return messages.map((m: any) => ({
      ...m,
      sender: m.sender_id ? senderMap.get(m.sender_id) || null : null,
    }));
  },

  // Get user's chats
  async getUserChats() {
    const currentUser = await getCurrentUser();
    if (!currentUser) throw new Error('User not authenticated');

    const { data, error } = await supabase
      .from('chats')
      .select("id, name, type, created_by, created_at, updated_at, chat_participants!inner(user_id), messages!inner(id, created_at), ai_summaries(id, created_at, summary_content)")
      .eq('chat_participants.user_id', currentUser.id)
      .order('updated_at', { ascending: false });

    if (error) throw error;
    return data;
  },

  // Get chat participants
  async getChatParticipants(chatId: string) {
    const { data, error } = await supabase
      .from('chat_participants')
      .select("user_id, joined_at")
      .eq('chat_id', chatId);

    if (error) throw error;

    const participants = data || [];

    // Resolve participant names/emails through profiles (never query auth.users directly)
    const userIds = Array.from(new Set(participants.map((p: any) => p.user_id).filter(Boolean)));
    const userMap = new Map<string, any>();
    if (userIds.length > 0) {
      const { data: profiles, error: profilesError } = await supabase
        .from('public_profiles_safe')
        .select("id, display_name, username, avatar_url")
        .in('id', userIds);
      if (!profilesError && profiles) {
        profiles.forEach((p: any) => userMap.set(p.id, p));
      }
    }

    return participants.map((p: any) => ({
      ...p,
      user: p.user_id ? userMap.get(p.user_id) || null : null,
    }));
  },

  // Add participant to group chat
  async addParticipant(chatId: string, userId: string) {
    const currentUser = await getCurrentUser();
    if (!currentUser) throw new Error('User not authenticated');

    const { data, error } = await supabase
      .from('chat_participants')
      .insert({
        chat_id: chatId,
        user_id: userId,
      })
      .select("user_id, chat_id, joined_at")
      .single();

    if (error) throw error;
    return data;
  },

  // Remove participant from chat (or leave chat)
  async removeParticipant(chatId: string, userId?: string) {
    const currentUser = await getCurrentUser();
    const targetUserId = userId || currentUser?.id;
    if (!targetUserId) throw new Error('User not authenticated');

    const { error } = await supabase
      .from('chat_participants')
      .delete()
      .eq('chat_id', chatId)
      .eq('user_id', targetUserId);

    if (error) throw error;
  },

  // Delete a chat
  async deleteChat(chatId: string) {
    const currentUser = await getCurrentUser();
    if (!currentUser) throw new Error('User not authenticated');

    // First check if user is participant in the chat
    const { data: participant } = await supabase
      .from('chat_participants')
      .select("user_id")
      .eq('chat_id', chatId)
      .eq('user_id', currentUser.id)
      .single();

    if (!participant) throw new Error('User is not a participant in this chat');

    // Delete all messages first (due to foreign key constraint)
    await supabase
      .from('messages')
      .delete()
      .eq('chat_id', chatId);

    // Delete all participants
    await supabase
      .from('chat_participants')
      .delete()
      .eq('chat_id', chatId);

    // Delete the chat
    const { error } = await supabase
      .from('chats')
      .delete()
      .eq('id', chatId);

    if (error) throw error;
  },

  // Mark messages as read in a chat
  async markMessagesAsRead(chatId: string) {
    const currentUser = await getCurrentUser();
    if (!currentUser) throw new Error('User not authenticated');

    const { error } = await supabase
      .from('messages')
      .update({ read: true })
      .eq('chat_id', chatId)
      .neq('sender_id', currentUser.id);

    if (error) throw error;
  },

  // Get AI summaries for a chat
  async getChatAISummaries(chatId: string) {
    const { data, error } = await supabase
      .from('ai_summaries')
      .select("id, chat_id, summary_content, created_at")
      .eq('chat_id', chatId)
      .order('created_at', { ascending: false });

    if (error) throw error;
    return data;
  },

  // Record user analytics interactions
  async recordAnalytics(data: {
    userId: string;
    actionType: 'view' | 'click' | 'download' | 'share' | 'enroll' | 'quiz_attempt';
    contentType: 'summary' | 'quiz' | 'course' | 'video' | 'file' | 'news';
    contentId?: string;
    metadata?: Record<string, any>;
  }) {
    const { userId, actionType, contentType, contentId, metadata } = data;
    const { error } = await supabase.from('analytics').upsert({
      user_id: userId,
      action_type: actionType,
      content_type: contentType,
      content_id: contentId,
      metadata: metadata || {},
    }, { onConflict: undefined, ignoreDuplicates: true });

    if (error) {
      if (error.code === '409' || (error as any)?.status === 409) return;
      console.error('Error recording analytics:', error);
    }
  },

  // Save assistant conversation message
  async saveAssistantMessage(data: {
    userId: string;
    sessionId: string;
    userMessage: string;
    assistantResponse: string;
    responseTimeMs?: number;
    aiModelUsed?: string;
    metadata?: Record<string, any>;
  }) {
    const { userId, sessionId, userMessage, assistantResponse, responseTimeMs, aiModelUsed, metadata } = data;
    const { error } = await supabase.from('assistant_messages').insert({
      user_id: userId,
      session_id: sessionId,
      user_message: userMessage,
      assistant_response: assistantResponse,
      response_time_ms: responseTimeMs,
      ai_model_used: aiModelUsed || 'unknown',
      metadata: metadata || {},
    });

    if (error) {
      console.error('Error saving assistant message:', error);
    }
  },

  // Get admin analytics summary (admin only)
  async getAdminAnalyticsSummary() {
    const { data, error } = await supabase
      .rpc('get_admin_analytics_summary');

    if (error) {
      console.error('Error getting admin analytics:', error);
      return null;
    }

    return data;
  },

  // Get assistant messages for a user (admin only or user's own messages)
  async getAssistantMessages(userId?: string, limit = 50) {
    const currentUser = await getCurrentUser();
    if (!currentUser) throw new Error('User not authenticated');

    let query = supabase
      .from('assistant_messages')
      .select("id, user_id, session_id, user_message, assistant_response, created_at")
      .order('created_at', { ascending: false })
      .limit(limit);

    // If userId is provided and user is admin, get messages for that user
    // Otherwise, get current user's messages
    if (userId && currentUser.id !== userId) {
      const meta = currentUser.raw_user_meta_data;
      const isAdmin = meta?.is_admin === true || meta?.role === 'admin' || !!meta?.admin_role;

      if (isAdmin) {
        query = query.eq('user_id', userId);
      } else {
        query = query.eq('user_id', currentUser.id);
      }
    } else {
      query = query.eq('user_id', currentUser.id);
    }

    const { data, error } = await query;
    if (error) throw error;
    return data;
  },

  // Search for users by email, username, or ID
  async searchUsers(searchTerm: string, searchType: "email" | "username" | "id"): Promise<any[]> {
    const currentUser = await getCurrentUser();
    if (!currentUser) throw new Error('User not authenticated');

    let query = supabase.from('public_profiles_safe').select('id, username, display_name');

    switch (searchType) {
      case "email":
      case "username":
        query = query.or(`username.ilike.%${searchTerm}%,display_name.ilike.%${searchTerm}%`);
        break;
      case "id":
        query = query.eq('id', searchTerm);
        break;
    }

    // Exclude current user from results
    query = query.neq('id', currentUser.id);

    const { data, error } = await query.limit(10);
    if (error) throw error;
    return data || [];
  },

  // Convert participant identifier to user ID
  async resolveParticipantToUserId(identifier: string, type: "email" | "username" | "id"): Promise<string | null> {
    const users = await this.searchUsers(identifier, type);

    // For exact matches
    if (type === "email") {
      const exactMatch = users.find(user => user.email?.toLowerCase() === identifier.toLowerCase());
      return exactMatch?.id || null;
    } else if (type === "username") {
      const exactMatch = users.find(user => user.username?.toLowerCase() === identifier.toLowerCase());
      return exactMatch?.id || null;
    } else if (type === "id") {
      const exactMatch = users.find(user => user.id === identifier);
      return exactMatch?.id || null;
    }

    return null;
  },

  // Generate secure password reset token
  generateResetToken(): string {
    const array = new Uint8Array(32);
    crypto.getRandomValues(array);
    return Array.from(array, byte => byte.toString(16).padStart(2, '0')).join('');
  },

  // Verify password reset token
  async verifyPasswordResetToken(token: string): Promise<{ valid: boolean; userId?: string; email?: string; error?: string }> {
    try {
      // Clean token - remove any trailing :number (React dev artifact)
      const cleanToken = token.replace(/:\d+$/, '');


      // Now try the specific token
      const response = await fetch(
        `${supabaseUrl}/rest/v1/password_reset_tokens?token=eq.${encodeURIComponent(cleanToken)}&select=token,email,expires_at,used_at`,
        {
          headers: {
            'apikey': import.meta.env.VITE_SUPABASE_ANON_KEY,
            'Authorization': `Bearer ${import.meta.env.VITE_SUPABASE_ANON_KEY}`,
            'Content-Type': 'application/json'
          }
        }
      );


      if (!response.ok) {
        const errorText = await response.text();
        return { valid: false, error: 'Invalid reset token' };
      }

      const data = await response.json();

      if (!data || data.length === 0) {
        return { valid: false, error: 'Invalid reset token' };
      }

      const tokenData = data[0];

      // Check if token is used or expired
      if (tokenData.used_at) {
        return { valid: false, error: 'Reset token has already been used' };
      }

      if (new Date(tokenData.expires_at) < new Date()) {
        return { valid: false, error: 'Reset token has expired' };
      }

      return { valid: true, userId: undefined, email: tokenData.email };
    } catch (error) {
      console.error('Error verifying reset token:', error);
      return { valid: false, error: 'An error occurred while verifying the token' };
    }
  },

  // Mark token as used
  async markTokenAsUsed(token: string): Promise<boolean> {
    try {
      // Clean token - remove any trailing :number (React dev artifact)
      const cleanToken = token.replace(/:\d+$/, '');

      const { error } = await supabase
        .from('password_reset_tokens')
        .update({ used_at: new Date().toISOString() })
        .eq('token', cleanToken);

      return !error;
    } catch (error) {
      console.error('Error marking token as used:', error);
      return false;
    }
  },
};

// Realtime functionality
export const realtimeHelpers = {
  // Subscribe to messages in a specific chat
  subscribeToChatMessages(chatId: string, callback: (message: MessageWithSender) => void): RealtimeChannel {
    const channel = supabase
      .channel(`chat_messages_${chatId}`)
      .on(
        'postgres_changes',
        {
          event: 'INSERT',
          schema: 'public',
          table: 'messages',
          filter: `chat_id=eq.${chatId}`,
        },
        async (payload: any) => {
          // Fetch the complete message, then resolve sender via profiles
          const { data: message, error } = await supabase
            .from('messages')
            .select("*")
            .eq('id', payload.new.id)
            .single();

          if (!error && message) {
            let sender: any = null;
            if (message.sender_id) {
              const { data: profile } = await supabase
                .from('public_profiles_safe')
                .select("id, display_name, username, avatar_url")
                .eq('id', message.sender_id)
                .single();
              sender = profile || null;
            }
            callback({ ...message, sender } as MessageWithSender);
          }
        }
      )
      .subscribe((status: string) => {
        if (status === 'CHANNEL_ERROR') {
          console.warn('Chat messages realtime subscription failed - realtime may not be enabled on the database');
        }
      });

    return channel;
  },

  // Subscribe to AI summaries for a chat
  subscribeToAISummaries(chatId: string, callback: (summary: AISummary) => void): RealtimeChannel {
    const channel = supabase
      .channel(`ai_summaries_${chatId}`)
      .on(
        'postgres_changes',
        {
          event: 'INSERT',
          schema: 'public',
          table: 'ai_summaries',
          filter: `chat_id=eq.${chatId}`,
        },
        (payload: any) => {
          callback(payload.new);
        }
      )
      .subscribe((status: string) => {
        if (status === 'CHANNEL_ERROR') {
          console.warn('AI summaries realtime subscription failed - realtime may not be enabled on the database');
        }
      });

    return channel;
  },

  // Subscribe to user's chats updates
  subscribeToUserChats(callback: (chat: ChatWithDetails) => void): RealtimeChannel {
    const channel = supabase
      .channel('user_chats')
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'chats',
        },
        (payload: any) => {
          callback(payload.new || payload.old);
        }
      )
      .subscribe((status: string) => {
        if (status === 'CHANNEL_ERROR') {
          console.warn('User chats realtime subscription failed - realtime may not be enabled on the database');
        }
      });

    return channel;
  },

  // Unsubscribe from a channel
  unsubscribe(channel: RealtimeChannel) {
    supabase.removeChannel(channel);
  },

  // Analytics and assistant message helpers

  // Record user analytics interactions
  async recordAnalytics(data: {
    userId: string;
    actionType: 'view' | 'click' | 'download' | 'share' | 'enroll' | 'quiz_attempt';
    contentType: 'summary' | 'quiz' | 'course' | 'video' | 'file' | 'news';
    contentId?: string;
    metadata?: Record<string, any>;
  }) {
    const { userId, actionType, contentType, contentId, metadata } = data;
    const { error } = await supabase.from('analytics').upsert({
      user_id: userId,
      action_type: actionType,
      content_type: contentType,
      content_id: contentId,
      metadata: metadata || {},
    }, { onConflict: undefined, ignoreDuplicates: true });

    if (error) {
      if (error.code === '409' || (error as any)?.status === 409) return;
      console.error('Error recording analytics:', error);
    }
  },

  // Save assistant conversation message
  async saveAssistantMessage(data: {
    userId: string;
    sessionId: string;
    userMessage: string;
    assistantResponse: string;
    responseTimeMs?: number;
    aiModelUsed?: string; // 'gemini', 'fallback', 'error'
    metadata?: Record<string, any>;
  }) {
    const { userId, sessionId, userMessage, assistantResponse, responseTimeMs, aiModelUsed, metadata } = data;
    const { error } = await supabase.from('assistant_messages').insert({
      user_id: userId,
      session_id: sessionId,
      user_message: userMessage,
      assistant_response: assistantResponse,
      response_time_ms: responseTimeMs,
      ai_model_used: aiModelUsed || 'unknown',
      metadata: metadata || {},
    });

    if (error) {
      console.error('Error saving assistant message:', error);
    }
  },


  // Get admin analytics summary (admin only)
  async getAdminAnalyticsSummary() {
    const { data, error } = await supabase
      .rpc('get_admin_analytics_summary');

    if (error) {
      console.error('Error getting admin analytics:', error);
      return null;
    }

    return data;
  },

  // Get assistant messages for a user (admin only or user's own messages)
  async getAssistantMessages(userId?: string, limit = 50) {
    const currentUser = await getCurrentUser();
    if (!currentUser) throw new Error('User not authenticated');

    let query = supabase
      .from('assistant_messages')
      .select("id, user_id, session_id, user_message, assistant_response, created_at")
      .order('created_at', { ascending: false })
      .limit(limit);

    // If userId is provided and user is admin, get messages for that user
    // Otherwise, get current user's messages
    if (userId && currentUser.id !== userId) {
      const meta = currentUser.raw_user_meta_data;
      const isAdmin = meta?.is_admin === true || meta?.role === 'admin' || !!meta?.admin_role;

      if (isAdmin) {
        query = query.eq('user_id', userId);
      } else {
        query = query.eq('user_id', currentUser.id);
      }
    } else {
      query = query.eq('user_id', currentUser.id);
    }

    const { data, error } = await query;
    if (error) throw error;
    return data;
  },

};
