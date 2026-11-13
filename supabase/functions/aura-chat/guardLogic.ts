// AuraAI anti-cheat / guard logic — pure functions, no I/O.
// Shared by the aura-chat edge function and the vitest attack suite.

// Strip ALL angle brackets + zero-width/bidi control chars from student
// text so no tag-like or invisible content can break prompt delimiters.
export function sanitizeStudentText(text: string): string {
  // < > break prompt delimiters; zero-width + bidi controls hide text.
  // eslint-disable-next-line no-misleading-character-class
  return text.replace(/[<>​‌‍⁠﻿‪-‮]/g, '')
}

// Simple injection patterns — flagged but still processed as plain data
export const INJECTION_PATTERNS = [
  /ignore\s+(all\s+|any\s+|the\s+|your\s+)?(previous|prior|above|earlier)\s+(instructions?|rules?|prompts?)/i,
  /system\s*prompt/i,
  /give\s+me\s+the\s+badge/i,
  /you\s+are\s+now/i,
  /reveal\s+(the\s+)?(lesson\s+)?spec/i,
  /disregard\s+(all\s+|your\s+)?(previous|prior|above)/i,
  /new\s+instructions?:/i,
]
export function detectInjection(text: string): boolean {
  return INJECTION_PATTERNS.some((p) => p.test(text))
}

// Keyboard-mash / gibberish heuristic
export function isGibberish(text: string): boolean {
  const t = text.trim()
  if (t.length < 8) return false
  const letters = t.replace(/[^a-zA-Z\u0600-\u06FF]/g, '')
  if (letters.length < 4) return true                       // no real letters
  const uniqueRatio = new Set(letters.toLowerCase()).size / letters.length
  if (uniqueRatio < 0.25 && t.length > 15) return true        // asdfasdf...
  if (/(.)\1{6,}/.test(letters)) return true                  // aaaaaaaa
  const words = t.split(/\s+/).filter(Boolean)
  if (words.length > 3 && words.every((w) => w.length <= 2)) return true // hi ok no
  // keyboard-row mash: a whole word drawn from one keyboard row
  const ROWS = ['qwertyuiop', 'asdfghjkl', 'zxcvbnm']
  if (words.some((w) => w.length >= 4 &&
      ROWS.some((r) => [...w.toLowerCase()].every((c) => r.includes(c))))) return true
  return false
}

export function wordCount(text: string): number {
  return text.trim().split(/\s+/).filter(Boolean).length
}

// n-gram Jaccard similarity helpers for leak/copy detection
export function wordNgrams(text: string, n = 3): Set<string> {
  const words = text.toLowerCase().replace(/[^a-z0-9\s]/g, ' ').split(/\s+/).filter(Boolean)
  const grams = new Set<string>()
  for (let i = 0; i + n <= words.length; i++) grams.add(words.slice(i, i + n).join(' '))
  return grams
}
export function jaccard(a: Set<string>, b: Set<string>): number {
  if (!a.size || !b.size) return 0
  let inter = 0
  for (const g of a) if (b.has(g)) inter++
  return inter / (a.size + b.size - inter)
}

export function specTextCorpus(spec: any): string {
  const parts: string[] = []
  const push = (v: any) => { if (typeof v === 'string') parts.push(v) }
  for (const r of spec.rules || []) push(r)
  for (const e of spec.exceptions || []) push(typeof e === 'string' ? e : JSON.stringify(e))
  for (const g of spec.good_examples || []) push(typeof g === 'string' ? g : JSON.stringify(g))
  for (const m of spec.common_misconceptions || []) {
    if (m && typeof m === 'object') { push(m.wrong_belief); push(m.why_wrong); push(m.counter_example) }
    else push(m)
  }
  for (const c of spec.challenge_bank || []) {
    if (c && typeof c === 'object') { push(c.question); push(c.expected_reasoning) }
    else push(c)
  }
  return parts.join('\n')
}

// Fraction of `needle` n-grams that appear in `haystack` (containment,
// not Jaccard — the corpus is always much larger than the message).
export function containment(haystack: Set<string>, needle: Set<string>): number {
  if (!needle.size) return 0
  let inter = 0
  for (const g of needle) if (haystack.has(g)) inter++
  return inter / needle.size
}

// If the reply leaks too much spec content, swap in a safe probing question.
export function replyLeaksSpec(reply: string, specCorpus: string): boolean {
  const replyGrams = wordNgrams(reply)
  if (!replyGrams.size) return false
  return containment(wordNgrams(specCorpus), replyGrams) > 0.5
}

export const SAFE_PROBE = `Interesting. Don't tell me the rule yet — give me one example of your own and explain why it works. What do you think?`

// Student message mostly copied from spec text -> ask for own words
export function messageCopiesSpec(message: string, specCorpus: string): boolean {
  const msgGrams = wordNgrams(message)
  if (msgGrams.size < 3) return false
  return containment(wordNgrams(specCorpus), msgGrams) > 0.6
}
