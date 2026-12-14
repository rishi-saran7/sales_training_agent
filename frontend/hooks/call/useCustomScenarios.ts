"use client";

import { useEffect, useState } from "react";

import { API_BASE } from "@/lib/api";
import type { CustomScenarioItem } from "@/lib/types";

export interface UseCustomScenariosParams {
  authLoading: boolean;
  authToken: string;
}

/** Custom scenarios available to this trainee (GET /api/scenarios, failures are silent). Moved verbatim from app/page.tsx. */
export function useCustomScenarios({ authLoading, authToken }: UseCustomScenariosParams) {
  const [customScenarios, setCustomScenarios] = useState<CustomScenarioItem[]>([]);

  useEffect(() => {
    let active = true;

    async function fetchCustomScenarios() {
      if (authLoading || !authToken) return;
      try {
        const res = await fetch(`${API_BASE}/api/scenarios`, {
          headers: { Authorization: `Bearer ${authToken}` },
        });
        if (!res.ok) return;
        const payload = await res.json();
        if (active) {
          setCustomScenarios(Array.isArray(payload?.scenarios) ? payload.scenarios : []);
        }
      } catch {
        // silently ignore
      }
    }

    fetchCustomScenarios();

    return () => {
      active = false;
    };
  }, [authLoading, authToken]);

  return { customScenarios };
}
