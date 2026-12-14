/**
 * Voice Intelligence Metrics Engine
 *
 * Computes audio-derived performance metrics from timing data, speech
 * segments, and STT confidence.  No raw audio is stored.  All computation
 * uses lightweight heuristics – no ML models.
 *
 * TODO: Advanced acoustic modeling (pitch, intonation analysis)
 * TODO: Real emotion detection models (wav2vec, HuBERT)
 * TODO: ML-based voice scoring (trained on sales call corpora)
 */

'use strict';

const { countHesitations, meanOf } = require('./metricsEngine');

// A gap between two consecutive words of the same trainee turn counts as a pause from this length on.
const PAUSE_MIN_MS = 500;
// Bumped when the meaning of speaking time / pauses / speaking rate changed (word-timestamp based).
const METRICS_VERSION = 2;
// A speaking-rate figure needs at least this much measured talking time to be meaningful.
const MIN_SPEAKING_MS_FOR_RATE = 3000;

// ── Speaking-rate classification thresholds (words per minute) ───────────────
const PACE_SLOW = 100;   // Below = too slow
const PACE_IDEAL_LO = 120;
const PACE_IDEAL_HI = 160;
const PACE_FAST = 180;   // Above = too fast

/**
 * Pauses and talking time from Deepgram's per-word timestamps.
 *
 * Words are grouped by (stream, turn): `streamId` changes every time the mic is (re)started and `turn` is the
 * index of the trainee turn the transcript belongs to. Timestamps of different streams use different clocks and
 * the time between two turns is mostly the customer talking, so gaps are only measured BETWEEN CONSECUTIVE WORDS
 * OF THE SAME GROUP.
 *
 *   pause            = a gap >= PAUSE_MIN_MS between consecutive words of a group
 *   silence_ms       = sum of all pauses (time the trainee was silent inside their own turns)
 *   avg_pause_ms     = silence_ms / number of pauses
 *   speaking_ms      = sum over groups of (last word end - first word start) - the pauses inside it
 *   word_count       = number of timestamped words
 *
 * @param {Array<{streamId?: number, turn?: number, words?: Array<{start: number, end: number}>}>} events  stt.final
 *   events, each with `words` in SECONDS relative to the start of its stream (as Deepgram reports them).
 * @returns {{available: boolean, speakingMs: number, silenceMs: number, pauseCount: number, longestPauseMs: number, wordCount: number}}
 */
function analyzeWordTimeline(events) {
  const groups = new Map();
  let wordCount = 0;
  for (const ev of events || []) {
    if (!ev || !Array.isArray(ev.words)) continue;
    const key = `${ev.streamId ?? 0}:${ev.turn ?? 0}`;
    if (!groups.has(key)) groups.set(key, []);
    for (const w of ev.words) {
      if (w && Number.isFinite(w.start) && Number.isFinite(w.end) && w.end >= w.start) {
        groups.get(key).push({ startMs: w.start * 1000, endMs: w.end * 1000 });
        wordCount += 1;
      }
    }
  }
  if (wordCount === 0) {
    return { available: false, speakingMs: 0, silenceMs: 0, pauseCount: 0, longestPauseMs: 0, wordCount: 0 };
  }

  let speakingMs = 0;
  let silenceMs = 0;
  let pauseCount = 0;
  let longestPauseMs = 0;
  for (const words of groups.values()) {
    words.sort((a, b) => a.startMs - b.startMs);
    let groupPauseMs = 0;
    let latestEnd = words[0].endMs;
    for (let i = 1; i < words.length; i++) {
      const gap = words[i].startMs - latestEnd;
      if (gap >= PAUSE_MIN_MS) {
        groupPauseMs += gap;
        pauseCount += 1;
        if (gap > longestPauseMs) longestPauseMs = gap;
      }
      if (words[i].endMs > latestEnd) latestEnd = words[i].endMs;
    }
    speakingMs += latestEnd - words[0].startMs - groupPauseMs;
    silenceMs += groupPauseMs;
  }
  return {
    available: true,
    speakingMs: Math.round(speakingMs),
    silenceMs: Math.round(silenceMs),
    pauseCount,
    longestPauseMs: Math.round(longestPauseMs),
    wordCount,
  };
}

