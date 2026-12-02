/**
 * AES-256-GCM helpers for chat content that is encrypted at rest.
 *
 * Envelope stored in the database:
 *   enc.aes256gcm.v1:<base64url( iv(12) || ciphertext || tag(16) )>
 *
 * - a fresh random IV is generated for every message
 * - the 128-bit auth tag is appended by WebCrypto and verified on decrypt,
 *   so a tampered/truncated value or a swapped group context never decodes
 * - `context` is bound as additional authenticated data (AAD): a ciphertext
 *   sealed for one group cannot be replayed inside another
 *
 * The key only ever comes from the CHAT_ENCRYPTION_KEY environment variable
 * (64 hex characters = 32 bytes). Nothing here is hard-coded.
 *
 * Pure module: no Deno/Node APIs, only WebCrypto — runs inside Edge
 * Functions (Deno) and under vitest (Node).
 */

export const CHAT_ENCRYPTION_KEY_ENV = 'CHAT_ENCRYPTION_KEY';

const ENVELOPE_PREFIX = 'enc.aes256gcm.v1:';
const ENVELOPE_PATTERN = /^enc\.aes256gcm\.v1:([A-Za-z0-9_-]+)$/;
const IV_LENGTH = 12;
const TAG_LENGTH = 16;
// IV + tag + at least one byte of plaintext
const MIN_ENVELOPE_BYTES = IV_LENGTH + TAG_LENGTH + 1;
const BASE64URL_ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_';

export class ChatCryptoError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'ChatCryptoError';
  }
}

export interface ChatCipher {
  encrypt(plaintext: string, context: string): Promise<string>;
  decrypt(envelope: string, context: string): Promise<string>;
}

function utf8(text: string): Uint8Array {
  return new TextEncoder().encode(text);
}

function base64Length(byteLength: number): number {
  return Math.ceil((byteLength * 4) / 3);
}

function toBase64Url(bytes: Uint8Array): string {
  let out = '';
  for (let i = 0; i < bytes.length; i += 3) {
    const b0 = bytes[i];
    const b1 = i + 1 < bytes.length ? bytes[i + 1] : 0;
    const b2 = i + 2 < bytes.length ? bytes[i + 2] : 0;
    out += BASE64URL_ALPHABET[b0 >> 2];
    out += BASE64URL_ALPHABET[((b0 & 3) << 4) | (b1 >> 4)];
    out += i + 1 < bytes.length ? BASE64URL_ALPHABET[((b1 & 15) << 2) | (b2 >> 6)] : '';
    out += i + 2 < bytes.length ? BASE64URL_ALPHABET[b2 & 63] : '';
  }
  return out;
}

function fromBase64Url(value: string): Uint8Array {
  if (value.length % 4 === 1) throw new ChatCryptoError('Malformed envelope');
  const bytes = new Uint8Array(Math.floor((value.length * 3) / 4));
  let buffer = 0;
  let bits = 0;
  let index = 0;
  for (const char of value) {
    const digit = BASE64URL_ALPHABET.indexOf(char);
    if (digit === -1) throw new ChatCryptoError('Malformed envelope');
    buffer = (buffer << 6) | digit;
    bits += 6;
    if (bits >= 8) {
      bits -= 8;
      bytes[index++] = (buffer >> bits) & 0xff;
    }
  }
  return bytes;
}

/** Decodes the 64-hex-character CHAT_ENCRYPTION_KEY into 32 raw bytes. */
export function parseChatEncryptionKey(hex: string | null | undefined): Uint8Array {
  if (!hex || !/^[0-9a-fA-F]{64}$/.test(hex)) {
    throw new ChatCryptoError(`${CHAT_ENCRYPTION_KEY_ENV} must be 64 hex characters (32 bytes)`);
  }
  const bytes = new Uint8Array(32);
  for (let i = 0; i < 32; i += 1) {
    bytes[i] = Number.parseInt(hex.slice(i * 2, i * 2 + 2), 16);
  }
  return bytes;
}

/**
 * True when a stored value is a well-formed encrypted envelope.
 * Anything else is treated as legacy plaintext and returned untouched.
 */
export function isEncryptedEnvelope(value: unknown): value is string {
  if (typeof value !== 'string') return false;
  const match = ENVELOPE_PATTERN.exec(value);
  return !!match && match[1].length >= base64Length(MIN_ENVELOPE_BYTES);
}

/** AAD that binds a ciphertext to the group whose message it belongs to. */
export function chatContentContext(groupId: string): string {
  return `community_messages:${groupId}`;
}

export async function createChatCipher(keyBytes: Uint8Array): Promise<ChatCipher> {
  if (keyBytes.byteLength !== 32) {
    throw new ChatCryptoError('AES-256-GCM requires a 32-byte key');
  }
  const key = await crypto.subtle.importKey('raw', keyBytes, { name: 'AES-GCM' }, false, [
    'encrypt',
    'decrypt',
  ]);

  return {
    async encrypt(plaintext: string, context: string): Promise<string> {
      const iv = crypto.getRandomValues(new Uint8Array(IV_LENGTH));
      const sealed = new Uint8Array(
        await crypto.subtle.encrypt(
          { name: 'AES-GCM', iv, additionalData: utf8(context), tagLength: TAG_LENGTH * 8 },
          key,
          utf8(plaintext),
        ),
      );
      const packed = new Uint8Array(IV_LENGTH + sealed.length);
      packed.set(iv, 0);
      packed.set(sealed, IV_LENGTH);
      return ENVELOPE_PREFIX + toBase64Url(packed);
    },

    async decrypt(envelope: string, context: string): Promise<string> {
      const match = ENVELOPE_PATTERN.exec(envelope);
      if (!match) throw new ChatCryptoError('Malformed envelope');
      const packed = fromBase64Url(match[1]);
      if (packed.length < MIN_ENVELOPE_BYTES) throw new ChatCryptoError('Truncated envelope');
      const plain = await crypto.subtle.decrypt(
        {
          name: 'AES-GCM',
          iv: packed.subarray(0, IV_LENGTH),
          additionalData: utf8(context),
          tagLength: TAG_LENGTH * 8,
        },
        key,
        packed.subarray(IV_LENGTH),
      );
      return new TextDecoder('utf-8', { fatal: true }).decode(plain);
    },
  };
}
