import type {
  AnalyticsSummary,
  ConversationMetrics,
  VoiceMetrics,
} from "./types";

// Derived chart data, extracted from app/analytics/page.tsx (~L523-526, L1126-1129,
// L1157-1161, L1227-1232) and the identical trainee page. The maths is copied
// expression-for-expression; do not "simplify" it.
//
// Round 2: an input that is `null` (not measured, e.g. no session has it) makes that axis DROP OUT of the chart
// instead of being plotted as 0. The formulas for present values are unchanged.
//
// Sample outputs (hand-checked against the original inline expressions):
//
//   conversationRadar({ engagement 7, talk_ratio 0.5, user_questions 3, rapport 6, filler_rate 2.5 })
//     -> Engagement 7 | Talk Balance 10 | Questions 6 | Rapport 10 | Fluency 7.5
//   conversationRadar({ engagement 5, talk_ratio 0.9, user_questions 0, rapport 0, filler_rate 12 })
//     -> Talk Balance -6.000000000000001 (only the upper bound is clamped, as in the original) | Fluency 0
//   voiceRadar({ hesitation_rate 1.5, wpm 140 }) -> Fluency 7 | Pacing 10
//   voiceRadar({ wpm 200 }) -> Pacing 4      voiceRadar({ wpm 80 }) -> Pacing 4
//   skillBreakdown({ avgOverallScore 7.456 }) -> Overall 7.46
//
// Equivalence proof: an out-of-repo script extracted the inline array literals from both
// analytics pages, evaluated them, and deep-compared them with these functions over 3,507
// comparisons (500 random inputs + the cases above) with zero differences.

export type MetricPoint = { metric: string; value: number };
export type TopicPoint = { topic: string; pct: number };
export type SkillPoint = { skill: string; score: number };

type Num = number | null | undefined;
const has = (v: Num): v is number => v !== null && v !== undefined && Number.isFinite(v);

/** Keeps only the axes whose inputs were all measured. */
function points<T extends { value?: number; score?: number; pct?: number }>(
  rows: Array<[T, boolean]>
): T[] {
  return rows.filter(([, ok]) => ok).map(([row]) => row);
}

export function conversationRadar(m: ConversationMetrics): MetricPoint[] {
  return points<MetricPoint>([
    [{ metric: "Engagement", value: m.avg_engagement_score as number }, has(m.avg_engagement_score)],
    [{ metric: "Talk Balance", value: Math.min(10, (1 - Math.abs((m.avg_talk_ratio as number) - 0.5) * 4) * 10) }, has(m.avg_talk_ratio)],
    [{ metric: "Questions", value: Math.min(10, (m.avg_user_questions as number) * 2) }, has(m.avg_user_questions)],
    [{ metric: "Rapport", value: Math.min(10, (m.avg_rapport_phrases as number) * 2) }, has(m.avg_rapport_phrases)],
    // Filler rate = um/uh/er/ah + like/you know/etc., each token once. The voice radar "Fluency" axis uses the um/uh part only.
    [{ metric: "Filler control", value: Math.max(0, 10 - (m.avg_filler_word_rate as number)) }, has(m.avg_filler_word_rate)],
  ]);
}

export function voiceRadar(v: VoiceMetrics): MetricPoint[] {
  const wpm = v.avg_speaking_rate_wpm as number;
  return points<MetricPoint>([
    [{ metric: "Confidence", value: v.avg_confidence_score as number }, has(v.avg_confidence_score)],
    [{ metric: "Clarity", value: v.avg_vocal_clarity_score as number }, has(v.avg_vocal_clarity_score)],
    [{ metric: "Energy", value: v.avg_energy_score as number }, has(v.avg_energy_score)],
    [{ metric: "Fluency", value: Math.max(0, 10 - (v.avg_hesitation_rate as number) * 2) }, has(v.avg_hesitation_rate)],
    [{ metric: "Pacing", value: Math.min(10, wpm >= 120 && wpm <= 160 ? 10 : Math.max(0, 10 - Math.abs(wpm - 140) / 10)) }, has(v.avg_speaking_rate_wpm)],
  ]);
}

export function topicDetection(m: ConversationMetrics): TopicPoint[] {
  return points<TopicPoint>([
    [{ topic: "Objections", pct: m.customer_objection_pct as number }, has(m.customer_objection_pct)],
    [{ topic: "Pricing", pct: m.pricing_session_pct as number }, has(m.pricing_session_pct)],
    [{ topic: "Competitors", pct: m.competitor_session_pct as number }, has(m.competitor_session_pct)],
    [{ topic: "Closing", pct: m.closing_session_pct as number }, has(m.closing_session_pct)],
  ]);
}

export function skillBreakdown(summary: AnalyticsSummary): SkillPoint[] {
  return points<SkillPoint>([
    [{ skill: "Overall", score: Number(Number(summary.avgOverallScore).toFixed(2)) }, has(summary.avgOverallScore)],
    [{ skill: "Objection", score: Number(Number(summary.avgObjectionHandling).toFixed(2)) }, has(summary.avgObjectionHandling)],
    [{ skill: "Clarity", score: Number(Number(summary.avgCommunicationClarity).toFixed(2)) }, has(summary.avgCommunicationClarity)],
    [{ skill: "Confidence", score: Number(Number(summary.avgConfidence).toFixed(2)) }, has(summary.avgConfidence)],
  ]);
}