/**
 * Compute voice / audio intelligence metrics at end-of-call.
 *
 * Inputs are lightweight timing arrays collected non-blockingly during the call (no raw audio stored).
 * Anything that cannot be measured is `null` (never 0), so the UI can show "—" and analytics can skip it.
 *
 * @param {Object} params
 * @param {Array<{startMs: number, endMs: number, samples: number, sampleRate: number}>} params.speakingSegments
 *   One entry per mic recording span (USER_AUDIO_START -> USER_AUDIO_END). Only used for `segment_count`.
 * @param {Array<{text: string, timestamp: number, confidence: number|null, streamId?: number, turn?: number,
 *   words?: Array<{start: number, end: number}>}>} params.sttEvents  One entry per stt.final received during the call.
 * @param {number} params.callDurationMs – total call wall-clock duration.
 * @param {number} params.interruptionCount – barge-in count (already counted).
 * @param {Array<{role: string, timestamp: number}>} params.turnTimestamps
 * @param {number} params.totalUserWords – words the trainee said (from the transcript).
 * @returns {Object} audio_metrics
 */
function computeVoiceMetrics({
  speakingSegments,
  sttEvents,
  callDurationMs,
  interruptionCount,
  turnTimestamps,
  totalUserWords,
}) {
  const segments = speakingSegments || [];
  const events = sttEvents || [];
  const words = totalUserWords || 0;

  // ── Talking time, pauses and silence (from per-word timestamps) ───────────
  const timeline = analyzeWordTimeline(events);
  const hasTimeline = timeline.available;
  const totalSpeakingMs = hasTimeline ? timeline.speakingMs : null;
  const totalSilenceMs = hasTimeline ? timeline.silenceMs : null;
  const avgPauseDurationMs = hasTimeline
    ? (timeline.pauseCount > 0 ? Math.round(timeline.silenceMs / timeline.pauseCount) : 0)
    : null;

  // ── Speaking rate: words per minute WHILE TALKING (not per minute of the whole call) ──
  const speakingRateWpm =
    hasTimeline && timeline.speakingMs >= MIN_SPEAKING_MS_FOR_RATE
      ? Math.round(timeline.wordCount / (timeline.speakingMs / 60000))
      : null;

  // ── Hesitation count (um/uh/er… from the STT text) ────────────
  let hesitationCount = 0;
  for (const ev of events) hesitationCount += countHesitations(ev.text || '');
  const hesitationRate = words > 0 ? Number(((hesitationCount / words) * 100).toFixed(1)) : null;

  // ── STT confidence average (Deepgram word-level confidence) ───
  const confidenceValues = events
    .filter((ev) => ev.confidence != null && ev.confidence > 0)
    .map((ev) => ev.confidence);
  const avgSttConfidence = confidenceValues.length > 0
    ? Number((confidenceValues.reduce((a, b) => a + b, 0) / confidenceValues.length).toFixed(3))
    : null;

  // ── Response latency (user→assistant transitions) ─────────────
  const stamps = turnTimestamps || [];
  const latencies = [];
  for (let i = 1; i < stamps.length; i++) {
    if (stamps[i - 1].role === 'user' && stamps[i].role === 'assistant') {
      const lat = stamps[i].timestamp - stamps[i - 1].timestamp;
      if (lat > 0 && lat < 120000) latencies.push(lat);
    }
  }
  const avgResponseLatencyMs = latencies.length > 0
    ? Math.round(latencies.reduce((a, b) => a + b, 0) / latencies.length)
    : null;

  // ── Composite scores (0-10, heuristic) ────────────────────────
  const confidenceProxy = computeConfidenceProxy({
    hesitationRate: hesitationRate ?? 0,
    speakingRateWpm,
    avgPauseDurationMs: avgPauseDurationMs ?? 0,
    interruptionCount,
    avgSttConfidence,
  });

  const vocalClarity = computeVocalClarity({
    avgSttConfidence,
    hesitationRate: hesitationRate ?? 0,
    speakingRateWpm,
  });

  const energyScore = computeEnergyScore({
    speakingRateWpm,
    totalSpeakingMs,
    callDurationMs,
    words,
    segments,
  });

  // ── Pace classification (of the speaking rate) ────────────────
  let paceLabel = null;
  if (speakingRateWpm !== null) {
    if (speakingRateWpm < PACE_SLOW) paceLabel = 'very_slow';
    else if (speakingRateWpm < PACE_IDEAL_LO) paceLabel = 'slow';
    else if (speakingRateWpm <= PACE_IDEAL_HI) paceLabel = 'ideal';
    else if (speakingRateWpm <= PACE_FAST) paceLabel = 'fast';
    else paceLabel = 'very_fast';
  }

  return {
    metrics_version: METRICS_VERSION,
    speaking_duration_ms: totalSpeakingMs,
    silence_duration_ms: totalSilenceMs,
    avg_pause_ms: avgPauseDurationMs,
    pause_count: hasTimeline ? timeline.pauseCount : null,
    longest_pause_ms: hasTimeline ? timeline.longestPauseMs : null,
    speaking_rate_wpm: speakingRateWpm,
    pace_label: paceLabel,
    hesitation_count: hesitationCount,
    hesitation_rate: hesitationRate,
    avg_stt_confidence: avgSttConfidence,
    avg_response_latency_ms: avgResponseLatencyMs,
    interruption_count: interruptionCount || 0,
    confidence_score: confidenceProxy,
    vocal_clarity_score: vocalClarity,
    energy_score: energyScore,
    segment_count: segments.length,
  };
}

