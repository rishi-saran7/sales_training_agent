"use client"

import { useEffect } from "react"
import type { MutableRefObject, ReactNode } from "react"
import { useRouter } from "next/navigation"

import { BrandLoader } from "@/components/layout/BrandLoader"
import { ErrorState } from "@/components/feedback/ErrorState"
import { useAuthSession } from "@/hooks/useAuthSession"
import { RATE_LIMIT_MESSAGE } from "@/lib/api"
import { useRole } from "@/hooks/useRole"
import type { Role } from "@/hooks/useRole"

type KnownRole = Exclude<Role, "unknown">

/** Everything a protected page needs, handed to it only once the gate has let the user in. */
export interface GateSession {
  authToken: string
  authTokenRef: MutableRefObject<string>
  authEmail: string
  userId: string
  role: KnownRole
  organizationName: string
}

export interface RouteGateProps {
  /** Roles allowed on this route. */
  allow: readonly KnownRole[]
  /** Where each role that is NOT allowed is sent. */
  redirects: Partial<Record<KnownRole, string>>
  children: (session: GateSession) => ReactNode
}

/**
 * Guards a protected route. Renders ONLY the full-screen loader until the Supabase session and the
 * role are both known, keeps showing the loader while a redirect is pending, and renders `children`
 * only for an authenticated user whose role is allowed here. Nothing of the page (markup, effects,
 * sockets, data fetches) exists before that point.
 *
 * - no session            -> loader; this gate sends the user to /login
 * - role lookup running   -> loader
 * - role lookup failed    -> error state with a retry (never a guess, never a half-rendered page)
 * - role not allowed      -> loader; replaced by `redirects[role]`
 */
export function RouteGate({ allow, redirects, children }: RouteGateProps) {
  const router = useRouter()
  const { authToken, authTokenRef, authEmail, userId, authLoading } = useAuthSession()
  const { role, organizationName, loading: roleLoading, error: roleError, refetch } = useRole()

  const signedOut = !authLoading && !authToken
  useEffect(() => {
    if (signedOut) router.push("/login")
  }, [signedOut, router])

  const redirectTo =
    !authLoading && authToken && !roleLoading && role !== "unknown" && !allow.includes(role)
      ? redirects[role] ?? null
      : null

  useEffect(() => {
    if (redirectTo) router.replace(redirectTo)
  }, [redirectTo, router])

  if (authLoading || !authToken) {
    return <BrandLoader label={authLoading ? "Loading…" : "Redirecting to log in…"} />
  }
  if (roleLoading) return <BrandLoader label="Checking your account…" />
  if (role === "unknown") {
    const rateLimited = roleError === "rate_limited"
    return (
      <div className="flex min-h-dvh items-center justify-center bg-background px-4">
        <ErrorState
          className="w-full max-w-md"
          title={rateLimited ? RATE_LIMIT_MESSAGE : "Couldn't verify your account"}
          message={
            rateLimited
              ? "The server is asking us to slow down. We'll try again automatically in a few seconds."
              : "We couldn't reach the server to check your access. Check your connection and try again."
          }
          onRetry={refetch}
        />
      </div>
    )
  }
  if (!allow.includes(role)) return <BrandLoader label="Redirecting…" />

  return <>{children({ authToken, authTokenRef, authEmail, userId, role, organizationName })}</>
}
