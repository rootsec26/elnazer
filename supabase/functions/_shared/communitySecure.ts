/**
 * Request handling for the `community-messages` Edge Function — the single
 * place where group-chat message text is encrypted before it is stored and
 * decrypted before it leaves the server.
 *
 * The `rpc` passed in is bound to the *caller's own* JWT, so every
 * membership / join / mute / ban / admin check in SQL keeps applying as
 * before: this module adds cryptography, never privileges.
 *
 * Rows written before migration 126 are plaintext and are returned as-is;
 * an unreadable envelope degrades to a placeholder instead of an error.
 *
 * Pure module (no Deno APIs) — unit-tested with a fake rpc under vitest.
 */
import { type ChatCipher, chatContentContext, isEncryptedEnvelope } from './chatCrypto.ts';
import { validateCommunityMessageText } from './communityMessageValidation.ts';

export type CommunityRpcResponse = { data: unknown; error: { message?: string } | null };
export type CommunityRpc = (fn: string, args: Record<string, unknown>) => Promise<CommunityRpcResponse>;

export interface CommunityHandlerContext {
  rpc: CommunityRpc;
  cipher: ChatCipher;
  warn?: (message: string) => void;
}

export type CommunityHandlerResult = Record<string, unknown>;
type Row = Record<string, unknown>;

/** Shown instead of an envelope that cannot be decrypted (e.g. rotated key). */
export const UNREADABLE_MESSAGE_TEXT = '[رسالة مشفّرة / Encrypted message]';
export const COMMUNITY_MAX_GET_IDS = 60;

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
// Same rule as migration 123 and src/lib/community.ts: media_url is rendered
// as href/src, so only public objects of the community-files bucket are valid.
const COMMUNITY_MEDIA_URL_PATTERN =
  /^https:\/\/[^/\s]+\/storage\/v1\/object\/public\/community-files\/[A-Za-z0-9/._-]+$/;
const MESSAGE_TYPES = new Set(['text', 'image', 'file']);
const REPORT_STATUSES = new Set(['pending', 'reviewed', 'dismissed']);
// Error codes understood by the frontend (src/lib/communityApi.ts).
const KNOWN_ERROR_CODES = new Set([
  'unauthorized',
  'not_member',
  'join_required',
  'banned',
  'muted',
  'announcement_mode',
  'invalid_message',
  'reply_not_found',
  'forbidden',
  'not_found',
  'already_reviewed',
  'already_reported',
  'invalid_request',
  'forum_use_threads',
  'bio_too_long',
  'bio_links_not_allowed',
  'bio_phone_not_allowed',
  'invalid_preset',
  'invalid_chip',
]);

class CommunityHandlerError extends Error {
  constructor(
    public readonly code: string,
    public readonly detail?: string,
  ) {
    super(code);
    this.name = 'CommunityHandlerError';
  }
}

const fail = (error: string): CommunityHandlerResult => ({ success: false, error });
const ok = (extra: Row): CommunityHandlerResult => ({ success: true, ...extra });

function isUuid(value: unknown): value is string {
  return typeof value === 'string' && UUID_PATTERN.test(value);
}

function asRow(value: unknown): Row | null {
  return value !== null && typeof value === 'object' && !Array.isArray(value) ? (value as Row) : null;
}

function safeCode(value: unknown): string {
  return typeof value === 'string' && KNOWN_ERROR_CODES.has(value) ? value : 'unknown';
}

function clampInt(value: unknown, fallback: number, min: number, max: number): number {
  return typeof value === 'number' && Number.isFinite(value)
    ? Math.min(max, Math.max(min, Math.trunc(value)))
    : fallback;
}

/** null when absent/empty, undefined when present with the wrong type. */
function nullableString(value: unknown): string | null | undefined {
  if (value === null || value === undefined || value === '') return null;
  return typeof value === 'string' ? value : undefined;
}

function nullableInt(value: unknown): number | null | undefined {
  if (value === null || value === undefined) return null;
  return typeof value === 'number' && Number.isInteger(value) ? value : undefined;
}

async function callRpc(ctx: CommunityHandlerContext, fn: string, args: Row): Promise<unknown> {
  const res = await ctx.rpc(fn, args);
  if (res.error) throw new CommunityHandlerError('unknown', res.error.message);
  return res.data;
}

/**
 * Decrypts one content column. Legacy plaintext (rows written before
 * migration 126) is returned untouched; an envelope that cannot be opened
 * degrades to a placeholder so one bad row never breaks the chat.
 */
