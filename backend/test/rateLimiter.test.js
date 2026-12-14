'use strict';
// Rate limiter: per-user keying, IP fallback, health exemption, Retry-After. Supabase is replaced by a stub.
const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');

process.env.RATE_LIMIT_API_MAX = '3';
process.env.RATE_LIMIT_WINDOW_MS = '60000';

// Stub the Supabase client BEFORE the limiter loads it.
const supabasePath = require.resolve(path.join(__dirname, '../src/lib/supabase.js'));
require.cache[supabasePath] = {
  id: supabasePath, filename: supabasePath, loaded: true,
  exports: {
    supabase: {
      auth: {
        getUser: async (token) => {
          if (token === 'token-a') return { data: { user: { id: 'user-a' } }, error: null };
          if (token === 'token-b') return { data: { user: { id: 'user-b' } }, error: null };
          return { data: { user: null }, error: new Error('invalid') };
        },
      },
    },
  },
};

const express = require('express');
const { apiLimiter } = require('../src/lib/rateLimiter');

async function withServer(fn) {
  const app = express();
  app.use('/api', apiLimiter);
  app.get('/api/thing', (_req, res) => res.json({ ok: true }));
  app.get('/api/health', (_req, res) => res.json({ status: 'ok' }));
  const server = await new Promise((resolve) => { const s = app.listen(0, () => resolve(s)); });
  try { await fn(`http://127.0.0.1:${server.address().port}`); } finally { server.close(); }
}
const get = (base, p, token) => fetch(base + p, { headers: token ? { Authorization: `Bearer ${token}` } : {} });

test('limit is per user, not per IP: user B is unaffected when user A is throttled', async () => {
  await withServer(async (base) => {
    for (let i = 0; i < 3; i++) assert.equal((await get(base, '/api/thing', 'token-a')).status, 200);
    const blocked = await get(base, '/api/thing', 'token-a');
    assert.equal(blocked.status, 429);
    assert.ok(Number(blocked.headers.get('retry-after')) >= 1, 'Retry-After header on 429');
    assert.ok(blocked.headers.get('ratelimit-limit'), 'standard RateLimit headers');
    assert.equal((await get(base, '/api/thing', 'token-b')).status, 200); // same IP, different user
  });
});

test('anonymous and invalid-token requests share the IP bucket', async () => {
  await withServer(async (base) => {
    assert.equal((await get(base, '/api/thing')).status, 200);
    assert.equal((await get(base, '/api/thing', 'forged')).status, 200); // forged token: falls back to the IP bucket
    assert.equal((await get(base, '/api/thing')).status, 200);
    assert.equal((await get(base, '/api/thing', 'another-forged')).status, 429); // cannot dodge the limit with fake tokens
  });
});

test('GET /api/health is exempt', async () => {
  await withServer(async (base) => {
    for (let i = 0; i < 6; i++) assert.equal((await get(base, '/api/health')).status, 200);
  });
});
