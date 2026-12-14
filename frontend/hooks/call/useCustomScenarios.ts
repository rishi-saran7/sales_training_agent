"use client";

import { useEffect, useState } from "react";

import { API_BASE } from "@/lib/api";
import type { CustomScenarioItem } from "@/lib/types";

export interface UseCustomScenariosParams {
  authToken: string;
}

/** Custom scenarios available to this trainee (GET /api/scenarios, failures are silent). Moved verbatim from app/page.tsx. */
export function useCustomScenarios({ authToken }: UseCustomScenariosParams) {
  const [customScenarios, setCustomScenarios] = useState<CustomScenarioItem[]>([]);

  useEffect(() => {
    let active = true;

    async function fetchCustomScenarios() {
      if (!authToken) return;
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
  }, [authToken]);

  return { customScenarios };
}