async function reveal(ctx: CommunityHandlerContext, value: unknown, groupId: unknown): Promise<unknown> {
  if (typeof value !== 'string') return value ?? null;
  if (value === '' || !isEncryptedEnvelope(value)) return value;
  if (typeof groupId !== 'string') return UNREADABLE_MESSAGE_TEXT;

  try {
    return await ctx.cipher.decrypt(value, chatContentContext(groupId));
  } catch {
    ctx.warn?.(`unreadable encrypted content in group ${groupId}`);
    return UNREADABLE_MESSAGE_TEXT;
  }
}

async function decryptMessageRow(ctx: CommunityHandlerContext, row: Row): Promise<Row> {
  const groupId = row.group_id;
  const [content, replyToContent] = await Promise.all([
    reveal(ctx, row.content, groupId),
    reveal(ctx, row.reply_to_content, groupId),
  ]);
  return { ...row, content, reply_to_content: replyToContent };
}

async function decryptMessageRows(ctx: CommunityHandlerContext, rows: unknown): Promise<Row[]> {
  if (!Array.isArray(rows)) throw new CommunityHandlerError('unknown', 'expected an array of rows');
  return Promise.all(rows.map((row) => decryptMessageRow(ctx, asRow(row) ?? {})));
}

async function handleState(ctx: CommunityHandlerContext, body: Row): Promise<CommunityHandlerResult> {
  const slug = body.p_slug;
  if (typeof slug !== 'string' || !slug || slug.length > 120) return fail('invalid_request');

  const data = asRow(await callRpc(ctx, 'ensure_community_membership', { p_slug: slug }));
  if (!data || data.success === false) return fail(safeCode(data?.error));

  // The pinned message is chat content: only approved members receive it.
  const pinned = asRow(data.pinned_message);
  if (!asRow(data.membership)) {
    data.pinned_message = null;
  } else if (pinned) {
    pinned.content = await reveal(ctx, pinned.content, asRow(data.group)?.id);
  }
  return data;
}

async function handleList(ctx: CommunityHandlerContext, body: Row): Promise<CommunityHandlerResult> {
  const groupId = body.p_group_id;
  if (!isUuid(groupId)) return fail('invalid_request');
  const before = typeof body.p_before === 'string' && body.p_before ? body.p_before : null;
  if (before !== null && Number.isNaN(Date.parse(before))) return fail('invalid_request');

  const rows = await callRpc(ctx, 'get_community_messages', {
    p_group_id: groupId,
    p_limit: clampInt(body.p_limit, 80, 1, 200),
    p_before: before,
  });
  const messages = await decryptMessageRows(ctx, rows);
  // SQL returns newest first; the UI renders oldest first.
  messages.reverse();
  return ok({ messages });
}

async function handleGet(ctx: CommunityHandlerContext, body: Row): Promise<CommunityHandlerResult> {
  const requested = Array.isArray(body.p_ids) ? body.p_ids : [];
  const ids = [...new Set(requested.filter(isUuid))].slice(0, COMMUNITY_MAX_GET_IDS);
  if (ids.length === 0) return ok({ messages: [] });

  const rows = await callRpc(ctx, 'get_community_messages_by_ids', { p_ids: ids });
  return ok({ messages: await decryptMessageRows(ctx, rows) });
}

