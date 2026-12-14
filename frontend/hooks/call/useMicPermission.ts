"use client";

import { useEffect, useRef, useState } from "react";
import type { MutableRefObject } from "react";

/** `unsupported` = this browser cannot tell us (e.g. Safari): fall back to simply trying getUserMedia. */
export type MicPermission = "granted" | "denied" | "prompt" | "unsupported";

export interface MicPermissionState {
  permission: MicPermission;
  /** Always the latest value; safe to read inside a click handler without an extra await. */
  permissionRef: MutableRefObject<MicPermission>;
  /** True once the browser has told us the state at least once. */
  known: boolean;
  /** True once the state CHANGED after the first reading (the user flipped the site setting). */
  changedLive: boolean;
}

/**
 * Tracks the browser's microphone permission (`navigator.permissions`) and keeps it live: the `change` event fires
 * when the user blocks or allows the microphone in the site settings, without a reload.
 */
export function useMicPermission(): MicPermissionState {
  const [permission, setPermission] = useState<MicPermission>("unsupported");
  const [known, setKnown] = useState(false);
  const [changedLive, setChangedLive] = useState(false);
  const permissionRef = useRef<MicPermission>("unsupported");

  useEffect(() => {
    let active = true;
    let status: PermissionStatus | null = null;
    let first = true;

    function apply(next: PermissionState) {
      if (!active) return;
      permissionRef.current = next;
      setPermission(next);
      setKnown(true);
      if (!first) setChangedLive(true);
      first = false;
    }
    const onChange = () => {
      if (status) apply(status.state);
    };

    if (typeof navigator === "undefined" || !navigator.permissions?.query) return;
    navigator.permissions
      // "microphone" is valid in Chrome/Edge/Firefox; browsers that do not know it reject (handled below).
      .query({ name: "microphone" as PermissionName })
      .then((result) => {
        if (!active) return;
        status = result;
        apply(result.state);
        result.addEventListener("change", onChange);
      })
      .catch(() => {
        // Not supported: stay on "unsupported".
      });

    return () => {
      active = false;
      status?.removeEventListener("change", onChange);
    };
  }, []);

  return { permission, permissionRef, known, changedLive };
}