/**
 * Confidence proxy (0-10).
 * High hesitation, erratic pace, long pauses → low confidence.
 */
function computeConfidenceProxy({ hesitationRate, speakingRateWpm, avgPauseDurationMs, interruptionCount, avgSttConfidence }) {
  let score = 6; // baseline

  // Hesitation penalty
  if (hesitationRate > 5) score -= 2;
  else if (hesitationRate > 3) score -= 1;
  else if (hesitationRate < 1) score += 1;

  // Pace: too slow signals uncertainty, too fast signals nervousness (skipped when the rate could not be measured)
  if (speakingRateWpm !== null) {
    if (speakingRateWpm >= PACE_IDEAL_LO && speakingRateWpm <= PACE_IDEAL_HI) {
      score += 1.5;
    } else if (speakingRateWpm < PACE_SLOW || speakingRateWpm > PACE_FAST) {
      score -= 1;
    }
  }

  // Long pauses signal hesitancy
  if (avgPauseDurationMs > 5000) score -= 1.5;
  else if (avgPauseDurationMs > 3000) score -= 0.5;
  else if (avgPauseDurationMs < 2000 && avgPauseDurationMs > 0) score += 0.5;

  // STT confidence enrichment (if Deepgram provides word-level confidence)
  if (avgSttConfidence != null) {
    if (avgSttConfidence > 0.92) score += 1;
    else if (avgSttConfidence < 0.7) score -= 1;
  }

  // Interruptions: excessive = nervous or aggressive
  if (interruptionCount > 5) score -= 1;
  else if (interruptionCount > 2) score -= 0.5;

  return Number(Math.max(0, Math.min(10, score)).toFixed(1));
}

/**
 * Vocal clarity score (0-10).
 * Clear speech → high STT confidence, low hesitation, moderate pace.
 */
function computeVocalClarity({ avgSttConfidence, hesitationRate, speakingRateWpm }) {
  let score = 5;

  if (avgSttConfidence != null) {
    // Map STT confidence (typically 0.7-1.0 range) to a boost
    if (avgSttConfidence > 0.95) score += 2.5;
    else if (avgSttConfidence > 0.9) score += 1.5;
    else if (avgSttConfidence > 0.8) score += 0.5;
    else if (avgSttConfidence < 0.6) score -= 2;
    else if (avgSttConfidence < 0.7) score -= 1;
  } else {
    // Without STT confidence, rely more on other signals
    score += 1; // neutral assumption
  }

  // Hesitation hurts clarity
  if (hesitationRate > 5) score -= 2;
  else if (hesitationRate > 3) score -= 1;
  else if (hesitationRate < 1) score += 1;

  // Too fast = hard to follow, too slow = unclear delivery (skipped when the rate could not be measured)
  if (speakingRateWpm !== null) {
    if (speakingRateWpm >= PACE_IDEAL_LO && speakingRateWpm <= PACE_IDEAL_HI) {
      score += 1;
    } else if (speakingRateWpm > PACE_FAST) {
      score -= 1;
    }
  }

  return Number(Math.max(0, Math.min(10, score)).toFixed(1));
}

/**
 * Engagement energy score (0-10).
 * Based on speaking time share, pace, word output.
 */