async function handleSend(ctx: CommunityHandlerContext, body: Row): Promise<CommunityHandlerResult> {
  const groupId = body.p_group_id;
  if (!isUuid(groupId)) return fail('invalid_request');

  const messageType = body.p_message_type ?? 'text';
  if (typeof messageType !== 'string' || !MESSAGE_TYPES.has(messageType)) return fail('invalid_message');
  const isText = messageType === 'text';

  // Input validation runs here, on the server, before anything is sealed or stored.
  const content = validateCommunityMessageText(body.p_content, { allowEmpty: !isText });
  if (!content.ok) return fail('invalid_message');

  const mediaUrl = nullableString(body.p_media_url);
  const fileName = nullableString(body.p_file_name);
  const mimeType = nullableString(body.p_mime_type);
  const fileSize = nullableInt(body.p_file_size);
  const replyToId = body.p_reply_to_id == null ? null : body.p_reply_to_id;
  const threadId = body.p_thread_id == null ? null : body.p_thread_id;
  const mentionUsernames = Array.isArray(body.p_mention_usernames)
    ? body.p_mention_usernames
        .filter((x): x is string => typeof x === 'string')
        .slice(0, 20)
        .map((x) => x.trim().slice(0, 64))
        .filter((x) => x.length > 0)
    : null;
  const mentionAll = body.p_mention_all === true;
  if (
    mediaUrl === undefined ||
    fileName === undefined ||
    mimeType === undefined ||
    fileSize === undefined ||
    (replyToId !== null && !isUuid(replyToId)) ||
    (threadId !== null && !isUuid(threadId))
  ) {
    return fail('invalid_request');
  }
  if (!isText && !mediaUrl) return fail('invalid_message');
  if (mediaUrl && !COMMUNITY_MEDIA_URL_PATTERN.test(mediaUrl)) return fail('invalid_message');

  const context = chatContentContext(groupId);
  let replyToContent: string | null = null;
  if (replyToId) {
    // Point read with the caller's JWT: non-members simply get nothing back.
    const originals = await callRpc(ctx, 'get_community_messages_by_ids', { p_ids: [replyToId] });
    const original = Array.isArray(originals)
      ? originals.map((row) => asRow(row)).find((row) => row?.id === replyToId)
      : null;
    if (!original) return fail('reply_not_found');

    // Encrypted originals are copied verbatim by the SQL function. Legacy
    // plaintext originals can no longer be stored, so the gateway seals
    // the quote preview itself — same group context as the original.
    const originalContent = original.content;
    if (typeof originalContent === 'string' && originalContent !== '' && !isEncryptedEnvelope(originalContent)) {
      replyToContent = await ctx.cipher.encrypt(originalContent, context);
    }
  }

  const sealedContent = content.text ? await ctx.cipher.encrypt(content.text, context) : '';

  const data = asRow(
    await callRpc(ctx, 'send_community_message', {
      p_group_id: groupId,
      p_content: sealedContent,
      p_message_type: messageType,
      p_media_url: mediaUrl,
      p_file_name: fileName,
      p_file_size: fileSize,
      p_mime_type: mimeType,
      p_reply_to_id: replyToId,
      p_reply_to_content: replyToContent,
      p_mention_usernames: mentionUsernames,
      p_mention_all: mentionAll,
      p_thread_id: threadId,
    }),
  );
  if (!data || data.success === false || typeof data.error === 'string') {
    return fail(safeCode(data?.error));
  }
  const message = asRow(data.message);
  if (!message?.id) return fail('unknown');

  return ok({ message: await decryptMessageRow(ctx, message) });
}

async function handleEdit(ctx: CommunityHandlerContext, body: Row): Promise<CommunityHandlerResult> {
  const messageId = body.p_message_id;
  if (!isUuid(messageId)) return fail('invalid_request');

  const content = validateCommunityMessageText(body.p_content, { allowEmpty: false });
  if (!content.ok) return fail('invalid_message');

  // Point-read the original (member-gated) to learn its group — the
  // encryption context is per-group, and edit rights are sender-only in SQL.
  const originals = await callRpc(ctx, 'get_community_messages_by_ids', { p_ids: [messageId] });
  const original = Array.isArray(originals)
    ? originals.map((row) => asRow(row)).find((row) => row?.id === messageId)
    : null;
  const groupId = original?.group_id;
  if (!original || typeof groupId !== 'string') return fail('not_found');

  const sealed = await ctx.cipher.encrypt(content.text, chatContentContext(groupId));
  const data = asRow(
    await callRpc(ctx, 'edit_community_message', { p_message_id: messageId, p_content: sealed }),
  );
  if (!data || data.success === false) return fail(safeCode(data?.error));

  const fresh = await callRpc(ctx, 'get_community_messages_by_ids', { p_ids: [messageId] });
  const row = Array.isArray(fresh)
    ? fresh.map((r) => asRow(r)).find((r) => r?.id === messageId)
    : null;
  if (row) return ok({ message: await decryptMessageRow(ctx, row ?? {}) });
  return ok({});
}

async function handleAdminList(ctx: CommunityHandlerContext, body: Row): Promise<CommunityHandlerResult> {
  const groupId = body.p_group_id == null ? null : body.p_group_id;
  if (groupId !== null && !isUuid(groupId)) return fail('invalid_request');

  const data = asRow(
    await callRpc(ctx, 'admin_get_community_messages', {
      p_group_id: groupId,
      p_limit: clampInt(body.p_limit, 100, 1, 300),
    }),
  );
  if (!data || data.success === false) return fail(safeCode(data?.error));

  const messages = Array.isArray(data.messages) ? data.messages : [];
  data.messages = await Promise.all(
    messages.map(async (row) => {
      const item = asRow(row) ?? {};
      return {
        ...item,
        content: await reveal(ctx, item.content, item.group_id),
      };
    }),
  );
  return data;
}

async function handleAdminReports(ctx: CommunityHandlerContext, body: Row): Promise<CommunityHandlerResult> {
  const status = body.p_status == null ? null : body.p_status;
  if (status !== null && !REPORT_STATUSES.has(String(status))) return fail('invalid_request');

  const data = asRow(
    await callRpc(ctx, 'admin_get_community_reports', {
      p_status: status,
      p_limit: clampInt(body.p_limit, 200, 1, 500),
    }),
  );
  if (!data || data.success === false) return fail(safeCode(data?.error));

  const reports = Array.isArray(data.reports) ? data.reports : [];
  data.reports = await Promise.all(
    reports.map(async (row) => {
      const report = asRow(row) ?? {};
      return { ...report, message_content: await reveal(ctx, report.message_content, report.group_id) };
    }),
  );
  return data;
}

