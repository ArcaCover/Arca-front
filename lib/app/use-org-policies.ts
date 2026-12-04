"use client";

import { useEffect, useState } from "react";
import type { PolicyView } from "@arca/contracts";

import { useApp, useFailure } from "@/components/app/AppContext";
import { listPolicies } from "@/lib/app/client";

/**
 * The organization's issued policies, from GET /orgs/:id/policies (contracts 0.7.0): the same on any tab, device or day. The route
 * needs no paid access, so an expired policy still shows. null while loading; an empty list when the organization has none.
 */
export function useOrgPolicies(): { policies: PolicyView[] | null; error: string | null } {
  const { org } = useApp();
  const fail = useFailure();
  const [policies, setPolicies] = useState<PolicyView[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    Promise.resolve()
      .then(() => listPolicies(org.id))
      .then(list => {
        if (!cancelled) setPolicies(Array.isArray(list) ? list : []);
      })
      .catch((cause: unknown) => {
        if (!cancelled) setError(fail(cause));
      });
    return () => {
      cancelled = true;
    };
  }, [org.id, fail]);

  return { policies, error };
}
