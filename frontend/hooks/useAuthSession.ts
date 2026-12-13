"use client";

import { useEffect, useRef, useState } from "react";
import type { MutableRefObject } from "react";
import { useRouter } from "next/navigation";

import { supabase } from "@/lib/supabaseClient";

export interface UseAuthSessionOptions {
  /**
   * Called with the access token every time a session is delivered (initial `getSession` and every
   * `onAuthStateChange` event), after the token ref/state have been updated and before
   * `authLoading` flips to false. The latest callback is always used; changing it never re-runs
   * the auth effect.
   */
  onToken?: (token: string) => void;
}

export interface AuthSession {
  authToken: string;
  /** Always holds the latest token, readable from long-lived callbacks (e.g. WebSocket handlers). */
  authTokenRef: MutableRefObject<string>;
  authEmail: string;
  userId: string;
  authLoading: boolean;
}

/**
 * Supabase session for client pages. Same semantics as the per-page effect it replaces:
 * `getSession()` + `onAuthStateChange`, redirect to `/login` when there is no session,
 * effect keyed on `[router]` only.
 */
export function useAuthSession(options: UseAuthSessionOptions = {}): AuthSession {
  const router = useRouter();
  const [authToken, setAuthToken] = useState<string>("");
  const [authEmail, setAuthEmail] = useState<string>("");
  const [userId, setUserId] = useState<string>("");
  const [authLoading, setAuthLoading] = useState<boolean>(true);
  const authTokenRef = useRef<string>("");

  const onTokenRef = useRef<UseAuthSessionOptions["onToken"]>(options.onToken);
  onTokenRef.current = options.onToken;

  useEffect(() => {
    let active = true;

    supabase.auth.getSession().then(({ data }) => {
      if (!active) return;
      const session = data.session;
      if (!session) {
        authTokenRef.current = "";
        setAuthToken("");
        setUserId("");
        setAuthLoading(false);
        router.push("/login");
        return;
      }
      authTokenRef.current = session.access_token;
      setAuthToken(session.access_token);
      setAuthEmail(session.user.email || "");
      setUserId(session.user.id);
      onTokenRef.current?.(session.access_token);
      setAuthLoading(false);
    });

    const { data: authListener } = supabase.auth.onAuthStateChange((_event, session) => {
      if (!session) {
        authTokenRef.current = "";
        setAuthToken("");
        setUserId("");
        setAuthLoading(false);
        router.push("/login");
        return;
      }
      authTokenRef.current = session.access_token;
      setAuthToken(session.access_token);
      setAuthEmail(session.user.email || "");
      setUserId(session.user.id);
      onTokenRef.current?.(session.access_token);
      setAuthLoading(false);
    });

    return () => {
      active = false;
      authListener?.subscription.unsubscribe();
    };
  }, [router]);

  return { authToken, authTokenRef, authEmail, userId, authLoading };
}
