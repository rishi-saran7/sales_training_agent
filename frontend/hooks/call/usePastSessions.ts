"use client";

import { useEffect, useState } from "react";
import type { MutableRefObject } from "react";
import { useRouter } from "next/navigation";

import { API_BASE } from "@/lib/api";
import type { PastSession } from "@/lib/types";

export interface UsePastSessionsParams {
  authTokenRef: MutableRefObject<string>;
}

/**
 * Past sessions list, latest-session lookup (for the feedback screen's Download button) and the PDF report
 * download. Moved verbatim from app/page.tsx.
 */
export function usePastSessions({ authTokenRef }: UsePastSessionsParams) {
  const router = useRouter();
  const [latestSessionId, setLatestSessionId] = useState<string | number | null>(null);
  const [pastSessions, setPastSessions] = useState<PastSession[]>([]);
  const [sessionsLoading, setSessionsLoading] = useState<boolean>(false);
  const [sessionsError, setSessionsError] = useState<string>("");
  const [sessionsVisible, setSessionsVisible] = useState<boolean>(false);

  async function loadPastSessions() {
    if (sessionsLoading) return;
    // PHASE5B: without a token there is nothing to load. Show the (empty) list instead of leaving the
    // loading state stuck; the route gate is what sends a signed-out user to /login.
    if (!authTokenRef.current) {
      setSessionsVisible(true);
      return;
    }
    setSessionsLoading(true);
    setSessionsError("");

    try {
      const response = await fetch(`${API_BASE}/api/sessions`, {
        headers: {
          Authorization: `Bearer ${authTokenRef.current}`,
        },
      });
      if (!response.ok) {
        throw new Error(`Request failed with ${response.status}`);
      }
      const data = await response.json();
      const sessions = Array.isArray(data?.sessions) ? data.sessions : [];
      setPastSessions(sessions);
      setSessionsVisible(true);
    } catch (err) {
      console.error("Failed to load sessions", err);
      setSessionsError("Failed to load sessions");
    } finally {
      setSessionsLoading(false);
    }
  }

  // The "Recent sessions" card loads the list as soon as the call screen mounts.
  useEffect(() => {
    void loadPastSessions();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function fetchLatestSessionId() {
    if (!authTokenRef.current) return;

    try {
      const response = await fetch(`${API_BASE}/api/sessions`, {
        headers: {
          Authorization: `Bearer ${authTokenRef.current}`,
        },
      });
      if (!response.ok) {
        throw new Error(`Request failed with ${response.status}`);
      }
      const data = await response.json();
      const sessions = Array.isArray(data?.sessions) ? data.sessions : [];
      if (sessions.length > 0) {
        setLatestSessionId(sessions[0].id);
      }
    } catch (err) {
      console.error("Failed to fetch latest session", err);
    }
  }

  async function downloadReport(sessionId: string | number) {
    if (!authTokenRef.current) {
      router.push("/login");
      return;
    }

    try {
      const response = await fetch(`${API_BASE}/api/report/${sessionId}`, {
        headers: {
          Authorization: `Bearer ${authTokenRef.current}`,
        },
      });
      if (!response.ok) {
        throw new Error(`Request failed with ${response.status}`);
      }

      const blob = await response.blob();
      const url = window.URL.createObjectURL(blob);
      const anchor = document.createElement("a");
      anchor.href = url;
      anchor.download = `performance-report-${sessionId}.pdf`;
      document.body.appendChild(anchor);
      anchor.click();
      anchor.remove();
      window.URL.revokeObjectURL(url);
    } catch (err) {
      console.error("Failed to download report", err);
      setSessionsError("Failed to download report");
    }
  }

  return {
    latestSessionId,
    setLatestSessionId,
    pastSessions,
    sessionsLoading,
    sessionsError,
    sessionsVisible,
    loadPastSessions,
    fetchLatestSessionId,
    downloadReport,
  };
}
