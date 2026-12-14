/**
 * Conversation Intelligence Metrics Engine
 *
 * Computes deterministic, programmatic metrics from call transcripts and
 * timing data.  No LLM calls – everything is regex / string-match / arithmetic.
 *
 * All public functions accept plain JS objects and return plain JS objects so
 * the module stays stateless and easy to test.
 */

'use strict';

// ── Regex dictionaries ──────────────────────────────────────────────────────

// Hesitation sounds (um, uh, er, ah, hmm). Read from the TEXT of the transcript (Deepgram runs with filler_words=true,
// so these tokens are present in its transcript text; word-level data is only used for timing).
const HESITATION_REGEX = /\b(um|uh|uhh|umm|hmm|hm|er|erm|ah|ahh)\b/gi;

// Discourse fillers (words that pad speech). Hesitation sounds are matched by HESITATION_REGEX above, never here, so
// every disfluency token is counted exactly once: filler_word_count = hesitation sounds + discourse fillers.
const FILLER_WORDS = /\b(like|you know|i mean|basically|actually|literally|sort of|kind of|okay so|so yeah)\b/gi;

// "like" / "kind of" / "sort of" are only fillers when they are not doing real grammatical work.
const LIKE_PREV_EXCLUDE = new Set([
  'i', 'we', 'you', 'they', 'would', 'do', "don't", 'does', "doesn't", 'did', "didn't", 'really', 'also', 'just',
  'looks', 'look', 'looked', 'feels', 'feel', 'felt', 'sounds', 'sound', 'seems', 'seem', 'something', 'anything',
  'nothing', 'everything', 'someone', 'anyone', 'more', 'much', 'such', 'very', 'quite', 'exactly', 'things', 'people',
]);
const LIKE_NEXT_EXCLUDE = new Set([
  'to', 'this', 'that', 'the', 'a', 'an', 'it', 'me', 'him', 'her', 'us', 'them', 'you', 'my', 'your', 'our', 'their',
  'those', 'these', 'how', 'what', 'i', 'we', 'they', 'he', 'she',
]);
const KIND_PREV_EXCLUDE = new Set([
  'what', 'which', 'this', 'that', 'these', 'those', 'a', 'an', 'any', 'some', 'every', 'no', 'the', 'same', 'another',
  'different', 'other', 'whatever', 'one', 'all', 'of',
]);

// ── Question detection ──────────────────────────────────────────────────────
// Speech-to-text punctuation is unreliable ("?" is often missing), so a question is also recognised from its shape:
// an auxiliary verb followed by a subject ("do you …", "would they …"), or a wh-word that opens the clause.
// Counted per QUESTION (clause), not per turn.
const AUX = '(?:do|does|did|can|could|would|will|shall|should|have|has|had|may|might|is|are|was|were|am)';
const SUBJECT = '(?:you|your|we|they|it|he|she|i|there|that|this|these|those|the|a|an|my|our|anyone|anybody|someone)';
const AUX_INVERSION = new RegExp(`^${AUX}\\s+${SUBJECT}\\b`, 'i');
const WH_OPENER = /^(?:what|why|how)\b/i;
const WH_RELATIVE_SAFE = new RegExp(`^(?:when|where|who|whom|whose|which)\\s+${AUX}\\b`, 'i');
const ABOUT_QUESTION = /^(?:what|how) about\b/i;
// Leading discourse markers that hide the real start of a sentence ("Uh, so do you…").
const LEADING_MARKERS = /^(?:(?:uh+|um+|umm|er+m?|ah+|hmm+|hm+|so|and|but|well|okay|ok|yeah|yes|now|then|alright|right|please|like)\b[\s,.\-]*)+/i;
const CLAUSE_SPLIT = /[,;:]\s+|\s+(?:and|so|but|because)\s+/i;

const OBJECTION_KEYWORDS = /\b(too expensive|too costly|can't afford|budget|out of budget|over budget|not worth|not interested|no need|don't need|already have|competitor|cheaper|better option|think about it|not sure|need to discuss|talk to my|check with|come back later|not the right time|not a priority|too risky|concerned about)\b/i;

