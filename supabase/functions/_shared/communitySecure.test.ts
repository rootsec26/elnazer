import { describe, it, expect } from 'vitest'
import {
  chatContentContext,
  createChatCipher,
  isEncryptedEnvelope,
  parseChatEncryptionKey,
  type ChatCipher,
} from './chatCrypto.ts'
import { handleCommunityAction, UNREADABLE_MESSAGE_TEXT, type CommunityHandlerContext, type CommunityRpc } from './communitySecure.ts'

const KEY_A = parseChatEncryptionKey('aa'.repeat(32))
const KEY_B = parseChatEncryptionKey('bb'.repeat(32))
const GROUP_ID = '11111111-1111-1111-1111-111111111111'
const MSG_ID = '22222222-2222-2222-2222-222222222222'
const REPLY_ID = '33333333-3333-3333-3333-333333333333'
const CONTEXT = chatContentContext(GROUP_ID)

async function makeCtx(
  handlers: Record<string, (args: Record<string, unknown>) => unknown>,
  cipher?: ChatCipher,
) {
  const calls: Array<{ fn: string; args: Record<string, unknown> }> = []
  const warnings: string[] = []
  const rpc: CommunityRpc = async (fn, args) => {
    calls.push({ fn, args })
    const handler = handlers[fn]
    if (!handler) return { data: null, error: { message: `unexpected rpc: ${fn}` } }
    return { data: handler(args), error: null }
  }
  const resolvedCipher = cipher ?? (await createChatCipher(KEY_A))
  const ctx: CommunityHandlerContext = {
    rpc,
    cipher: resolvedCipher,
    warn: (message) => warnings.push(message),
  }
  return { ctx, calls, warnings }
}

const baseMessage = (overrides: Record<string, unknown> = {}) => ({
  id: MSG_ID,
  group_id: GROUP_ID,
  sender_id: '44444444-4444-4444-4444-444444444444',
  message_type: 'text',
  media_url: null,
  file_name: null,
  file_size: null,
  mime_type: null,
  reply_to_id: null,
  reply_to_content: null,
  is_pinned: false,
  is_deleted: false,
  status: 'sent',
  created_at: '2026-12-02T10:00:00Z',
  updated_at: '2026-12-02T10:00:00Z',
  ...overrides,
})

