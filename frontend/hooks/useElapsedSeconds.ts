"use client";

import { useEffect, useState } from "react";

/** UI-only stopwatch: counts whole seconds while `active`, restarts from 0 each time it becomes active. */
export function useElapsedSeconds(active: boolean): number {
  const [seconds, setSeconds] = useState<number>(0);

  useEffect(() => {
    if (!active) return;
    setSeconds(0);
    const startedAt = Date.now();
    const timer = window.setInterval(() => {
      setSeconds(Math.floor((Date.now() - startedAt) / 1000));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [active]);

  return active ? seconds : 0;
}

/** 83 -> "01:23". */
export function formatClock(totalSeconds: number): string {
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;
  return `${String(minutes).padStart(2, "0")}:${String(seconds).padStart(2, "0")}`;
}
