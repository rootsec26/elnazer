import { describe, it, expect } from 'vitest'
import {
  ChatCryptoError,
  CHAT_ENCRYPTION_KEY_ENV,
  chatContentContext,
  createChatCipher,
  isEncryptedEnvelope,
  parseChatEncryptionKey,
} from './chatCrypto.ts'

const KEY_A = 'aa'.repeat(32)
const KEY_B = 'bb'.repeat(32)
const GROUP_ID = '11111111-1111-1111-1111-111111111111'

// ---------- parseChatEncryptionKey ----------
describe('parseChatEncryptionKey', () => {
  it('accepts 64 hex characters and returns 32 bytes', () => {
    const bytes = parseChatEncryptionKey(KEY_A)
    expect(bytes.byteLength).toBe(32)
  })

  it('accepts uppercase hex', () => {
    expect(parseChatEncryptionKey(KEY_A.toUpperCase()).byteLength).toBe(32)
  })

  it('rejects wrong lengths and non-hex input', () => {
    expect(() => parseChatEncryptionKey('')).toThrow(CHAT_ENCRYPTION_KEY_ENV)
    expect(() => parseChatEncryptionKey('aa'.repeat(31))).toThrow()
    expect(() => parseChatEncryptionKey('zz'.repeat(32))).toThrow()
    expect(() => parseChatEncryptionKey(null)).toThrow()
    expect(() => parseChatEncryptionKey(undefined)).toThrow()
  })

  it('rejects a key of the wrong byte length at cipher creation', async () => {
    await expect(createChatCipher(new Uint8Array(16))).rejects.toThrow(ChatCryptoError)
  })
})

// ---------- encrypt / decrypt roundtrip ----------
describe('chat cipher roundtrip', () => {
  it('seals and opens Arabic text, emoji and long messages', async () => {
    const cipher = await createChatCipher(parseChatEncryptionKey(KEY_A))
    const context = chatContentContext(GROUP_ID)
    for (const plaintext of [
      'مرحبا يا شباب 👋',
      'hello <script>alert(1)</script> world',
      'x'.repeat(2000),
      'سطر\nجديد ومع "علامات" \'خاصّة\'',
    ]) {
      const envelope = await cipher.encrypt(plaintext, context)
      expect(envelope.startsWith('enc.aes256gcm.v1:')).toBe(true)
      expect(envelope).not.toContain(plaintext)
      expect(await cipher.decrypt(envelope, context)).toBe(plaintext)
    }
  })

  it('uses a fresh IV for every message', async () => {
    const cipher = await createChatCipher(parseChatEncryptionKey(KEY_A))
    const context = chatContentContext(GROUP_ID)
    const first = await cipher.encrypt('same text', context)
    const second = await cipher.encrypt('same text', context)
    expect(first).not.toBe(second)
  })

  it('binds the group id as AAD — a sealed message fails in another context', async () => {
    const cipher = await createChatCipher(parseChatEncryptionKey(KEY_A))
    const envelope = await cipher.encrypt('secret', chatContentContext(GROUP_ID))
    await expect(
      cipher.decrypt(envelope, chatContentContext('22222222-2222-2222-2222-222222222222')),
    ).rejects.toThrow()
  })

  it('rejects tampered payloads (auth tag mismatch)', async () => {
    const cipher = await createChatCipher(parseChatEncryptionKey(KEY_A))
    const context = chatContentContext(GROUP_ID)
    const envelope = await cipher.encrypt('secret', context)
    const flipped = envelope.slice(0, -2) + (envelope.endsWith('AA') ? 'AB' : 'AA')
    await expect(cipher.decrypt(flipped, context)).rejects.toThrow()
  })

  it('fails when decrypted with a different key', async () => {
    const sealed = await createChatCipher(parseChatEncryptionKey(KEY_A))
    const opener = await createChatCipher(parseChatEncryptionKey(KEY_B))
    const envelope = await sealed.encrypt('secret', chatContentContext(GROUP_ID))
    await expect(opener.decrypt(envelope, chatContentContext(GROUP_ID))).rejects.toThrow()
  })

  it('rejects malformed and truncated envelopes', async () => {
    const cipher = await createChatCipher(parseChatEncryptionKey(KEY_A))
    const context = chatContentContext(GROUP_ID)
    await expect(cipher.decrypt('not an envelope', context)).rejects.toThrow(ChatCryptoError)
    await expect(cipher.decrypt('enc.aes256gcm.v1:!!!', context)).rejects.toThrow(ChatCryptoError)
    await expect(cipher.decrypt('enc.aes256gcm.v1:AAAA', context)).rejects.toThrow(ChatCryptoError)
    await expect(cipher.decrypt('enc.aes256gcm.v1:', context)).rejects.toThrow(ChatCryptoError)
  })
})

// ---------- isEncryptedEnvelope ----------
describe('isEncryptedEnvelope', () => {
  it('recognises well-formed envelopes', async () => {
    const cipher = await createChatCipher(parseChatEncryptionKey(KEY_A))
    const envelope = await cipher.encrypt('hi', chatContentContext(GROUP_ID))
    expect(isEncryptedEnvelope(envelope)).toBe(true)
  })

  it('treats legacy plaintext and non-strings as not encrypted', () => {
    expect(isEncryptedEnvelope('hello')).toBe(false)
    expect(isEncryptedEnvelope('enc.aes256gcm.v1:short')).toBe(false)
    expect(isEncryptedEnvelope('')).toBe(false)
    expect(isEncryptedEnvelope(null)).toBe(false)
    expect(isEncryptedEnvelope(42)).toBe(false)
  })

  it('rejects envelopes with invalid base64url characters', () => {
    expect(isEncryptedEnvelope('enc.aes256gcm.v1:' + 'a'.repeat(38) + '+/')).toBe(false)
  })
})

// ---------- chatContentContext ----------
describe('chatContentContext', () => {
  it('is stable and group-specific', () => {
    expect(chatContentContext(GROUP_ID)).toBe(`community_messages:${GROUP_ID}`)
    expect(chatContentContext(GROUP_ID)).toBe(chatContentContext(GROUP_ID))
    expect(chatContentContext('g1')).not.toBe(chatContentContext('g2'))
  })
})
