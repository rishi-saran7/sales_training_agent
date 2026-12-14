"use client";

import { useSessionContext } from "@/components/session/SessionProvider";
import type { Role, RoleError } from "@/components/session/SessionProvider";

export type { Role, RoleError };

export interface RoleState {
  /** `"unknown"` until the backend answers (and if it cannot be determined); never a guess. */
  role: Role;
  organizationName: string;
  /** True until the first lookup settles. */
  loading: boolean;
  /** Why `role` is still `"unknown"` once loading is over. */
  error: RoleError;
  /** Re-run the lookup (e.g. from a Retry button after it failed). */
  refetch: () => void;
}

/**
 * The signed-in user's role, read from the app-wide `SessionProvider`. The lookup
 * (`GET /api/admin/me`, then `GET /api/org/me` unless admin) runs once per signed-in user, not once per page.
 */
export function useRole(): RoleState {
  const { role, organizationName, roleLoading, roleError, refetchRole } = useSessionContext();
  return { role, organizationName, loading: roleLoading, error: roleError, refetch: refetchRole };
}