// ---------- send ----------
describe('send action', () => {
  it('encrypts plaintext input before storage and decrypts the response', async () => {
    let stored: Record<string, unknown> | undefined
    const { ctx, calls } = await makeCtx({
      send_community_message: (args) => {
        stored = args as Record<string, unknown>
        return { success: true, message: baseMessage({ content: args.p_content }) }
      },
    })

    const result = await handleCommunityAction(ctx, 'send', {
      p_group_id: GROUP_ID,
      p_content: '  مرحبا بالجميع 👋  ',
    })

    expect(result.success).toBe(true)
    expect(stored).toBeDefined()
    expect(isEncryptedEnvelope(stored!.p_content)).toBe(true)
    expect(String(stored!.p_content)).not.toContain('مرحبا')
    const message = (result as { message: { content: string } }).message
    expect(message.content).toBe('مرحبا بالجميع 👋')
    expect(calls[0].fn).toBe('send_community_message')
  })

  it('rejects invalid input without touching the database', async () => {
    const cases: Array<Record<string, unknown>> = [
      { p_group_id: GROUP_ID, p_content: '' },
      { p_group_id: GROUP_ID, p_content: '<script>alert(1)</script>' },
      { p_group_id: GROUP_ID, p_content: '<img src=x onerror=alert(1)>' },
      { p_group_id: GROUP_ID, p_content: 'x'.repeat(2001) },
      { p_group_id: GROUP_ID },
      { p_group_id: 'not-a-uuid', p_content: 'hi' },
      { p_group_id: GROUP_ID, p_content: 'hi', p_message_type: 'video' },
    ]
    for (const body of cases) {
      const { ctx, calls } = await makeCtx({})
      const result = await handleCommunityAction(ctx, 'send', body)
      expect(result).toEqual({ success: false, error: expect.stringMatching(/invalid_message|invalid_request/) })
      expect(calls).toHaveLength(0)
    }
  })

  it('rejects media urls outside the community-files bucket', async () => {
    const { ctx, calls } = await makeCtx({})
    for (const mediaUrl of ['https://evil.example/x.png', 'javascript:alert(1)', 'http://x/storage/v1/object/public/community-files/a.png']) {
      const result = await handleCommunityAction(ctx, 'send', {
        p_group_id: GROUP_ID,
        p_content: '',
        p_message_type: 'image',
        p_media_url: mediaUrl,
      })
      expect(result).toEqual({ success: false, error: 'invalid_message' })
    }
    expect(calls).toHaveLength(0)
  })

  it('accepts valid attachment metadata and keeps it untouched', async () => {
    let stored: Record<string, unknown> | undefined
    const { ctx } = await makeCtx({
      send_community_message: (args) => {
        stored = args as Record<string, unknown>
        return {
          success: true,
          message: baseMessage({
            message_type: 'file',
            content: '',
            media_url: args.p_media_url,
            file_name: args.p_file_name,
            file_size: args.p_file_size,
            mime_type: args.p_mime_type,
          }),
        }
      },
    })

    const mediaUrl =
      'https://elnazer.supabase.co/storage/v1/object/public/community-files/user/123_report.pdf'
    const result = await handleCommunityAction(ctx, 'send', {
      p_group_id: GROUP_ID,
      p_content: '',
      p_message_type: 'file',
      p_media_url: mediaUrl,
      p_file_name: 'report.pdf',
      p_file_size: 2048,
      p_mime_type: 'application/pdf',
    })

    expect(result.success).toBe(true)
    expect(stored!.p_media_url).toBe(mediaUrl)
    expect(stored!.p_file_name).toBe('report.pdf')
    expect(stored!.p_content).toBe('')
  })

  it('passes NULL quote preview for encrypted originals (SQL copies verbatim)', async () => {
    const cipher = await createChatCipher(KEY_A)
    const originalEnvelope = await cipher.encrypt('الأصل', CONTEXT)
    let stored: Record<string, unknown> | undefined
    const { ctx } = await makeCtx({
      get_community_messages_by_ids: async () => [baseMessage({ id: REPLY_ID, content: originalEnvelope })],
      // Simulate the SQL function's COALESCE: a NULL preview copies the
      // original row's (encrypted) content verbatim.
      send_community_message: (args) => {
        stored = args as Record<string, unknown>
        return {
          success: true,
          message: baseMessage({
            content: args.p_content,
            reply_to_id: REPLY_ID,
            reply_to_content: args.p_reply_to_content ?? originalEnvelope,
          }),
        }
      },
    })

    const result = await handleCommunityAction(ctx, 'send', {
      p_group_id: GROUP_ID,
      p_content: 'رد',
      p_reply_to_id: REPLY_ID,
    })

    expect(stored!.p_reply_to_content).toBeNull()
    expect((result as { message: { reply_to_content: string } }).message.reply_to_content).toBe('الأصل')
  })

  it('seals a quote preview for legacy plaintext originals', async () => {
    let stored: Record<string, unknown> | undefined
    const { ctx } = await makeCtx({
      get_community_messages_by_ids: () => [baseMessage({ id: REPLY_ID, content: 'نص قديم غير مشفر' })],
      send_community_message: (args) => {
        stored = args as Record<string, unknown>
        return {
          success: true,
          message: baseMessage({
            content: args.p_content,
            reply_to_id: REPLY_ID,
            reply_to_content: args.p_reply_to_content,
          }),
        }
      },
    })

    const result = await handleCommunityAction(ctx, 'send', {
      p_group_id: GROUP_ID,
      p_content: 'رد على القديم',
      p_reply_to_id: REPLY_ID,
    })

    expect(isEncryptedEnvelope(stored!.p_reply_to_content)).toBe(true)
    expect((result as { message: { reply_to_content: string } }).message.reply_to_content).toBe('نص قديم غير مشفر')
  })

  it('maps missing reply targets to reply_not_found', async () => {
    const { ctx } = await makeCtx({
      get_community_messages_by_ids: () => [],
    })
    const result = await handleCommunityAction(ctx, 'send', {
      p_group_id: GROUP_ID,
      p_content: 'رد',
      p_reply_to_id: REPLY_ID,
    })
    expect(result).toEqual({ success: false, error: 'reply_not_found' })
  })

  it('propagates SQL error codes to the caller', async () => {
    const { ctx } = await makeCtx({
      send_community_message: () => ({ success: false, error: 'muted' }),
    })
    const result = await handleCommunityAction(ctx, 'send', { p_group_id: GROUP_ID, p_content: 'hi' })
    expect(result).toEqual({ success: false, error: 'muted' })
  })
})

