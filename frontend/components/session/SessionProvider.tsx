"use client"

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react"
import type { MutableRefObject, ReactNode } from "react"

import { authFetch, isRateLimited, retryAfterSeconds } from "@/lib/api"
import { supabase } from "@/lib/supabaseClient"

export type Role = "admin" | "trainer" | "trainee" | "unknown"

/** Why the role is still unknown: nothing wrong yet, the backend is throttling us, or the lookup failed. */
export type RoleError = "none" | "rate_limited" | "failed"

export interface SessionContextValue {
  authToken: string
  /** Always holds the latest token, readable from long-lived callbacks (e.g. WebSocket handlers). */
  authTokenRef: MutableRefObject<string>
  authEmail: string
  userId: string
  /** True until Supabase has told us whether there is a session. */
  authLoading: boolean
  /** `"unknown"` until the backend answers (and if it cannot be determined); never a guess. */
  role: Role
  organizationName: string
  /** The trainee's trainer (shown in the sidebar on every page); "" for other roles or while unknown. */
  trainerEmail: string
  /** True until the first role lookup for the current user settles. */
  roleLoading: boolean
  roleError: RoleError
  /** Run the role lookup again (Retry button). */
  refetchRole: () => void
}

const SessionContext = createContext<SessionContextValue | null>(null)

/** Rate-limited lookups are retried on their own, never sooner than this and never later than the cap. */
const MIN_AUTO_RETRY_MS = 3_000
const MAX_AUTO_RETRY_MS = 30_000

interface RoleResult {
  role: Role
  organizationName: string
  error: RoleError
  retryAfterMs: number | null
}

/**
 * Role lookup: `GET /api/admin/me`, then (unless admin) `GET /api/org/me`. Roles are never read from the JWT.
 *
 * - admin/me answers `{ isAdmin: true }`  -> "admin"
 * - org/me role "trainer"                 -> "trainer"
 * - org/me answered, anything else (incl. no membership) -> "trainee"
 * - HTTP 429 (after the retries inside authFetch) -> unknown + `rate_limited`
 * - network error / any other non-OK org/me -> unknown + `failed`
 */
async function lookupRole(token: string): Promise<RoleResult> {
  const unknown = (error: RoleError, retryAfterMs: number | null = null): RoleResult => ({
    role: "unknown",
    organizationName: "",
    error,
    retryAfterMs,
  })
  try {
    const adminRes = await authFetch(token, "/api/admin/me")
    if (isRateLimited(adminRes)) {
      const seconds = retryAfterSeconds(adminRes)
      return unknown("rate_limited", seconds !== null ? seconds * 1000 : null)
    }
    if (adminRes.ok) {
      const adminData = await adminRes.json()
      if (adminData?.isAdmin) return { role: "admin", organizationName: "", error: "none", retryAfterMs: null }
    }
    const orgRes = await authFetch(token, "/api/org/me")
    if (isRateLimited(orgRes)) {
      const seconds = retryAfterSeconds(orgRes)
      return unknown("rate_limited", seconds !== null ? seconds * 1000 : null)
    }
    if (orgRes.ok) {
      const orgData = await orgRes.json()
      return {
        role: orgData?.role === "trainer" ? "trainer" : "trainee",
        organizationName: orgData?.organizationName || "",
        error: "none",
        retryAfterMs: null,
      }
    }
    return unknown("failed")
  } catch {
    return unknown("failed")
  }
}

/**
 * Resolves the Supabase session and the user's role ONCE for the whole app and shares them with the route gate,
 * the app shell and every page. Mounted in `Providers`, above the router's pages, so navigating between pages
 * never repeats the lookup. The role is looked up again only when a different user signs in (sign-in / sign-out);
 * a token refresh just updates the token that API calls use.
 */
