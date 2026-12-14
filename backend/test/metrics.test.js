'use strict';
// Unit tests for the metric functions. Every expected number below was calculated by hand from the fixtures.
const test = require('node:test');
const assert = require('node:assert/strict');

const { computeMetrics, aggregateMetrics, countQuestions, countHesitations, countDiscourseFillers } = require('../src/metricsEngine');
const { computeVoiceMetrics, aggregateVoiceMetrics, analyzeWordTimeline } = require('../src/voiceMetrics');

// ── Fixture transcript ──────────────────────────────────────────────────────
// Trainee (user) turns: 11 + 18 + 13 = 42 words. Customer (assistant) turns: 5 + 5 + 8 = 18 words.
const CONVERSATION = [
  { role: 'system', content: 'You are the customer.' },
  { role: 'user', content: 'Hi, this is Sam from Acme. Do you have two minutes?' }, // 11 words, 1 question ("?")
  { role: 'assistant', content: 'Sure, what is this about?' }, // 5 words, 1 question
  // No "?" anywhere: both questions are recognised by their shape. Two hesitations (Uh, um).
  { role: 'user', content: 'Uh, would you be open to a short pilot um and what do you think about the price' }, // 18 words, 2 questions
  { role: 'assistant', content: 'How much does it cost?' }, // 5 words, 1 question
  // One discourse filler (basically; "Right" is not a filler), no question.
  { role: 'user', content: 'It costs 99 dollars a month. Right, so basically it saves five hours.' }, // 13 words
  { role: 'assistant', content: 'Okay. Does it integrate with my billing tool?' }, // 8 words, 1 question
];

test('countQuestions: question mark, question shape without "?", leading filler, several per turn', () => {
  assert.equal(countQuestions('Hi, this is Sam from Acme. Do you have two minutes?'), 1);
  assert.equal(
    countQuestions('Uh, would you be open to a short pilot um and what do you think about the price'),
    2
  );
  assert.equal(countQuestions('It costs 99 dollars a month. Right, so basically it saves five hours.'), 0);
  assert.equal(countQuestions('Right?'), 1); // a bare "?" still counts once
  assert.equal(countQuestions('We help small teams. It costs 99 a month.'), 0);
  assert.equal(countQuestions('So, how about a pilot?'), 1); // leading marker, one question
  assert.equal(countQuestions(''), 0);
  assert.equal(countQuestions(null), 0);
});

test('countHesitations counts um/uh/er only', () => {
  assert.equal(countHesitations('Uh, would you um be open'), 2);
  assert.equal(countHesitations('Right, so basically it saves hours'), 0);
});

test('computeMetrics: hand-calculated values for the fixture', () => {
  const m = computeMetrics({
    conversation: CONVERSATION,
    callDurationMs: 60000,
    interruptionCount: 1,
    turnTimestamps: [
      { role: 'user', timestamp: 1000 },
      { role: 'assistant', timestamp: 2500 }, // 1500 ms
      { role: 'user', timestamp: 10000 },
      { role: 'assistant', timestamp: 11500 }, // 1500 ms
      { role: 'user', timestamp: 20000 },
      { role: 'assistant', timestamp: 22500 }, // 2500 ms
    ],
  });
  assert.equal(m.user_word_count, 42);
  assert.equal(m.agent_word_count, 18);
  assert.equal(m.talk_ratio, 0.7); // 42 / 60
  assert.equal(m.user_turn_count, 3);
  assert.equal(m.agent_turn_count, 3);
  assert.equal(m.user_questions_asked, 3); // 1 + 2 + 0, counted per question
  assert.equal(m.customer_questions_asked, 3);
  assert.equal(m.hesitation_sound_count, 2); // "Uh", "um"
  assert.equal(m.discourse_filler_count, 1); // "basically" ("Right" is a real word, not counted)
  assert.equal(m.filler_word_count, 3); // every disfluency once: 2 hesitation sounds + 1 discourse filler
  assert.equal(m.filler_word_rate, 7.1); // 3 / 42 * 100 = 7.14
  assert.equal(m.avg_turn_length, 14); // 42 / 3
  assert.equal(m.longest_monologue, 18);
  assert.equal(m.interruption_count, 1);
  assert.equal(m.avg_response_latency_ms, 1833); // (1500 + 1500 + 2500) / 3 = 1833.3
  assert.equal(m.user_words_per_minute, 42); // 42 words / 1 minute of WHOLE CALL
});

test('filler words: every disfluency token is counted exactly once', () => {
  const run = (content) => computeMetrics({
    conversation: [{ role: 'system', content: '' }, { role: 'user', content }, { role: 'assistant', content: 'ok' }],
    callDurationMs: 60000, interruptionCount: 0, turnTimestamps: [],
  });
  // "Uh um uh well uh": 4 hesitation sounds, "well" is not a filler.
  let m = run('Uh um uh well uh');
  assert.equal(m.filler_word_count, 4);
  assert.equal(m.hesitation_sound_count, 4);
  assert.equal(m.discourse_filler_count, 0);
  assert.equal(countHesitations('Uh um uh well uh'), 4);
  // um, er, ah, you know, like (set off by commas), I mean = 6 tokens, 3 + 3.
  m = run('Um, er, ah, so it is, like, you know, I mean, fine');
  assert.equal(m.hesitation_sound_count, 3);
  assert.equal(m.discourse_filler_count, 3);
  assert.equal(m.filler_word_count, 6);
  // multi-word fillers are one token each, not two ("you know" is not "you" + "know")
  assert.equal(run('you know you know').filler_word_count, 2);
});