// ---------- list / get ----------
describe('list and get actions', () => {
  it('decrypts envelopes, passes legacy plaintext through and returns oldest-first', async () => {
    const cipher = await createChatCipher(KEY_A)
    const newest = baseMessage({
      id: MSG_ID,
      content: await cipher.encrypt('الأحدث', CONTEXT),
      created_at: '2026-12-02T11:00:00Z',
    })
    const older = baseMessage({
      id: REPLY_ID,
      content: 'نص قديم كما هو',
      created_at: '2026-12-02T09:00:00Z',
    })
    const { ctx } = await makeCtx({
      get_community_messages: () => [newest, older],
    })

    const result = await handleCommunityAction(ctx, 'list', { p_group_id: GROUP_ID })
    const messages = (result as { messages: Array<{ content: string }> }).messages
    expect(messages.map((m) => m.content)).toEqual(['نص قديم كما هو', 'الأحدث'])
  })

  it('degrades an unreadable envelope to a placeholder instead of crashing', async () => {
    const sealedWithOtherKey = await createChatCipher(KEY_B)
    const { ctx, warnings } = await makeCtx(
      {
        get_community_messages: async () => [
          baseMessage({ content: await sealedWithOtherKey.encrypt('خِلَف', CONTEXT) }),
        ],
      },
      await createChatCipher(KEY_A),
    )

    const result = await handleCommunityAction(ctx, 'list', { p_group_id: GROUP_ID })
    const messages = (result as { messages: Array<{ content: string }> }).messages
    expect(messages[0].content).toBe(UNREADABLE_MESSAGE_TEXT)
    expect(warnings).toHaveLength(1)
    // The warning must never contain message text or key material.
    expect(warnings[0]).not.toContain('خِلَف')
  })

  it('caps and sanitises the id list for point reads', async () => {
    const seen: Array<Record<string, unknown>> = []
    const { ctx } = await makeCtx({
      get_community_messages_by_ids: (args) => {
        seen.push(args)
        return []
      },
    })

    await handleCommunityAction(ctx, 'get', { p_ids: [] })
    expect(seen).toHaveLength(0)

    await handleCommunityAction(ctx, 'get', { p_ids: ['bad-id', MSG_ID, MSG_ID] })
    expect(seen[0].p_ids).toEqual([MSG_ID])

    const many = Array.from({ length: 100 }, (_, i) => `${i % 16}`.repeat(8) + '-1111-1111-1111-111111111111')
    await handleCommunityAction(ctx, 'get', { p_ids: many })
    expect((seen[1].p_ids as string[]).length).toBeLessThanOrEqual(60)
  })
})

// ---------- state ----------
describe('state action', () => {
  it('hides the pinned message from non-members and decrypts it for members', async () => {
    const cipher = await createChatCipher(KEY_A)
    const pinnedEnvelope = await cipher.encrypt('إعلان مثبت', CONTEXT)
    const memberState = {
      success: true,
      group: { id: GROUP_ID, slug: 'al-nazir' },
      membership: { role: 'member' },
      pinned_message: { id: MSG_ID, content: pinnedEnvelope, created_at: '2026-12-02T10:00:00Z' },
    }
    const { ctx } = await makeCtx({ ensure_community_membership: () => memberState })

    const memberResult = await handleCommunityAction(ctx, 'state', { p_slug: 'al-nazir' })
    expect((memberResult as { pinned_message: { content: string } }).pinned_message.content).toBe('إعلان مثبت')

    const nonMemberState = { ...memberState, membership: null }
    const { ctx: ctx2 } = await makeCtx({ ensure_community_membership: () => nonMemberState })
    const nonMemberResult = await handleCommunityAction(ctx2, 'state', { p_slug: 'al-nazir' })
    expect((nonMemberResult as { pinned_message: unknown }).pinned_message).toBeNull()
  })

  it('rejects an invalid slug', async () => {
    const { ctx } = await makeCtx({})
    expect(await handleCommunityAction(ctx, 'state', { p_slug: '' })).toEqual({
      success: false,
      error: 'invalid_request',
    })
  })
})

// ---------- admin actions ----------
describe('admin actions', () => {
  it('decrypts admin message listings including soft-deleted messages', async () => {
    const cipher = await createChatCipher(KEY_A)
    const { ctx } = await makeCtx({
      admin_get_community_messages: async () => ({
        success: true,
        messages: [
          { id: MSG_ID, group_id: GROUP_ID, content: await cipher.encrypt('ظاهر للمشرف', CONTEXT), is_deleted: false },
          { id: REPLY_ID, group_id: GROUP_ID, content: await cipher.encrypt('محذوفة لكن ظاهرة للمشرف', CONTEXT), is_deleted: true },
        ],
      }),
    })

    const result = await handleCommunityAction(ctx, 'admin-list', { p_group_id: null })
    const messages = (result as { messages: Array<{ content: string }> }).messages
    expect(messages[0].content).toBe('ظاهر للمشرف')
    expect(messages[1].content).toBe('محذوفة لكن ظاهرة للمشرف')
  })

  it('decrypts the message quote inside reports', async () => {
    const cipher = await createChatCipher(KEY_A)
    const { ctx } = await makeCtx({
      admin_get_community_reports: async () => ({
        success: true,
        reports: [
          { id: MSG_ID, group_id: GROUP_ID, message_content: await cipher.encrypt('محتوى البلاغ', CONTEXT) },
        ],
      }),
    })

    const result = await handleCommunityAction(ctx, 'admin-reports', { p_status: 'pending' })
    const reports = (result as { reports: Array<{ message_content: string }> }).reports
    expect(reports[0].message_content).toBe('محتوى البلاغ')
  })
})

// ---------- plumbing ----------
describe('handler plumbing', () => {
  it('maps unknown actions to invalid_request', async () => {
    const { ctx } = await makeCtx({})
    expect(await handleCommunityAction(ctx, 'nope', {})).toEqual({ success: false, error: 'invalid_request' })
  })

  it('rethrows unexpected rpc failures to the HTTP boundary', async () => {
    const { ctx } = await makeCtx({
      get_community_messages: () => {
        throw new Error('db down')
      },
    })
    await expect(
      handleCommunityAction(ctx, 'list', { p_group_id: GROUP_ID }),
    ).rejects.toThrow('db down')
  })
})
