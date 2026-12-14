"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";

import { supabase } from "@/lib/supabaseClient";

/**
 * For /login and /signup: `true` until it is known there is no session. While it is `true` the page
 * should render only the loader; when a session already exists the user is sent to `/` (the same
 * destination as a successful login) and the loader stays up, so the form never flashes.
 */
export function useRedirectIfSignedIn(): boolean {
  const router = useRouter();
  const [checking, setChecking] = useState<boolean>(true);

  useEffect(() => {
    let active = true;
    supabase.auth.getSession().then(({ data }) => {
      if (!active) return;
      if (data.session) {
        router.replace("/");
        return;
      }
      setChecking(false);
    });
    return () => {
      active = false;
    };
  }, [router]);

  return checking;
}
