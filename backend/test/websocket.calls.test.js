'use strict';
// Integration test of src/websocket.js with every outside service replaced by a stub (no network, no Supabase,
// no Deepgram, no LLM): a call that ends normally, a call ended while the mic is still open, and a call that is
// interrupted by the socket closing mid-call.
const test = require('node:test');
const assert = require('node:assert/strict');
const http = require('node:http');
const path = require('node:path');
const { WebSocket } = require('ws');

process.env.DEEPGRAM_API_KEY = 'test-key';
const src = (p) => require.resolve(path.join(__dirname, '../src', p));
const stub = (p, exports) => { require.cache[src(p)] = { id: src(p), filename: src(p), loaded: true, exports }; };

const inserts = [];
const deepgramInstances = [];

function chain(result) {
  const c = new Proxy(function () {}, {
    get: (_t, prop) => (prop === 'then' ? (resolve) => resolve(result) : () => c),
    apply: () => c,
  });
  return c;
}
stub('lib/supabase.js', {
  supabase: {
    auth: { getUser: async () => ({ data: { user: { id: 'user-1' } }, error: null }) },
    from: (table) =>
      table === 'call_sessions'
        ? { insert: (row) => { inserts.push(row); return Promise.resolve({ error: null }); }, select: () => chain({ data: [], error: null }) }
        : chain({ data: [], error: null }),
  },
});
stub('deepgramClient.js', {
  DeepgramClient: class {
    constructor(_key, onEvent) { this.onEvent = onEvent; this.connected = false; deepgramInstances.push(this); }
    async connect() { this.connected = true; }
    sendAudio() {}
    close() { this.connected = false; }
  },
});
const FEEDBACK = JSON.stringify({
  overall_score: 6, strengths: ['a'], weaknesses: ['b'], objection_handling: 5, communication_clarity: 6,
  confidence: 7, missed_opportunities: ['c'], actionable_suggestions: ['d'],
});
stub('llmClient.js', {
  effortFor: () => 'none',
  LlmClient: class { async generate(_messages, opts = {}) { return opts.jsonMode ? FEEDBACK : 'What does it cost?'; } },
});
stub('ttsClient.js', {
  selectVoice: () => 'aura-asteria-en',
  TtsClient: class { async generateSpeech() { return Buffer.alloc(0); } },
});

const { setupWebsocket, MESSAGE_TYPES } = require('../src/websocket');

async function start() {
  const server = http.createServer();
  const wss = setupWebsocket(server);
  await new Promise((resolve) => server.listen(0, resolve));
  const client = new WebSocket(`ws://127.0.0.1:${server.address().port}`);
  const received = [];
  client.on('message', (raw) => received.push(JSON.parse(raw.toString())));
  await new Promise((resolve) => client.on('open', resolve));
  return { server, wss, client, received };
}
const waitFor = async (predicate, label, ms = 4000) => {
  const t0 = Date.now();
  while (!predicate()) {
    if (Date.now() - t0 > ms) throw new Error('timed out waiting for ' + label);
    await new Promise((r) => setTimeout(r, 15));
  }
};
const send = (client, msg) => client.send(JSON.stringify(msg));

/** Auth, start the mic, let the "trainee" say one utterance with word timestamps, wait for the customer's reply. */
async function oneExchange(ctx) {
  send(ctx.client, { type: MESSAGE_TYPES.AUTH, token: 'good' });
  await new Promise((r) => setTimeout(r, 60));
  send(ctx.client, { type: MESSAGE_TYPES.USER_AUDIO_START, format: 'pcm16', sampleRate: 16000 });
  await waitFor(() => deepgramInstances.length > 0 && deepgramInstances[deepgramInstances.length - 1].connected, 'deepgram connect');
  const dg = deepgramInstances[deepgramInstances.length - 1];
  dg.onEvent('stt.final', {
    text: 'Hello. Uh, would you like a demo today',
    confidence: 0.95,
    words: [
      { word: 'Hello', start: 0.0, end: 0.5 }, { word: 'uh', start: 0.6, end: 0.9 }, { word: 'would', start: 1.0, end: 1.3 },
      { word: 'you', start: 1.4, end: 1.6 }, { word: 'like', start: 1.7, end: 1.9 }, { word: 'a', start: 3.0, end: 3.1 },
      { word: 'demo', start: 3.2, end: 3.7 }, { word: 'today', start: 3.8, end: 4.3 },
    ],
  });
  dg.onEvent('stt.utterance_end', {});
  await waitFor(() => ctx.received.some((m) => m.type === MESSAGE_TYPES.AGENT_TEXT), 'customer reply');
}
const finish = async (ctx) => { ctx.client.close(); await new Promise((r) => ctx.wss.close(r)); ctx.server.close(); };

