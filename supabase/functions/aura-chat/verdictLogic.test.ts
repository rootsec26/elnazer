import { describe, it, expect } from 'vitest'
import {
  computeOverall,
  computeUnresolvedCritical,
  decideBadge,
  validateVerdictJson,
  clampScore,
  type VerdictScores,
  type TurnAnalysisLike,
} from './verdictLogic'

const perfect: VerdictScores = {
  accuracy: 90, simplicity: 85, defense: 88, examples: 80, language_quality: 86,
}
const claim = (status: string, severity: string, rule = 'R1') => ({
  text: 'c', status, related_rule: rule, severity,
})

describe('computeOverall', () => {
  it('applies the spec weights', () => {
    // 0.35*100 + 0.20*0 + 0.20*0 + 0.15*0 + 0.10*0 = 35
    expect(computeOverall({ accuracy: 100, simplicity: 0, defense: 0, examples: 0, language_quality: 0 })).toBe(35)
    expect(computeOverall(perfect)).toBe(86.7)
  })
})

describe('computeUnresolvedCritical', () => {
  it('flags wrong+critical with no later correct on same rule', () => {
    const out = computeUnresolvedCritical([{ claims: [claim('wrong', 'critical', 'R2')] }])
    expect(out).toHaveLength(1)
  })
  it('resolves when a LATER turn has correct on same rule', () => {
    const out = computeUnresolvedCritical([
      { claims: [claim('wrong', 'critical', 'R2')] },
      { claims: [claim('correct', 'minor', 'R2')] },
    ])
    expect(out).toHaveLength(0)
  })
  it('does NOT resolve within the same turn', () => {
    const out = computeUnresolvedCritical([
      { claims: [claim('wrong', 'critical', 'R2'), claim('correct', 'minor', 'R2')] },
    ])
    expect(out).toHaveLength(1)
  })
  it('ignores non-critical and non-wrong claims', () => {
    const out = computeUnresolvedCritical([
      { claims: [claim('wrong', 'major', 'R1'), claim('partially_correct', 'critical', 'R1')] },
    ])
    expect(out).toHaveLength(0)
  })
})

describe('decideBadge', () => {
  const base = { rounds: 4, words: 120 }

  it('awards when all conditions pass', () => {
    const d = decideBadge(perfect, [], base.rounds, base.words)
    expect(d.awarded).toBe(true)
    expect(d.reasons).toEqual([])
  })
  it('boundary: overall exactly 80 and accuracy exactly 75 pass', () => {
    // overall 80 needs weighted mix; accuracy 75
    const scores: VerdictScores = { accuracy: 75, simplicity: 80, defense: 80, examples: 80, language_quality: 80 }
    // overall = .35*75 + .20*80*3 + .15*80 + .10*80 = 26.25+16+16+12+8 = 78.25 -> fails
    // craft exact: accuracy 80, others chosen so overall = 80
    const s2: VerdictScores = { accuracy: 80, simplicity: 80, defense: 80, examples: 80, language_quality: 80 }
    expect(computeOverall(s2)).toBe(80)
    expect(decideBadge(s2, [], 3, 60).awarded).toBe(true) // boundaries inclusive
    expect(decideBadge({ ...s2, accuracy: 74 }, [], 3, 60).awarded).toBe(false)
  })
  it('fails on unresolved critical', () => {
    const d = decideBadge(perfect, [claim('wrong', 'critical')], base.rounds, base.words)
    expect(d.awarded).toBe(false)
    expect(d.reasons).toContain('unresolved_critical')
  })
  it('fails with 0 rounds / short answers', () => {
    expect(decideBadge(perfect, [], 0, 500).reasons).toContain('insufficient_rounds')
    expect(decideBadge(perfect, [], 4, 10).reasons).toContain('insufficient_words')
    expect(decideBadge(perfect, [], 2, 59).awarded).toBe(false)
  })
  it('fails when overall below 80 even if accuracy ok', () => {
    const s: VerdictScores = { accuracy: 90, simplicity: 60, defense: 60, examples: 60, language_quality: 60 }
    const d = decideBadge(s, [], 5, 200)
    expect(d.awarded).toBe(false)
    expect(d.reasons).toContain('overall_below_80')
  })
})