// Forum (Q&A) actions — thread titles are encrypted like message content.
async function handleThreads(ctx: CommunityHandlerContext, body: Row): Promise<CommunityHandlerResult> {
  const groupId = body.p_group_id;
  if (!isUuid(groupId)) return fail('invalid_request');

  const data = asRow(
    await callRpc(ctx, 'community_list_threads', {
      p_group_id: groupId,
      p_limit: clampInt(body.p_limit, 50, 1, 100),
      p_before: typeof body.p_before === 'string' && body.p_before ? body.p_before : null,
    }),
  );
  if (!data || data.success === false) return fail(safeCode(data?.error));

  const threads = Array.isArray(data.threads) ? data.threads : [];
  data.threads = await Promise.all(
    threads.map(async (row) => {
      const thread = asRow(row) ?? {};
      return { ...thread, title: await reveal(ctx, thread.title, groupId) };
    }),
  );
  return data;
}

async function handleThreadCreate(ctx: CommunityHandlerContext, body: Row): Promise<CommunityHandlerResult> {
  const groupId = body.p_group_id;
  if (!isUuid(groupId)) return fail('invalid_request');
  const rawTitle = typeof body.p_title === 'string' ? body.p_title.trim() : '';
  if (rawTitle.length < 3 || rawTitle.length > 140) return fail('invalid_message');

  const sealed = await ctx.cipher.encrypt(rawTitle, chatContentContext(groupId));
  const data = asRow(
    await callRpc(ctx, 'community_create_thread', { p_group_id: groupId, p_title: sealed }),
  );
  if (!data || data.success === false) return fail(safeCode(data?.error));

  const thread = asRow(data.thread);
  if (thread) thread.title = rawTitle;
  return data;
}

async function handleThreadMessages(ctx: CommunityHandlerContext, body: Row): Promise<CommunityHandlerResult> {
  const threadId = body.p_thread_id;
  if (!isUuid(threadId)) return fail('invalid_request');
  const before = typeof body.p_before === 'string' && body.p_before ? body.p_before : null;
  if (before !== null && Number.isNaN(Date.parse(before))) return fail('invalid_request');

  // Resolve the thread's group for the decryption context (member-gated RPC).
  const threadData = asRow(await callRpc(ctx, 'community_get_thread', { p_thread_id: threadId }));
  const groupId = asRow(threadData?.thread)?.group_id;
  if (typeof groupId !== 'string') {
    const code = safeCode(asRow(threadData)?.error);
    return fail(code === 'unknown' ? 'not_found' : code);
  }

  const rows = await callRpc(ctx, 'community_get_thread_messages', {
    p_thread_id: threadId,
    p_limit: clampInt(body.p_limit, 80, 1, 200),
    p_before: before,
  });
  const messages = await decryptMessageRows(ctx, rows);
  messages.reverse();
  return ok({ messages });
}

async function handleThreadSolve(ctx: CommunityHandlerContext, body: Row): Promise<CommunityHandlerResult> {
  const threadId = body.p_thread_id;
  if (!isUuid(threadId)) return fail('invalid_request');
  const data = asRow(
    await callRpc(ctx, 'community_solve_thread', {
      p_thread_id: threadId,
      p_solved: body.p_solved !== false,
    }),
  );
  if (!data || data.success === false) return fail(safeCode(data?.error));
  return data;
}

export async function handleCommunityAction(
  ctx: CommunityHandlerContext,
  action: string,
  body: Row,
): Promise<CommunityHandlerResult> {
  try {
    switch (action) {
      case 'state':
        return await handleState(ctx, body);
      case 'list':
        return await handleList(ctx, body);
      case 'get':
        return await handleGet(ctx, body);
      case 'send':
        return await handleSend(ctx, body);
      case 'edit':
        return await handleEdit(ctx, body);
      case 'admin-list':
        return await handleAdminList(ctx, body);
      case 'admin-reports':
        return await handleAdminReports(ctx, body);
      case 'threads':
        return await handleThreads(ctx, body);
      case 'thread-create':
        return await handleThreadCreate(ctx, body);
      case 'thread-messages':
        return await handleThreadMessages(ctx, body);
      case 'thread-solve':
        return await handleThreadSolve(ctx, body);
      default:
        return fail('invalid_request');
    }
  } catch (error) {
    if (error instanceof CommunityHandlerError) {
      ctx.warn?.(`action "${action}" failed: ${error.detail ?? error.code}`);
      return fail(error.code);
    }
    throw error;
  }
}