test('call.end while the mic is still open: the open recording is kept and voice metrics are measured', async () => {
  inserts.length = 0;
  const ctx = await start();
  await oneExchange(ctx);
  send(ctx.client, { type: MESSAGE_TYPES.CALL_END }); // user.audio.end has NOT been sent yet (this was the bug)
  await waitFor(() => ctx.received.some((m) => m.type === MESSAGE_TYPES.CALL_FEEDBACK), 'call.feedback');
  const fb = ctx.received.find((m) => m.type === MESSAGE_TYPES.CALL_FEEDBACK);
  assert.equal(fb.audioMetrics.metrics_version, 2);
  assert.equal(fb.audioMetrics.segment_count, 1, 'open mic span finalised at call.end');
  // words: 5 before a 1.1 s gap, 3 after it. Span 0.0-4.3 = 4300, pause 1100 (1.9 -> 3.0) -> speaking 3200 ms
  assert.equal(fb.audioMetrics.speaking_duration_ms, 3200);
  assert.equal(fb.audioMetrics.silence_duration_ms, 1100);
  assert.equal(fb.audioMetrics.avg_pause_ms, 1100);
  assert.equal(fb.audioMetrics.speaking_rate_wpm, 150); // 8 words / (3.2 s / 60) = 150
  assert.equal(fb.audioMetrics.hesitation_count, 1);
  assert.equal(fb.conversationMetrics.user_questions_asked, 1); // "would you like a demo today": no "?", still a question
  send(ctx.client, { type: MESSAGE_TYPES.USER_AUDIO_END, format: 'pcm16', sampleRate: 16000 }); // late, as the real client does
  await new Promise((r) => setTimeout(r, 100));
  await finish(ctx);
  await new Promise((r) => setTimeout(r, 100));
  assert.equal(inserts.length, 1, 'saved exactly once (the later socket close must not save it again)');
  assert.equal(inserts[0].feedback.audio_metrics.metrics_version, 2);
});

test('socket closes mid-call after one exchange: the call is saved with feedback', async () => {
  inserts.length = 0;
  const ctx = await start();
  await oneExchange(ctx);
  ctx.client.close(); // leaving the page / closing the tab: no call.end
  await waitFor(() => inserts.length === 1, 'session saved after disconnect');
  assert.equal(inserts[0].user_id, 'user-1');
  assert.equal(inserts[0].feedback.overall_score, 6);
  assert.ok(inserts[0].feedback.conversation_metrics, 'conversation metrics saved');
  assert.equal(inserts[0].feedback.audio_metrics.segment_count, 1, 'the open recording is finalised on disconnect');
  assert.ok(inserts[0].transcript.includes('Trainee:'));
  await new Promise((r) => ctx.wss.close(r)); ctx.server.close();
});

test('socket closes before any exchange: nothing is saved', async () => {
  inserts.length = 0;
  const ctx = await start();
  send(ctx.client, { type: MESSAGE_TYPES.AUTH, token: 'good' });
  await new Promise((r) => setTimeout(r, 60));
  ctx.client.close();
  await new Promise((r) => setTimeout(r, 300));
  assert.equal(inserts.length, 0);
  await new Promise((r) => ctx.wss.close(r)); ctx.server.close();
});