test('countDiscourseFillers: "like" and "kind of" only when they are fillers', () => {
  assert.equal(countDiscourseFillers('It was, like, really good'), 1); // set off by commas
  assert.equal(countDiscourseFillers('It was like really good'), 1); // filler use, no punctuation
  assert.equal(countDiscourseFillers('I would like to book a demo'), 0); // verb
  assert.equal(countDiscourseFillers("We'd like a quick call"), 0);
  assert.equal(countDiscourseFillers('Do you like it'), 0);
  assert.equal(countDiscourseFillers('It looks like the plan works'), 0);
  assert.equal(countDiscourseFillers('What kind of budget do you have'), 0); // noun phrase
  assert.equal(countDiscourseFillers('It is kind of expensive'), 1); // filler
  assert.equal(countDiscourseFillers('Actually, basically, literally'), 3);
  assert.equal(countDiscourseFillers('Right, that is the right price'), 0); // "right" is never a filler
  assert.equal(countDiscourseFillers(''), 0);
});

// ── Voice metrics ───────────────────────────────────────────────────────────
// Word times are seconds from the start of each mic stream (Deepgram). Groups are (stream, turn).
const STT_EVENTS = [
  // stream 1, turn 1: 5 words, one 1.0 s pause (1.4 -> 2.4); later final adds a 0.6 s pause (3.3 -> 3.9)
  { streamId: 1, turn: 1, text: 'um uh so yes', confidence: 0.9,
    words: [{ start: 0.0, end: 0.4 }, { start: 0.5, end: 0.9 }, { start: 1.0, end: 1.4 }, { start: 2.4, end: 2.8 }, { start: 2.9, end: 3.3 }] },
  { streamId: 1, turn: 1, text: 'fine thanks', confidence: 0.8,
    words: [{ start: 3.9, end: 4.3 }, { start: 4.4, end: 4.8 }] },
  // stream 1, turn 2, starts 15.2 s after turn 1 ended: that gap is the customer talking and must NOT be a pause
  { streamId: 1, turn: 2, text: 'uh', confidence: 1.0,
    words: [{ start: 20.0, end: 20.5 }, { start: 20.6, end: 21.1 }, { start: 22.1, end: 22.6 }] },
  // stream 2 (mic restarted), turn 3: its clock starts again at ~0
  { streamId: 2, turn: 3, text: 'all good', confidence: 0.9,
    words: [{ start: 0.2, end: 0.6 }, { start: 0.7, end: 1.1 }, { start: 1.2, end: 1.6 }] },
];

test('analyzeWordTimeline: pauses only inside a (stream, turn) group', () => {
  const t = analyzeWordTimeline(STT_EVENTS);
  // G(1,1): span 0 -> 4.8 = 4800, pauses 1000 + 600 -> speaking 3200
  // G(1,2): span 20.0 -> 22.6 = 2600, pause 1000 -> speaking 1600
  // G(2,3): span 0.2 -> 1.6 = 1400, no pause -> speaking 1400
  assert.equal(t.available, true);
  assert.equal(t.wordCount, 13);
  assert.equal(t.speakingMs, 6200);
  assert.equal(t.silenceMs, 2600);
  assert.equal(t.pauseCount, 3);
  assert.equal(t.longestPauseMs, 1000);
});

test('analyzeWordTimeline: gaps shorter than 500 ms are speech, not pauses', () => {
  const t = analyzeWordTimeline([{ streamId: 1, turn: 1, words: [{ start: 0, end: 0.5 }, { start: 0.9, end: 1.4 }] }]);
  assert.equal(t.pauseCount, 0);
  assert.equal(t.silenceMs, 0);
  assert.equal(t.speakingMs, 1400);
});

test('analyzeWordTimeline: no timestamps -> not available', () => {
  assert.equal(analyzeWordTimeline([{ text: 'hello', words: [] }, { text: 'x' }]).available, false);
  assert.equal(analyzeWordTimeline([]).available, false);
});

