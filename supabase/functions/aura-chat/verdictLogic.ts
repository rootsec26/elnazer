// AuraAI verdict — PURE logic module.
// No Deno/Supabase/browser imports: safe to unit-test with vitest and to
// import from the edge function. The AI NEVER decides the badge — every
// award decision here is computed in code.

export interface VerdictScores {
  accuracy: number;
  simplicity: number;
  defense: number;
  examples: number;
  language_quality: number;
}

export const SCORE_KEYS = ['accuracy', 'simplicity', 'defense', 'examples', 'language_quality'] as const;

export const SCORE_WEIGHTS: Record<keyof VerdictScores, number> = {
  accuracy: 0.35,
  simplicity: 0.20,
  defense: 0.20,
  examples: 0.15,
  language_quality: 0.10,
};

export interface VerdictClaim {
  text: string;
  status: 'correct' | 'partially_correct' | 'wrong' | 'missing_key_concept' | string;
  related_rule: string;
  severity: 'minor' | 'major' | 'critical' | string;
}

// One entry per assistant turn's analysis, ordered OLDEST -> NEWEST.
export interface TurnAnalysisLike {
  claims?: VerdictClaim[];
}

export interface BadgeDecision {
  awarded: boolean;
  reasons: string[];
}

export const BADGE_THRESHOLDS = {
  overall: 80,
  accuracy: 75,
  minRounds: 3,
  minWords: 60,
} as const;

export function clampScore(n: unknown): number {
  const v = typeof n === 'number' && Number.isFinite(n) ? Math.round(n) : 0;
  return Math.max(0, Math.min(100, v));
}

// overall = 0.35*accuracy + 0.20*simplicity + 0.20*defense
//         + 0.15*examples + 0.10*language_quality   (all 0-100)
export function computeOverall(scores: VerdictScores): number {
  const raw =
    scores.accuracy * SCORE_WEIGHTS.accuracy +
    scores.simplicity * SCORE_WEIGHTS.simplicity +
    scores.defense * SCORE_WEIGHTS.defense +
    scores.examples * SCORE_WEIGHTS.examples +
    scores.language_quality * SCORE_WEIGHTS.language_quality;
  return Math.round(raw * 10) / 10;
}

// A claim with status 'wrong' AND severity 'critical' is UNRESOLVED unless
// a LATER turn (strictly later analysis row) contains a claim with the same
// related_rule and status 'correct'. Claims inside the same turn do NOT
// resolve each other.
export function computeUnresolvedCritical(analyses: TurnAnalysisLike[]): VerdictClaim[] {
  const unresolved: VerdictClaim[] = [];
  for (let i = 0; i < analyses.length; i++) {
    const claims = analyses[i]?.claims || [];
    for (const claim of claims) {
      if (claim.status !== 'wrong' || claim.severity !== 'critical') continue;
      const rule = claim.related_rule;
      let resolved = false;
      for (let j = i + 1; j < analyses.length && !resolved; j++) {
        for (const later of analyses[j]?.claims || []) {
          if (later.related_rule === rule && later.status === 'correct') {
            resolved = true;
            break;
          }
        }
      }
      if (!resolved) unresolved.push(claim);
    }
  }
  return unresolved;
}

// The badge decision. Pure function — inputs only, no I/O.
// reasons are stable machine codes the UI maps to plain language.
export function decideBadge(
  scores: VerdictScores,
  unresolvedCritical: VerdictClaim[],
  roundsSurvived: number,
  wordCount: number,
): BadgeDecision {
  const reasons: string[] = [];
  const overall = computeOverall(scores);

  if (overall < BADGE_THRESHOLDS.overall) reasons.push('overall_below_80');
  if (scores.accuracy < BADGE_THRESHOLDS.accuracy) reasons.push('accuracy_below_75');
  if (unresolvedCritical.length > 0) reasons.push('unresolved_critical');
  if (roundsSurvived < BADGE_THRESHOLDS.minRounds) reasons.push('insufficient_rounds');
  if (wordCount < BADGE_THRESHOLDS.minWords) reasons.push('insufficient_words');

  return { awarded: reasons.length === 0, reasons };
}

// ---------- verdict Gemini output validation ----------

export interface VerdictFeedback {
  scores: VerdictScores;
  strengths: string[];
  gaps: string[];
  model_explanation: string;
  improvement_plan: string[];
}

const VERDICT_CLAIM_STATUSES = new Set(['correct', 'partially_correct', 'wrong', 'missing_key_concept']);
const VERDICT_SEVERITIES = new Set(['minor', 'major', 'critical']);

// Validate + clamp the model's verdict JSON. Returns null on any structural
// failure (caller retries once, then returns a retryable error).
export function validateVerdictJson(raw: string): VerdictFeedback | null {
  let parsed: any;
  try { parsed = JSON.parse(raw); } catch { return null; }
  if (!parsed || typeof parsed !== 'object') return null;

  const s = parsed.scores;
  if (!s || typeof s !== 'object') return null;
  const scores = {} as VerdictScores;
  for (const k of SCORE_KEYS) {
    if (typeof s[k] !== 'number' || !Number.isFinite(s[k])) return null;
    scores[k] = clampScore(s[k]);
  }

  const strArr = (v: any): string[] | null =>
    Array.isArray(v) && v.every((x) => typeof x === 'string') ? v : null;

  const strengths = strArr(parsed.strengths);
  const gaps = strArr(parsed.gaps);
  const improvement_plan = strArr(parsed.improvement_plan);
  if (!strengths || !gaps || !improvement_plan) return null;
  if (typeof parsed.model_explanation !== 'string' || !parsed.model_explanation.trim()) return null;

  return {
    scores,
    strengths,
    gaps,
    model_explanation: parsed.model_explanation.trim(),
    improvement_plan,
  };
}

// Re-exported so the edge function and tests share the enum sets.
export { VERDICT_CLAIM_STATUSES, VERDICT_SEVERITIES };
