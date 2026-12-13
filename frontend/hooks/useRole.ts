"use client";

import { useCallback, useEffect, useState } from "react";

import { authFetch } from "@/lib/api";

export type Role = "admin" | "trainer" | "trainee" | "unknown";

export interface RoleState {
  /** `"unknown"` until the backend answers (and if it cannot be determined); never a guess. */
  role: Role;
  organizationName: string;
  /** True until the first lookup settles. Token refreshes re-check silently (no flicker). */
  loading: boolean;
  /** Re-run the lookup (e.g. from a Retry button after it failed). */
  refetch: () => void;
}

/**
 * Role lookup: `GET /api/admin/me`, then (unless admin) `GET /api/org/me` — same calls and order
 * the pages make today. Roles are never read from the JWT.
 *
 * - admin/me answers `{ isAdmin: true }`  -> "admin"
 * - org/me role "trainer"                 -> "trainer"
 * - org/me answered, anything else (incl. no membership) -> "trainee" (what the pages fall through to)
 * - network error / non-OK org/me         -> stays "unknown" with `loading: false`
 */
export function useRole(authToken: string): RoleState {
  const [state, setState] = useState<Omit<RoleState, "refetch">>({
    role: "unknown",
    organizationName: "",
    loading: true,
  });
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    if (!authToken) return;
    let active = true;

    async function resolveRole() {
      try {
        const adminRes = await authFetch(authToken, "/api/admin/me");
        if (adminRes.ok) {
          const adminData = await adminRes.json();
          if (adminData?.isAdmin) {
            if (active) setState({ role: "admin", organizationName: "", loading: false });
            return;
          }
        }
        const orgRes = await authFetch(authToken, "/api/org/me");
        if (orgRes.ok) {
          const orgData = await orgRes.json();
          if (active) {
            setState({
              role: orgData?.role === "trainer" ? "trainer" : "trainee",
              organizationName: orgData?.organizationName || "",
              loading: false,
            });
          }
          return;
        }
        if (active) setState((prev) => ({ ...prev, loading: false }));
      } catch {
        if (active) setState((prev) => ({ ...prev, loading: false }));
      }
    }

    resolveRole();
    return () => {
      active = false;
    };
  }, [authToken, reloadKey]);

  const refetch = useCallback(() => {
    setState((prev) => ({ ...prev, loading: true }));
    setReloadKey((key) => key + 1);
  }, []);

  return { ...state, refetch };
}
