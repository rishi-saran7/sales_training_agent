// Same env var and fallback every page uses today.
export const API_BASE =
  process.env.NEXT_PUBLIC_API_BASE || "http://localhost:3001";

/**
 * fetch() against the backend with the Bearer token attached.
 * Returns the raw Response and never throws on HTTP status; callers keep their own `response.ok` checks.
 */
export function authFetch(
  token: string,
  path: string,
  init: RequestInit = {}
): Promise<Response> {
  const headers = new Headers(init.headers);
  headers.set("Authorization", `Bearer ${token}`);
  return fetch(`${API_BASE}${path}`, { ...init, headers });
}