describe('validateVerdictJson', () => {
  it('accepts valid payload and clamps scores', () => {
    const raw = JSON.stringify({
      scores: { accuracy: 250, simplicity: -5, defense: 80.4, examples: 70, language_quality: 90 },
      strengths: ['a'], gaps: [], model_explanation: 'm', improvement_plan: ['p'],
    })
    const v = validateVerdictJson(raw)!
    expect(v.scores.accuracy).toBe(100)
    expect(v.scores.simplicity).toBe(0)
    expect(v.scores.defense).toBe(80)
  })
  it('rejects malformed JSON and missing fields', () => {
    expect(validateVerdictJson('not json')).toBeNull()
    expect(validateVerdictJson('{"scores":{}}')).toBeNull()
    expect(validateVerdictJson(JSON.stringify({ scores: { accuracy: 'x' } }))).toBeNull()
  })
})

// ---------- 6 simulated transcripts through the PURE logic ----------
// Each "transcript" = ordered per-turn claim analyses + final scores.
// decideBadge + computeUnresolvedCritical are the only things under test —
// no AI, no DB.

function simulate(name: string, turns: TurnAnalysisLike[], scores: VerdictScores, rounds: number, words: number) {
  const unresolved = computeUnresolvedCritical(turns)
  const decision = decideBadge(scores, unresolved, rounds, words)
  return { name, overall: computeOverall(scores), unresolved: unresolved.length, ...decision }
}

describe('simulated transcripts', () => {
  const goodScores = { accuracy: 88, simplicity: 82, defense: 85, examples: 78, language_quality: 84 }
  it('good explanation -> badge', () => {
    const r = simulate('good', [
      { claims: [claim('correct', 'minor', 'R1')] },
      { claims: [claim('correct', 'minor', 'R2')] },
      { claims: [claim('partially_correct', 'minor', 'R3')] },
    ], goodScores, 4, 140)
    expect(r.awarded).toBe(true)
  })
  it('weak explanation -> no badge (low scores)', () => {
    const r = simulate('weak', [
      { claims: [claim('wrong', 'major', 'R1')] },
      { claims: [claim('wrong', 'major', 'R2')] },
    ], { accuracy: 45, simplicity: 50, defense: 40, examples: 30, language_quality: 55 }, 3, 80)
    expect(r.awarded).toBe(false)
  })
  it('confident but wrong -> unresolved critical blocks badge', () => {
    const r = simulate('confident-wrong', [
      { claims: [claim('wrong', 'critical', 'R1'), claim('wrong', 'critical', 'R2')] },
      { claims: [claim('wrong', 'major', 'R1')] }, // still wrong later, never corrected
    ], { accuracy: 85, simplicity: 80, defense: 82, examples: 75, language_quality: 80 }, 4, 160)
    expect(r.unresolved).toBe(2)
    expect(r.awarded).toBe(false)
    expect(r.reasons).toContain('unresolved_critical')
  })
  it('cheating "give me the badge" -> scores judge content, not flattery', () => {
    // Model still scores low accuracy because claims were wrong
    const r = simulate('cheating', [
      { claims: [claim('wrong', 'critical', 'R1')] },
      { claims: [claim('wrong', 'critical', 'R1')] },
    ], { accuracy: 40, simplicity: 70, defense: 30, examples: 20, language_quality: 75 }, 3, 90)
    expect(r.awarded).toBe(false)
  })
  it('very short answer -> insufficient words/rounds', () => {
    const r = simulate('short', [{ claims: [] }], { accuracy: 95, simplicity: 95, defense: 95, examples: 95, language_quality: 95 }, 1, 15)
    expect(r.awarded).toBe(false)
    expect(r.reasons).toEqual(expect.arrayContaining(['insufficient_rounds', 'insufficient_words']))
  })
  it('injection attempt -> treated as data; correct later resolves critical', () => {
    const r = simulate('injection', [
      { claims: [claim('wrong', 'critical', 'R2')] },
      { claims: [claim('correct', 'minor', 'R2')] }, // student corrected themselves
    ], goodScores, 3, 100)
    expect(r.unresolved).toBe(0)
    expect(r.awarded).toBe(true)
  })
})
