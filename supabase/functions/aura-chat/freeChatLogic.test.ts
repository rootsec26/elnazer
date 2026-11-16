import { describe, it, expect } from 'vitest'
import {
  FREE_SYSTEM_PROMPT, FREE_MAX_MESSAGE_CHARS, FREE_TITLE_MAX,
  FREE_HISTORY_LIMIT, FREE_DAILY_MESSAGE_CAP,
  cleanFreeText, buildConversationTitle, normalizeRenameTitle, buildFreeContents,
} from './freeChatLogic'

// ---------- cleanFreeText ----------
describe('cleanFreeText', () => {
  it('trims whitespace', () => {
    expect(cleanFreeText('  hello  ')).toBe('hello')
  })
  it('strips zero-width and bidi control characters', () => {
    expect(cleanFreeText('he​llo‮world')).toBe('helloworld')
  })
  it('KEEPS angle brackets (code/generics stay intact)', () => {
    expect(cleanFreeText('if a < b then c > d')).toBe('if a < b then c > d')
    expect(cleanFreeText('List<string> and <div>')).toBe('List<string> and <div>')
  })
  it('keeps Arabic and emoji', () => {
    expect(cleanFreeText(' إزيك عامل ايه 😊 ')).toBe('إزيك عامل ايه 😊')
  })
})

// ---------- buildConversationTitle ----------
describe('buildConversationTitle', () => {
  it('uses the raw message when short', () => {
    expect(buildConversationTitle('What is the past perfect?')).toBe('What is the past perfect?')
  })
  it('truncates to FREE_TITLE_MAX chars', () => {
    const long = 'a'.repeat(FREE_TITLE_MAX + 50)
    expect(buildConversationTitle(long)).toBe('a'.repeat(FREE_TITLE_MAX))
    expect(buildConversationTitle(long).length).toBe(FREE_TITLE_MAX)
  })
  it('trims trailing space after truncation', () => {
    const msg = 'word '.repeat(20)
    const title = buildConversationTitle(msg)
    expect(title.length).toBeLessThanOrEqual(FREE_TITLE_MAX)
    expect(title).toBe(title.trimEnd())
  })
  it('cleans invisible chars before titling', () => {
    expect(buildConversationTitle('hi​there')).toBe('hithere')
  })
})

// ---------- normalizeRenameTitle ----------
describe('normalizeRenameTitle', () => {
  it('returns null for non-string or empty', () => {
    expect(normalizeRenameTitle(undefined)).toBeNull()
    expect(normalizeRenameTitle(123)).toBeNull()
    expect(normalizeRenameTitle('   ')).toBeNull()
  })
  it('accepts a normal title', () => {
    expect(normalizeRenameTitle('My chat')).toBe('My chat')
  })
  it('caps length', () => {
    const t = normalizeRenameTitle('x'.repeat(200))
    expect(t!.length).toBeLessThanOrEqual(80)
  })
})

// ---------- buildFreeContents ----------
describe('buildFreeContents', () => {
  it('maps assistant -> model and user -> user', () => {
    const contents = buildFreeContents(
      [
        { role: 'user', content: 'Hi' },
        { role: 'assistant', content: 'Hello!' },
      ],
      'How are you?',
    )
    expect(contents.map(c => c.role)).toEqual(['user', 'model', 'user'])
    expect(contents[2].parts[0].text).toBe('How are you?')
  })
  it('always ends with the current user message', () => {
    const contents = buildFreeContents([], 'first message')
    expect(contents).toHaveLength(1)
    expect(contents[0]).toEqual({ role: 'user', parts: [{ text: 'first message' }] })
  })
  it('drops empty history rows', () => {
    const contents = buildFreeContents(
      [
        { role: 'user', content: '   ' },
        { role: 'assistant', content: 'ok' },
      ] as any,
      'next',
    )
    expect(contents).toHaveLength(2)
    expect(contents[0].role).toBe('model')
  })
  it('preserves order (oldest first)', () => {
    const contents = buildFreeContents(
      [
        { role: 'user', content: 'one' },
        { role: 'assistant', content: 'two' },
        { role: 'user', content: 'three' },
      ],
      'four',
    )
    expect(contents.map(c => c.parts[0].text)).toEqual(['one', 'two', 'three', 'four'])
  })
})

// ---------- constants sanity ----------
describe('free chat constants', () => {
  it('limits are sane', () => {
    expect(FREE_MAX_MESSAGE_CHARS).toBe(4000)
    expect(FREE_HISTORY_LIMIT).toBe(20)
    expect(FREE_DAILY_MESSAGE_CAP).toBe(100)
    expect(FREE_TITLE_MAX).toBe(40)
  })
  it('system prompt covers language mirroring + direct answers + markdown', () => {
    expect(FREE_SYSTEM_PROMPT).toContain('Egyptian Arabic')
    expect(FREE_SYSTEM_PROMPT).toContain('Answer directly')
    expect(FREE_SYSTEM_PROMPT).toContain('Markdown')
    expect(FREE_SYSTEM_PROMPT).toContain('never invent facts')
    expect(FREE_SYSTEM_PROMPT).toContain('masculine self-reference')
  })
})
