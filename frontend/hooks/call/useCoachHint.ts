"use client";

import { useEffect, useRef, useState } from "react";

/**
 * Coach hint card state + the 8 s auto-hide timer. Moved verbatim from app/page.tsx.
 * Instantiated by `useCallSession` (in the page component); `showCoachHint` / `clearCoachHint` are handed to the
 * WebSocket message dispatcher, `coachHintsEnabledRef` is what the dispatcher checks.
 */
export function useCoachHint() {
  const [coachHint, setCoachHint] = useState<string>("");
  const [coachHintVisible, setCoachHintVisible] = useState<boolean>(false);
  const [coachHintsEnabled, setCoachHintsEnabled] = useState<boolean>(true);
  const coachHintTimerRef = useRef<number | null>(null);
  const coachHintsEnabledRef = useRef<boolean>(true);

  useEffect(() => {
    coachHintsEnabledRef.current = coachHintsEnabled;
  }, [coachHintsEnabled]);

  function clearCoachHint() {
    setCoachHintVisible(false);
    setCoachHint("");
    if (coachHintTimerRef.current) {
      window.clearTimeout(coachHintTimerRef.current);
      coachHintTimerRef.current = null;
    }
  }

  function showCoachHint(text: string) {
    if (!coachHintsEnabled) return;
    setCoachHint(text);
    setCoachHintVisible(true);
    if (coachHintTimerRef.current) {
      window.clearTimeout(coachHintTimerRef.current);
    }
    coachHintTimerRef.current = window.setTimeout(() => {
      setCoachHintVisible(false);
    }, 8000);
  }

  function toggleCoachHints() {
    setCoachHintsEnabled((prev) => {
      const next = !prev;
      if (!next) {
        clearCoachHint();
      }
      return next;
    });
  }

  return {
    coachHint,
    coachHintVisible,
    coachHintsEnabled,
    coachHintsEnabledRef,
    clearCoachHint,
    showCoachHint,
    toggleCoachHints,
  };
}