const PRICING_KEYWORDS = /\b(price|pricing|cost|costs|discount|discounts|deal|fee|fees|rate|rates|quote|budget|investment|pay|payment|affordable|economical|value|roi|return on investment|money|dollar|dollars|subscription|plan|tier|package)\b/i;

const COMPETITOR_KEYWORDS = /\b(competitor|competitors|competition|alternative|alternatives|other vendor|other vendors|other option|other options|another provider|another company|switch|switching|salesforce|hubspot|zoho|pipedrive|microsoft|oracle|sap|zendesk|freshworks|outreach|gong|chorus)\b/i;

const CLOSING_KEYWORDS = /\b(sign up|sign on|get started|move forward|next step|next steps|close the deal|close deal|let's do it|i'm in|let's go|start today|agreement|contract|proposal|onboard|implement|purchase|buy|order)\b/i;

const RAPPORT_KEYWORDS = /\b(thank you|thanks|appreciate|great question|good point|i understand|absolutely|of course|happy to|glad to|pleasure|nice to|wonderful|fantastic|excellent|i hear you|makes sense|fair enough)\b/i;

// ── Helper utilities ────────────────────────────────────────────────────────

function wordCount(text) {
  if (!text) return 0;
  return text.trim().split(/\s+/).filter(Boolean).length;
}

function countMatches(text, regex) {
  if (!text) return 0;
  const matches = text.match(regex);
  return matches ? matches.length : 0;
}

/** Number of hesitation sounds (um, uh, er, hmm …) in `text`. */
function countHesitations(text) {
  return countMatches(text, HESITATION_REGEX);
}

/** The word just before / just after a match, lower-cased (apostrophes kept), plus whether punctuation sets it off. */
function neighbours(text, index, length) {
  const before = text.slice(0, index);
  const after = text.slice(index + length);
  const prev = (before.match(/([A-Za-z']+)\W*$/) || [])[1];
  const next = (after.match(/^\W*([A-Za-z']+)/) || [])[1];
  return {
    prev: prev ? prev.toLowerCase() : '',
    next: next ? next.toLowerCase() : '',
    setOff: /[,.;:?!]\s*$/.test(before) || /^\s*[,.;:?!]/.test(after),
  };
}

/** Number of discourse fillers (like, you know, I mean, basically, …) in `text`; see the guards above. */
function countDiscourseFillers(text) {
  if (!text) return 0;
  let count = 0;
  for (const match of text.matchAll(FILLER_WORDS)) {
    const word = match[0].toLowerCase();
    if (word === 'like' || word === 'kind of' || word === 'sort of') {
      const { prev, next, setOff } = neighbours(text, match.index, match[0].length);
      if (!setOff) {
        if (word === 'like' && (LIKE_PREV_EXCLUDE.has(prev) || prev.endsWith("'d") || LIKE_NEXT_EXCLUDE.has(next))) continue;
        if (word !== 'like' && KIND_PREV_EXCLUDE.has(prev)) continue;
      }
    }
    count += 1;
  }
  return count;
}

function isQuestionClause(clause, isFirst) {
  const trimmed = clause.trim();
  if (!trimmed) return false;
  if (isFirst) {
    const bare = trimmed.replace(LEADING_MARKERS, '');
    return (
      AUX_INVERSION.test(bare) ||
      WH_OPENER.test(bare) ||
      WH_RELATIVE_SAFE.test(bare) ||
      ABOUT_QUESTION.test(bare)
    );
  }
  const bare = trimmed.replace(LEADING_MARKERS, '');
  return AUX_INVERSION.test(bare) || ABOUT_QUESTION.test(bare) || /^(?:what|how|why)\s+(?:do|does|did|is|are|would|can|could|will)\b/i.test(bare);
}

/**
 * Number of questions in `text` (not the number of turns containing one). A sentence ending in "?" counts at least
 * once; otherwise each clause that has the shape of a question counts once.
 */
function countQuestions(text) {
  if (!text) return 0;
  let total = 0;
  for (const sentence of text.split(/(?<=[.!?])\s+/).map((part) => part.trim()).filter(Boolean)) {
    const clauses = sentence.replace(/[?!.]+$/, '').split(CLAUSE_SPLIT);
    let found = 0;
    clauses.forEach((clause, index) => {
      if (isQuestionClause(clause, index === 0)) found += 1;
    });
    if (found === 0 && sentence.endsWith('?')) found = 1;
    total += found;
  }
  return total;
}

function extractSentences(text) {
  if (!text) return [];
  return text
    .split(/(?<=[.!?])\s+/)
    .map((s) => s.trim())
    .filter(Boolean);
}

// ── Core metric computations ────────────────────────────────────────────────

/**
 * Compute all conversation intelligence metrics.
 *
 * @param {Object} params
 * @param {Array<{role: string, content: string}>} params.conversation  – full conversation array (includes system message at index 0)
 * @param {number} params.callDurationMs – total call duration in milliseconds
 * @param {number} params.interruptionCount – number of barge-in interruptions detected
 * @param {Array<{role: string, timestamp: number}>} params.turnTimestamps – per-turn timing (role + epoch ms)
 * @returns {Object} conversation_metrics
 */
function computeMetrics({ conversation, callDurationMs, interruptionCount, turnTimestamps }) {
  // Filter out the system prompt; work only with actual dialogue turns.
  const turns = (conversation || []).filter((msg) => msg.role !== 'system');

  const userTurns = turns.filter((t) => t.role === 'user');
  const assistantTurns = turns.filter((t) => t.role === 'assistant');

  // ── Talk Ratio ────────────────────────────────────────────────
  const userWords = userTurns.reduce((sum, t) => sum + wordCount(t.content), 0);
  const assistantWords = assistantTurns.reduce((sum, t) => sum + wordCount(t.content), 0);
  const totalWords = userWords + assistantWords;
  const talkRatio = totalWords > 0 ? Number((userWords / totalWords).toFixed(3)) : 0;

  // ── Question Metrics ──────────────────────────────────────────
  const userQuestions = userTurns.reduce((sum, t) => sum + countQuestions(t.content), 0);
  const assistantQuestions = assistantTurns.reduce((sum, t) => sum + countQuestions(t.content), 0);

  // ── Filler Words ──────────────────────────────────────────────
  const userText = userTurns.map((t) => t.content).join(' ');
  // Every disfluency token is counted exactly once: hesitation sounds (um/uh/er/ah/hmm) + discourse fillers
  // (like, you know, I mean, …). The two parts are also returned so the UI can show the split.
  const hesitationSoundCount = countHesitations(userText);
  const discourseFillerCount = countDiscourseFillers(userText);
  const fillerWordCount = hesitationSoundCount + discourseFillerCount;
  const fillerWordRate = userWords > 0 ? Number((fillerWordCount / userWords * 100).toFixed(1)) : 0;
  const disfluencyRate = fillerWordRate; // the engagement score is penalised by the same combined rate

  // ── Turn Length Distribution (user only) ──────────────────────
  const userTurnLengths = userTurns.map((t) => wordCount(t.content));
  const avgTurnLength = userTurnLengths.length > 0
    ? Number((userTurnLengths.reduce((a, b) => a + b, 0) / userTurnLengths.length).toFixed(1))
    : 0;
  const longestMonologue = userTurnLengths.length > 0 ? Math.max(...userTurnLengths) : 0;

  // ── Topic Detection (across ALL user turns) ───────────────────
  const objectionDetected = OBJECTION_KEYWORDS.test(userText);
  const pricingDiscussed = PRICING_KEYWORDS.test(userText);
  const competitorMentioned = COMPETITOR_KEYWORDS.test(userText);
  const closingAttempted = CLOSING_KEYWORDS.test(userText);
  const rapportPhrases = countMatches(userText, RAPPORT_KEYWORDS);

  // Also check assistant turns for topics the *customer* raised
  const customerText = assistantTurns.map((t) => t.content).join(' ');
  const customerObjections = OBJECTION_KEYWORDS.test(customerText);
  const customerPricingRaised = PRICING_KEYWORDS.test(customerText);
  const customerCompetitorMentioned = COMPETITOR_KEYWORDS.test(customerText);

  // ── Response Latency (from turn timestamps) ───────────────────
  const stamps = turnTimestamps || [];
  const latencies = [];
  for (let i = 1; i < stamps.length; i++) {
    // User → Assistant transition = response latency
    if (stamps[i - 1].role === 'user' && stamps[i].role === 'assistant') {
      const latency = stamps[i].timestamp - stamps[i - 1].timestamp;
      if (latency > 0 && latency < 120000) {
        latencies.push(latency);
      }
    }
  }
  const avgResponseLatencyMs = latencies.length > 0
    ? Math.round(latencies.reduce((a, b) => a + b, 0) / latencies.length)
    : null;

  // ── Engagement Score (composite 0-10) ─────────────────────────
  const engagement = computeEngagementScore({
    talkRatio,
    userQuestions,
    totalUserTurns: userTurns.length,
    rapportPhrases,
    fillerWordRate: disfluencyRate,
    closingAttempted,
    avgTurnLength,
    interruptionCount,
  });

  // ── Pace (whole call): trainee words / total call minutes. Includes the customer's speaking time and every
  // silence, so it is NOT the speaking rate; see voiceMetrics.speaking_rate_wpm for words per minute of talking.
  const callDurationMin = callDurationMs / 60000;
  const userWordsPerMinute = callDurationMin > 0
    ? Math.round(userWords / callDurationMin)
    : 0;

  return {
    talk_ratio: talkRatio,
    user_word_count: userWords,
    agent_word_count: assistantWords,
    user_turn_count: userTurns.length,
    agent_turn_count: assistantTurns.length,
    user_questions_asked: userQuestions,
    customer_questions_asked: assistantQuestions,
    filler_word_count: fillerWordCount,
    filler_word_rate: fillerWordRate,
    hesitation_sound_count: hesitationSoundCount,
    discourse_filler_count: discourseFillerCount,
    avg_turn_length: avgTurnLength,
    longest_monologue: longestMonologue,
    interruption_count: interruptionCount || 0,
    avg_response_latency_ms: avgResponseLatencyMs,
    user_words_per_minute: userWordsPerMinute,
    engagement_score: engagement,
    objection_detected: objectionDetected,
    customer_raised_objection: customerObjections,
    pricing_discussed: pricingDiscussed,
    customer_raised_pricing: customerPricingRaised,
    competitor_mentioned: competitorMentioned,
    customer_mentioned_competitor: customerCompetitorMentioned,
    closing_attempted: closingAttempted,
    rapport_building_phrases: rapportPhrases,
  };
}

/**
 * Composite engagement score (0-10) based on multiple conversation signals.
 */
function computeEngagementScore({
  talkRatio,
  userQuestions,
  totalUserTurns,
  rapportPhrases,
  fillerWordRate,
  closingAttempted,
  avgTurnLength,
  interruptionCount,
}) {
  let score = 5; // baseline

  // Talk ratio: ideal is ~40-60% (the trainee should talk but also listen)
  if (talkRatio >= 0.35 && talkRatio <= 0.65) {
    score += 1;
  } else if (talkRatio < 0.2 || talkRatio > 0.8) {
    score -= 1;
  }

  // Questions indicate active discovery
  const questionRate = totalUserTurns > 0 ? userQuestions / totalUserTurns : 0;
  if (questionRate >= 0.25) score += 1.5;
  else if (questionRate >= 0.1) score += 0.75;

  // Rapport-building language
  if (rapportPhrases >= 3) score += 1;
  else if (rapportPhrases >= 1) score += 0.5;

  // Filler words penalize (excessive indicates nervousness)
  if (fillerWordRate > 5) score -= 1;
  else if (fillerWordRate > 3) score -= 0.5;

  // Closing attempt is positive
  if (closingAttempted) score += 0.5;

  // Turn length: too short = low effort, too long = monologuing
  if (avgTurnLength >= 10 && avgTurnLength <= 50) score += 0.5;
  else if (avgTurnLength > 80) score -= 0.5;

  // Interruptions: occasional is fine, excessive is bad
  if (interruptionCount > 5) score -= 1;
  else if (interruptionCount > 2) score -= 0.5;

  // Clamp to 0-10
  return Number(Math.max(0, Math.min(10, score)).toFixed(1));
}

/**
 * Mean of the numeric values of `key`, ignoring sessions where it is missing (null / undefined / not a number).
 * Returns { value, n }: `value` is null when no session has the field (so the UI shows "—", never 0).
 */
function meanOf(list, key, digits) {
  let sum = 0;
  let n = 0;
  for (const item of list) {
    const raw = item ? item[key] : undefined;
    if (typeof raw === 'number' && Number.isFinite(raw)) {
      sum += raw;
      n += 1;
    }
  }
  if (n === 0) return { value: null, n: 0 };
  const mean = sum / n;
  return { value: digits === 0 ? Math.round(mean) : Number(mean.toFixed(digits)), n };
}

/** Share (0-100) of the sessions that HAVE the flag recorded in which it is true. */
function percentOf(list, key) {
  let have = 0;
  let yes = 0;
  for (const item of list) {
    if (item && typeof item[key] === 'boolean') {
      have += 1;
      if (item[key]) yes += 1;
    }
  }
  return have === 0 ? null : Number(((yes / have) * 100).toFixed(0));
}

/**
 * Aggregate conversation_metrics across multiple sessions for analytics views.
 * Every average uses only the sessions that actually have that field (older sessions may lack some), and
 * `session_counts` says how many sessions each average is based on.
 *
 * @param {Array<Object>} metricsList – array of conversation_metrics objects
 * @returns {Object|null} aggregated averages
 */
function aggregateMetrics(metricsList) {
  const list = (metricsList || []).filter(Boolean);
  if (list.length === 0) return null;

  const fields = {
    avg_talk_ratio: ['talk_ratio', 3],
    avg_user_questions: ['user_questions_asked', 1],
    avg_customer_questions: ['customer_questions_asked', 1],
    avg_filler_word_count: ['filler_word_count', 1],
    avg_filler_word_rate: ['filler_word_rate', 1],
    avg_turn_length: ['avg_turn_length', 1],
    avg_longest_monologue: ['longest_monologue', 1],
    avg_interruption_count: ['interruption_count', 1],
    avg_engagement_score: ['engagement_score', 1],
    avg_response_latency_ms: ['avg_response_latency_ms', 0],
    avg_words_per_minute: ['user_words_per_minute', 0],
    avg_rapport_phrases: ['rapport_building_phrases', 1],
  };

  const out = {};
  const sessionCounts = {};
  for (const [outKey, [inKey, digits]] of Object.entries(fields)) {
    const { value, n } = meanOf(list, inKey, digits);
    out[outKey] = value;
    sessionCounts[outKey] = n;
  }
  out.objection_session_pct = percentOf(list, 'objection_detected');
  out.pricing_session_pct = percentOf(list, 'pricing_discussed');
  out.competitor_session_pct = percentOf(list, 'competitor_mentioned');
  out.closing_session_pct = percentOf(list, 'closing_attempted');
  out.customer_objection_pct = percentOf(list, 'customer_raised_objection');
  out.total_sessions = list.length;
  out.session_counts = sessionCounts;
  return out;
}

module.exports = { computeMetrics, aggregateMetrics, countQuestions, countHesitations, countDiscourseFillers, meanOf, percentOf };
