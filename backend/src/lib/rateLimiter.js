// ── Rate Limiter ─────────────────────────────────────────────────────────────
// Middleware wrappers around express-rate-limit for different endpoint tiers.
//
// Tiers (defaults; every number is configurable through the environment):
//   api     – General REST endpoints: 600 req / 15 min per user (IP when anonymous)   RATE_LIMIT_API_MAX
//   auth    – Login / signup:          20 req / 15 min per IP                         RATE_LIMIT_AUTH_MAX
//   heavy   – LLM / analytics routes:  30 req / 15 min per user (IP when anonymous)   RATE_LIMIT_HEAVY_MAX
// Window for all tiers: RATE_LIMIT_WINDOW_MS (default 900000 = 15 min).
//
// Keying: when the request carries a Bearer token that Supabase accepts, the bucket is the user id (so one
// office/NAT IP is not shared by every colleague); otherwise the bucket is the client IP. The token is verified
// (never just decoded), so a forged token cannot mint new buckets to dodge the limit.
//
// Exempt: OPTIONS (CORS preflight), GET /health and GET /api/health.
// Responses carry the standard RateLimit-* headers; a 429 also carries Retry-After (seconds).
//
// Usage:
//   const { apiLimiter, authLimiter, heavyLimiter } = require('./lib/rateLimiter');
//   app.use('/api/auth', authLimiter);
//   app.use('/api/analytics', heavyLimiter);
//   app.use('/api', apiLimiter);

const rateLimit = require('express-rate-limit');
const log = require('./logger');
const { supabase } = require('./supabase');

const { ipKeyGenerator } = rateLimit;

function envInt(name, fallback) {
  const parsed = Number.parseInt(process.env[name] || '', 10);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : fallback;
}

const WINDOW_MS = envInt('RATE_LIMIT_WINDOW_MS', 15 * 60 * 1000);
const API_MAX = envInt('RATE_LIMIT_API_MAX', 600);
const AUTH_MAX = envInt('RATE_LIMIT_AUTH_MAX', 20);
const HEAVY_MAX = envInt('RATE_LIMIT_HEAVY_MAX', 30);

// ── Bearer token -> user id (verified by Supabase, cached briefly) ──────────
const KEY_CACHE_TTL_MS = 60 * 1000; // a verified token keeps its bucket for a minute without another lookup
const KEY_CACHE_NEGATIVE_TTL_MS = 15 * 1000; // an unknown/invalid token is not re-verified on every request
const KEY_CACHE_MAX = 5000;
const keyCache = new Map(); // token -> { id: string|null, expires: number }
const inFlight = new Map(); // token -> Promise<string|null>

function bearerToken(req) {
  const header = req.headers && req.headers.authorization;
  return typeof header === 'string' && header.startsWith('Bearer ') ? header.slice(7).trim() || null : null;
}

function rememberKey(token, id, ttl) {
  if (keyCache.size >= KEY_CACHE_MAX) {
    const now = Date.now();
    for (const [key, entry] of keyCache) {
      if (entry.expires <= now) keyCache.delete(key);
    }
    // Still full: drop the oldest entry (Maps iterate in insertion order).
    if (keyCache.size >= KEY_CACHE_MAX) keyCache.delete(keyCache.keys().next().value);
  }
  keyCache.set(token, { id, expires: Date.now() + ttl });
}

async function resolveUserId(token) {
  const cached = keyCache.get(token);
  if (cached && cached.expires > Date.now()) return cached.id;

  const pending = inFlight.get(token);
  if (pending) return pending;

  const lookup = (async () => {
    try {
      const { data, error } = await supabase.auth.getUser(token);
      const id = !error && data && data.user && data.user.id ? data.user.id : null;
      rememberKey(token, id, id ? KEY_CACHE_TTL_MS : KEY_CACHE_NEGATIVE_TTL_MS);
      return id;
    } catch (err) {
      // Supabase unreachable: fall back to the IP bucket and try again soon.
      rememberKey(token, null, 5 * 1000);
      return null;
    } finally {
      inFlight.delete(token);
    }
  })();
  inFlight.set(token, lookup);
  return lookup;
}

function clientIp(req) {
  return ipKeyGenerator(req.ip || (req.socket && req.socket.remoteAddress) || '');
}

/** Bucket key: `user:<id>` for a verified Bearer token, otherwise `ip:<address>`. */
async function userOrIpKey(req) {
  const token = supabase ? bearerToken(req) : null;
  if (token) {
    const id = await resolveUserId(token);
    if (id) return `user:${id}`;
  }
  return `ip:${clientIp(req)}`;
}

function ipKey(req) {
  return `ip:${clientIp(req)}`;
}

function isExempt(req) {
  if (req.method === 'OPTIONS') return true;
  if (req.method !== 'GET' && req.method !== 'HEAD') return false;
  const path = (req.originalUrl || req.url || '').split('?')[0];
  return path === '/health' || path === '/api/health';
}

function buildLimiter(name, max, keyGenerator) {
  return rateLimit({
    windowMs: WINDOW_MS,
    limit: max,
    standardHeaders: 'draft-6', // RateLimit-Limit / RateLimit-Remaining / RateLimit-Reset (+ Retry-After on 429)
    legacyHeaders: false,
    keyGenerator,
    skip: isExempt,
    // We supply our own keys (user id or ipKeyGenerator(ip)), so the library's IP-shape checks do not apply.
    validate: { xForwardedForHeader: false, ip: false, keyGeneratorIpFallback: false },
    handler: (req, res) => {
      const resetTime = req.rateLimit && req.rateLimit.resetTime ? req.rateLimit.resetTime.getTime() : Date.now() + WINDOW_MS;
      const retryAfter = Math.max(1, Math.ceil((resetTime - Date.now()) / 1000));
      res.set('Retry-After', String(retryAfter));
      log.warn({ limiter: name, retryAfter }, 'Rate limit exceeded');
      res.status(429).json({ error: 'Too many requests. Please try again later.', retryAfter });
    },
  });
}

const apiLimiter = buildLimiter('api', API_MAX, userOrIpKey);
const authLimiter = buildLimiter('auth', AUTH_MAX, ipKey);
const heavyLimiter = buildLimiter('heavy', HEAVY_MAX, userOrIpKey);

module.exports = {
  apiLimiter,
  authLimiter,
  heavyLimiter,
  // Exposed for tests.
  _internals: { userOrIpKey, isExempt, bearerToken, keyCache, config: { WINDOW_MS, API_MAX, AUTH_MAX, HEAVY_MAX } },
};
