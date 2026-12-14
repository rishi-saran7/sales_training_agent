// Same env var and fallback every page uses today.
export const API_BASE =
  process.env.NEXT_PUBLIC_API_BASE || "http://localhost:3001";

/** Shown instead of a generic failure when the backend keeps answering HTTP 429. */
export const RATE_LIMIT_MESSAGE = "Too many requests — retrying shortly";

/** Total attempts for a request that is answered with HTTP 429 (first try + 2 retries). */
const MAX_RATE_LIMIT_TRIES = 3;
/** One back-off wait never exceeds this, even if `Retry-After` is longer (it is the rest of the window). */
const MAX_BACKOFF_MS = 10_000;

export function isRateLimited(response: Pick<Response, "status">): boolean {
  return response.status === 429;
}

/** Seconds from a `Retry-After` header (numeric form), or null when absent/unreadable. */
export function retryAfterSeconds(response: Pick<Response, "headers">): number | null {
  const raw = response.headers.get("Retry-After");
  if (!raw) return null;
  const seconds = Number(raw);
  return Number.isFinite(seconds) && seconds >= 0 ? seconds : null;
}

function backoffMs(response: Response, attempt: number): number {
  const fromHeader = retryAfterSeconds(response);
  const base = fromHeader !== null ? fromHeader * 1000 : 1000 * 2 ** (attempt - 1);
  const jitter = Math.random() * 250;
  return Math.min(MAX_BACKOFF_MS, Math.max(500, base) + jitter);
}

function wait(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function requestWithBackoff(url: string, init: RequestInit): Promise<Response> {
  for (let attempt = 1; ; attempt += 1) {
    const response = await fetch(url, init);
    if (!isRateLimited(response) || attempt >= MAX_RATE_LIMIT_TRIES) return response;
    await wait(backoffMs(response, attempt));
  }
}

// Identical GETs that are in flight at the same moment share one network request. This is what collapses the
// double effect run of React StrictMode (dev) and any two components asking for the same thing at once.
const inFlightGets = new Map<string, Promise<Response>>();

/**
 * fetch() against the backend with the Bearer token attached.
 * Returns the raw Response and never throws on HTTP status; callers keep their own `response.ok` checks.
 *
 * - HTTP 429 is retried (max 3 tries in total) honouring `Retry-After`; the last 429 is returned if it persists.
 * - Concurrent identical GETs are de-duplicated (each caller gets its own readable clone).
 */
export function authFetch(
  token: string,
  path: string,
  init: RequestInit = {}
): Promise<Response> {
  const headers = new Headers(init.headers);
  headers.set("Authorization", `Bearer ${token}`);
  const options: RequestInit = { ...init, headers };
  const url = `${API_BASE}${path}`;

  const method = (init.method ?? "GET").toUpperCase();
  if (method !== "GET" || init.signal) return requestWithBackoff(url, options);

  const key = `${token}\n${path}`;
  let shared = inFlightGets.get(key);
  if (!shared) {
    shared = requestWithBackoff(url, options);
    inFlightGets.set(key, shared);
    const release = () => {
      inFlightGets.delete(key);
    };
    shared.then(release, release);
  }
  return shared.then((response) => response.clone());
}

/** Message for a failed load: the rate-limit wording when the error carries an HTTP 429, else `fallback`. */
export function loadErrorMessage(error: unknown, fallback: string): string {
  return error instanceof Error && /\b429\b/.test(error.message) ? RATE_LIMIT_MESSAGE : fallback;
}
