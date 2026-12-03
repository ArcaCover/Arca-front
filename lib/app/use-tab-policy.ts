"use client";

import { useEffect, useState } from "react";
import type { Policy } from "@arca/contracts";

import { getPolicy } from "@/lib/api/client";
import { recallSession } from "@/lib/api/session";
import { recallChoice } from "@/lib/checkout";

// The policy bought in this tab, read from the API with the scan's session (contracts 0.7.0). The webapp's own contract has no
// policies yet, so another tab or device shows the page without it.
export function useTabPolicy(): Policy | null {
  const [policy, setPolicy] = useState<Policy | null>(null);
  useEffect(() => {
    let cancelled = false;
    const choice = recallChoice();
    const token = choice ? recallSession(choice.scanId) : null;
    if (!choice || !token) return;
    getPolicy(choice.assessmentId, token)
      .then(found => {
        if (!cancelled && found.status === "issued" && found.policyNumber) setPolicy(found);
      })
      .catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, []);
  return policy;
}