function computeEnergyScore({ speakingRateWpm, totalSpeakingMs, callDurationMs, words, segments }) {
  let score = 5;

  // Speaking time as proportion of call
  if (totalSpeakingMs !== null && callDurationMs > 0) {
    const speakingRatio = totalSpeakingMs / callDurationMs;
    if (speakingRatio >= 0.2 && speakingRatio <= 0.6) score += 1;
    else if (speakingRatio < 0.1) score -= 1.5;
    else if (speakingRatio > 0.7) score -= 0.5;
  }

  // Active pace indicates energy (skipped when the rate could not be measured)
  if (speakingRateWpm !== null) {
    if (speakingRateWpm >= PACE_IDEAL_LO && speakingRateWpm <= PACE_IDEAL_HI) {
      score += 1.5;
    } else if (speakingRateWpm >= PACE_SLOW && speakingRateWpm <= PACE_FAST) {
      score += 0.5;
    } else if (speakingRateWpm < PACE_SLOW && speakingRateWpm > 0) {
      score -= 1;
    }
  }

  // Word output signals engagement
  if (words > 100) score += 1;
  else if (words > 50) score += 0.5;
  else if (words < 20 && words > 0) score -= 1;

  // Multiple speaking segments = sustained engagement
  const segCount = (segments || []).length;
  if (segCount >= 4) score += 0.5;
  else if (segCount <= 1 && words > 0) score -= 0.5;

  return Number(Math.max(0, Math.min(10, score)).toFixed(1));
}

/**
 * Aggregate voice metrics across sessions for analytics dashboards.
 * Every average uses only the sessions that have that field measured (older sessions stored 0 or nothing for
 * speaking time, pauses and rate: those are skipped, not averaged in), and `session_counts` gives the basis.
 *
 * Sessions saved before `metrics_version: 2` (the word-timestamp fix) are excluded from the speaking-time, pause and
 * speaking-rate averages only.
 *
 * @param {Array<Object>} metricsList – array of audio_metrics objects
 * @returns {Object|null} aggregated averages
 */
function aggregateVoiceMetrics(metricsList) {
  const list = (metricsList || []).filter(Boolean);
  if (list.length === 0) return null;

  // Rows saved before METRICS_VERSION 2 measured "speaking time" as the time the mic was open (or stored 0 when the
  // recording was still open at End call) and had no pause data, so their speaking/pause/rate figures are not
  // comparable with, and must not be averaged into, the real ones.
  const LEGACY_UNRELIABLE = ['speaking_duration_ms', 'silence_duration_ms', 'avg_pause_ms', 'speaking_rate_wpm'];
  const normalised = list.map((m) => {
    const copy = { ...m };
    if (m.metrics_version !== METRICS_VERSION) {
      for (const key of LEGACY_UNRELIABLE) copy[key] = null;
      copy.pace_label = null;
    }
    return copy;
  });

  const fields = {
    avg_speaking_duration_ms: ['speaking_duration_ms', 0],
    avg_silence_duration_ms: ['silence_duration_ms', 0],
    avg_pause_ms: ['avg_pause_ms', 0],
    avg_speaking_rate_wpm: ['speaking_rate_wpm', 0],
    avg_hesitation_count: ['hesitation_count', 1],
    avg_hesitation_rate: ['hesitation_rate', 1],
    avg_interruption_count: ['interruption_count', 1],
    avg_confidence_score: ['confidence_score', 1],
    avg_vocal_clarity_score: ['vocal_clarity_score', 1],
    avg_energy_score: ['energy_score', 1],
    avg_stt_confidence: ['avg_stt_confidence', 3],
    avg_response_latency_ms: ['avg_response_latency_ms', 0],
  };

  const out = {};
  const sessionCounts = {};
  for (const [outKey, [inKey, digits]] of Object.entries(fields)) {
    const { value, n } = meanOf(normalised, inKey, digits);
    out[outKey] = value;
    sessionCounts[outKey] = n;
  }

  const paceCounts = { very_slow: 0, slow: 0, ideal: 0, fast: 0, very_fast: 0 };
  for (const m of normalised) {
    if (m.pace_label && paceCounts[m.pace_label] !== undefined) paceCounts[m.pace_label]++;
  }
  let dominantPace = null;
  let maxPaceCount = 0;
  for (const [pace, cnt] of Object.entries(paceCounts)) {
    if (cnt > maxPaceCount) {
      maxPaceCount = cnt;
      dominantPace = pace;
    }
  }

  out.dominant_pace = dominantPace;
  out.total_sessions = list.length;
  out.session_counts = sessionCounts;
  return out;
}

module.exports = { computeVoiceMetrics, aggregateVoiceMetrics, analyzeWordTimeline, PAUSE_MIN_MS, METRICS_VERSION };