test('computeVoiceMetrics: speaking rate, silence, pauses, hesitations from the fixture', () => {
  const v = computeVoiceMetrics({
    speakingSegments: [{ startMs: 0, endMs: 300000, samples: 4800000, sampleRate: 16000 }],
    sttEvents: STT_EVENTS,
    callDurationMs: 60000,
    interruptionCount: 1,
    turnTimestamps: [],
    totalUserWords: 42,
  });
  assert.equal(v.metrics_version, 2);
  assert.equal(v.speaking_duration_ms, 6200);
  assert.equal(v.silence_duration_ms, 2600);
  assert.equal(v.avg_pause_ms, 867); // 2600 / 3 = 866.7
  assert.equal(v.pause_count, 3);
  assert.equal(v.longest_pause_ms, 1000);
  assert.equal(v.speaking_rate_wpm, 126); // 13 words / (6.2 s / 60) = 125.8
  assert.equal(v.pace_label, 'ideal'); // 120-160 wpm
  assert.equal(v.hesitation_count, 3); // "um", "uh" (event 1) + "uh" (event 3)
  assert.equal(v.hesitation_rate, 7.1); // 3 / 42 * 100 = 7.14
  assert.equal(v.avg_stt_confidence, 0.9); // (0.9 + 0.8 + 1.0 + 0.9) / 4 = 0.9
  assert.equal(v.segment_count, 1);
});

test('computeVoiceMetrics: nothing measurable -> null, never 0', () => {
  const v = computeVoiceMetrics({
    speakingSegments: [],
    sttEvents: [{ text: 'hello there', confidence: 0.9 }], // no word timestamps
    callDurationMs: 60000,
    interruptionCount: 0,
    turnTimestamps: [],
    totalUserWords: 2,
  });
  assert.equal(v.speaking_duration_ms, null);
  assert.equal(v.silence_duration_ms, null);
  assert.equal(v.avg_pause_ms, null);
  assert.equal(v.speaking_rate_wpm, null);
  assert.equal(v.pace_label, null);
});

test('computeVoiceMetrics: a rate needs at least 3 s of measured talking', () => {
  const v = computeVoiceMetrics({
    speakingSegments: [],
    sttEvents: [{ streamId: 1, turn: 1, text: 'hi', words: [{ start: 0, end: 1 }, { start: 1, end: 2 }] }],
    callDurationMs: 60000,
    interruptionCount: 0,
    turnTimestamps: [],
    totalUserWords: 2,
  });
  assert.equal(v.speaking_duration_ms, 2000);
  assert.equal(v.speaking_rate_wpm, null);
});

// ── Aggregates ──────────────────────────────────────────────────────────────
test('aggregateMetrics averages only the sessions that have each field', () => {
  const agg = aggregateMetrics([
    { talk_ratio: 0.4, user_questions_asked: 2, user_words_per_minute: 60, avg_response_latency_ms: 1000, closing_attempted: true },
    { talk_ratio: 0.6, user_questions_asked: 4, user_words_per_minute: 100, avg_response_latency_ms: null, closing_attempted: false },
    { talk_ratio: 0.5 }, // an old session: most fields missing -> must not count as 0
    null,
  ]);
  assert.equal(agg.total_sessions, 3);
  assert.equal(agg.avg_talk_ratio, 0.5); // (0.4 + 0.6 + 0.5) / 3
  assert.equal(agg.avg_user_questions, 3); // (2 + 4) / 2, NOT / 3
  assert.equal(agg.avg_words_per_minute, 80); // (60 + 100) / 2
  assert.equal(agg.avg_response_latency_ms, 1000); // only one session has it
  assert.equal(agg.closing_session_pct, 50); // 1 of the 2 sessions that recorded the flag
  assert.equal(agg.session_counts.avg_user_questions, 2);
  assert.equal(agg.session_counts.avg_talk_ratio, 3);
  assert.equal(agg.avg_longest_monologue, null); // nobody has it -> null, not 0
  assert.equal(aggregateMetrics([]), null);
});

test('aggregateVoiceMetrics skips sessions saved before metrics_version 2 for speaking/pause/rate', () => {
  const agg = aggregateVoiceMetrics([
    { metrics_version: 2, speaking_duration_ms: 6000, silence_duration_ms: 1000, avg_pause_ms: 500, speaking_rate_wpm: 120, pace_label: 'ideal', hesitation_count: 4, confidence_score: 6 },
    { metrics_version: 2, speaking_duration_ms: 10000, silence_duration_ms: 3000, avg_pause_ms: 1000, speaking_rate_wpm: 140, pace_label: 'ideal', hesitation_count: 2, confidence_score: 8 },
    // legacy: speaking_rate_wpm 0 (open recording lost at End call), no version
    { speaking_duration_ms: 0, silence_duration_ms: 0, avg_pause_ms: 0, speaking_rate_wpm: 0, pace_label: 'normal', hesitation_count: 6, confidence_score: 4 },
  ]);
  assert.equal(agg.total_sessions, 3);
  assert.equal(agg.avg_speaking_rate_wpm, 130); // (120 + 140) / 2, the legacy 0 is excluded
  assert.equal(agg.avg_silence_duration_ms, 2000);
  assert.equal(agg.avg_pause_ms, 750);
  assert.equal(agg.avg_hesitation_count, 4); // (4 + 2 + 6) / 3 — hesitations are valid for every session
  assert.equal(agg.avg_confidence_score, 6); // (6 + 8 + 4) / 3
  assert.equal(agg.session_counts.avg_speaking_rate_wpm, 2);
  assert.equal(agg.session_counts.avg_hesitation_count, 3);
  assert.equal(agg.dominant_pace, 'ideal');
});
