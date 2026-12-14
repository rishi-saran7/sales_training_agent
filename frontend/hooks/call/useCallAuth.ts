"use client";

import { useEffect, useState } from "react";

import { API_BASE } from "@/lib/api";

export interface UseCallAuthParams {
  /** Latest access token (from the route gate's session; never empty here). */
  authToken: string;
  /** Pushes the token over the WebSocket (no-op unless the socket is OPEN). */
  sendAuthToken: (token: string) => void;
}

/**
 * Call-page identity extras. The session and the role are resolved (and redirects handled) by the route gate
 * before the call screen mounts, so this only (1) forwards every token the gate delivers to the socket, as the
 * old per-page `getSession` / `onAuthStateChange` effects did, and (2) loads the trainer / organisation shown
 * in the sidebar.
 */
export function useCallAuth({ authToken, sendAuthToken }: UseCallAuthParams) {
  const [trainerEmail, setTrainerEmail] = useState<string>("");
  const [organizationName, setOrganizationName] = useState<string>("");

  useEffect(() => {
    sendAuthToken(authToken);
    // sendAuthToken only reads the (stable) socket ref.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [authToken]);

  useEffect(() => {
    let active = true;

    async function loadTrainerInfo() {
      if (!authToken) return;
      try {
        const response = await fetch(`${API_BASE}/api/org/trainer`, {
          headers: { Authorization: `Bearer ${authToken}` },
        });
        if (!response.ok) return;
        const payload = await response.json();
        if (active) {
          setTrainerEmail(payload?.trainerEmail || "");
          setOrganizationName(payload?.organizationName || "");
        }
      } catch (err) {
        console.error("Failed to load trainer info", err);
      }
    }

    loadTrainerInfo();

    return () => {
      active = false;
    };
  }, [authToken]);

  return { trainerEmail, organizationName };
}
