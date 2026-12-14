"use client";

import { useEffect, useState } from "react";
import type { MutableRefObject } from "react";
import { useRouter } from "next/navigation";

import { API_BASE } from "@/lib/api";
import { supabase } from "@/lib/supabaseClient";

export interface UseCallAuthParams {
  authTokenRef: MutableRefObject<string>;
  /** Pushes the token over the WebSocket (no-op unless the socket is OPEN). */
  sendAuthToken: (token: string) => void;
}

/**
 * The call page's own auth / role-redirect / trainer-info effects, moved verbatim from app/page.tsx
 * (the page has not been migrated to `useAuthSession` yet — that belongs to Part B).
 */
export function useCallAuth({ authTokenRef, sendAuthToken }: UseCallAuthParams) {
  const router = useRouter();
  const [authLoading, setAuthLoading] = useState<boolean>(true);
  const [roleChecking, setRoleChecking] = useState<boolean>(true);
  const [authToken, setAuthToken] = useState<string>("");
  const [authEmail, setAuthEmail] = useState<string>("");
  const [trainerEmail, setTrainerEmail] = useState<string>("");
  const [organizationName, setOrganizationName] = useState<string>("");

  useEffect(() => {
    let active = true;

    async function redirectIfRole() {
      if (authLoading) return;
      if (!authToken) {
        if (active) setRoleChecking(false);
        return;
      }

      try {
        const adminResponse = await fetch(`${API_BASE}/api/admin/me`, {
          headers: { Authorization: `Bearer ${authToken}` },
        });
        if (active && adminResponse.ok) {
          router.replace("/admin");
          return;
        }

        const orgResponse = await fetch(`${API_BASE}/api/org/me`, {
          headers: { Authorization: `Bearer ${authToken}` },
        });
        if (active && orgResponse.ok) {
          const payload = await orgResponse.json();
          if (payload?.role === "trainer") {
            router.replace("/analytics");
            return;
          }
        }
      } catch (err) {
        console.error("Failed to check role status", err);
      } finally {
        if (active) setRoleChecking(false);
      }
    }

    redirectIfRole();

    return () => {
      active = false;
    };
  }, [authLoading, authToken, router]);

  useEffect(() => {
    let active = true;

    supabase.auth.getSession().then(({ data }) => {
      if (!active) return;
      const session = data.session;
      if (!session) {
        setAuthLoading(false);
        setAuthToken("");
        setTrainerEmail("");
        setOrganizationName("");
        router.push("/login");
        return;
      }
      authTokenRef.current = session.access_token;
      setAuthToken(session.access_token);
      setAuthEmail(session.user.email || "");
      setTrainerEmail("");
      setOrganizationName("");
      sendAuthToken(session.access_token);
      setAuthLoading(false);
    });

    const { data: authListener } = supabase.auth.onAuthStateChange((_event, session) => {
      if (!session) {
        authTokenRef.current = "";
        setAuthToken("");
        setTrainerEmail("");
        setOrganizationName("");
        setAuthLoading(false);
        router.push("/login");
        return;
      }
      authTokenRef.current = session.access_token;
      setAuthToken(session.access_token);
      setAuthEmail(session.user.email || "");
      setTrainerEmail("");
      setOrganizationName("");
      sendAuthToken(session.access_token);
      setAuthLoading(false);
    });

    return () => {
      active = false;
      authListener?.subscription.unsubscribe();
    };
  }, [router]);

  useEffect(() => {
    let active = true;

    async function loadTrainerInfo() {
      if (authLoading || !authToken) return;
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
  }, [authLoading, authToken]);

  return { authLoading, roleChecking, authToken, authEmail, trainerEmail, organizationName };
}
