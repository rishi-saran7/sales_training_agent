"use client";

import { useEffect } from "react";

import { useSessionContext } from "@/components/session/SessionProvider";

export interface UseCallAuthParams {
  /** Latest access token (from the route gate's session; never empty here). */
  authToken: string;
  /** Pushes the token over the WebSocket (no-op unless the socket is OPEN). */
  sendAuthToken: (token: string) => void;
}

/**
 * Call-page identity extras. The session and the role are resolved (and redirects handled) by the route gate
 * before the call screen mounts, so this only (1) forwards every token the gate delivers to the socket, as the
 * old per-page `getSession` / `onAuthStateChange` effects did, and (2) exposes the trainer / organization shown
 * in the sidebar.
 */
export function useCallAuth({ authToken, sendAuthToken }: UseCallAuthParams) {
  // The trainer and organization come from the shared session (one request per sign-in, shown in the sidebar on
  // every page), not from a fetch of their own.
  const { trainerEmail, organizationName } = useSessionContext();

  useEffect(() => {
    sendAuthToken(authToken);
    // sendAuthToken only reads the (stable) socket ref.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [authToken]);

  return { trainerEmail, organizationName };
}
