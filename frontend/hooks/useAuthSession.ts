"use client";

import type { MutableRefObject } from "react";

import { useSessionContext } from "@/components/session/SessionProvider";

export interface AuthSession {
  authToken: string;
  /** Always holds the latest token, readable from long-lived callbacks (e.g. WebSocket handlers). */
  authTokenRef: MutableRefObject<string>;
  authEmail: string;
  userId: string;
  authLoading: boolean;
}

/**
 * The Supabase session, read from the app-wide `SessionProvider` (resolved once, shared by every page).
 * Redirecting a signed-out visitor to `/login` is the route gate's job, not this hook's.
 */
export function useAuthSession(): AuthSession {
  const { authToken, authTokenRef, authEmail, userId, authLoading } = useSessionContext();
  return { authToken, authTokenRef, authEmail, userId, authLoading };
}