export function SessionProvider({ children }: { children: ReactNode }) {
  const [authToken, setAuthToken] = useState("")
  const [authEmail, setAuthEmail] = useState("")
  const [userId, setUserId] = useState("")
  const [authLoading, setAuthLoading] = useState(true)
  const authTokenRef = useRef("")

  const [role, setRole] = useState<Role>("unknown")
  const [organizationName, setOrganizationName] = useState("")
  const [roleLoading, setRoleLoading] = useState(true)
  const [roleError, setRoleError] = useState<RoleError>("none")
  const [reloadKey, setReloadKey] = useState(0)
  const [trainerEmail, setTrainerEmail] = useState("")

  // ── Supabase session ────────────────────────────────────────────────────────
  useEffect(() => {
    let active = true

    function apply(session: { access_token: string; user: { id: string; email?: string | null } } | null) {
      if (!active) return
      if (!session) {
        authTokenRef.current = ""
        setAuthToken("")
        setAuthEmail("")
        setUserId("")
        setAuthLoading(false)
        return
      }
      authTokenRef.current = session.access_token
      setAuthToken(session.access_token)
      setAuthEmail(session.user.email || "")
      setUserId(session.user.id)
      setAuthLoading(false)
    }

    supabase.auth.getSession().then(({ data }) => apply(data.session))
    const { data: listener } = supabase.auth.onAuthStateChange((_event, session) => apply(session))

    return () => {
      active = false
      listener?.subscription.unsubscribe()
    }
  }, [])

  // ── Role lookup: once per signed-in user (or an explicit retry) ─────────────
  // The in-flight request is remembered per user so React StrictMode's second effect run (dev) joins it instead of
  // sending another pair of requests.
  const roleRequestRef = useRef<{ key: string; promise: Promise<RoleResult> } | null>(null)

  useEffect(() => {
    if (!userId) {
      // Signed out (or not yet known): forget the previous user's role so the next sign-in starts clean.
      roleRequestRef.current = null
      setRole("unknown")
      setOrganizationName("")
      setRoleError("none")
      setRoleLoading(true)
      return
    }

    let active = true
    let retryTimer: ReturnType<typeof setTimeout> | undefined
    const key = `${userId}:${reloadKey}`

    if (roleRequestRef.current?.key !== key) {
      roleRequestRef.current = { key, promise: lookupRole(authTokenRef.current) }
    }
    setRoleLoading(true)
    roleRequestRef.current.promise.then((result) => {
      if (!active) return
      setRole(result.role)
      setOrganizationName(result.organizationName)
      setRoleError(result.error)
      setRoleLoading(false)
      if (result.error === "rate_limited") {
        const delay = Math.min(MAX_AUTO_RETRY_MS, Math.max(MIN_AUTO_RETRY_MS, result.retryAfterMs ?? MIN_AUTO_RETRY_MS))
        retryTimer = setTimeout(() => setReloadKey((current) => current + 1), delay)
      }
    })

    return () => {
      active = false
      if (retryTimer) clearTimeout(retryTimer)
    }
  }, [userId, reloadKey])

  // ── Trainer shown in the sidebar: once per signed-in trainee ────────────────
  // Previously only the call screen fetched this (on every mount and token refresh); now the sidebar has it on every
  // page from this one request. The request is remembered per user so StrictMode's second effect run joins it.
  const trainerRequestRef = useRef<string>("")
  const currentUserRef = useRef<string>("")
  currentUserRef.current = userId
  useEffect(() => {
    if (!userId) {
      trainerRequestRef.current = ""
      setTrainerEmail("")
      return
    }
    if (role !== "trainee" || trainerRequestRef.current === userId) return
    trainerRequestRef.current = userId
    authFetch(authTokenRef.current, "/api/org/trainer")
      .then((response) => (response.ok ? response.json() : null))
      .then((payload) => {
        if (currentUserRef.current === userId) setTrainerEmail(payload?.trainerEmail || "")
      })
      .catch(() => {
        // The sidebar simply omits the trainer line; nothing else depends on it.
      })
  }, [userId, role])

  const refetchRole = useCallback(() => {
    setReloadKey((current) => current + 1)
  }, [])

  const value = useMemo<SessionContextValue>(
    () => ({
      authToken,
      authTokenRef,
      authEmail,
      userId,
      authLoading,
      role,
      organizationName,
      trainerEmail,
      roleLoading,
      roleError,
      refetchRole,
    }),
    [authToken, authEmail, userId, authLoading, role, organizationName, trainerEmail, roleLoading, roleError, refetchRole]
  )

  return <SessionContext.Provider value={value}>{children}</SessionContext.Provider>
}

export function useSessionContext(): SessionContextValue {
  const value = useContext(SessionContext)
  if (!value) throw new Error("useSessionContext must be used inside <SessionProvider>")
  return value
}
