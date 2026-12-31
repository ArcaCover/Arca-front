"use client";

import { useCallback, useEffect, useState } from "react";
import type { InsuredClaimList } from "@arca/contracts";

import { useApp, useFailure } from "@/components/app/AppContext";
import { listClaims } from "@/lib/app/claims-client";

/** The organization's claims, and whether this person can report one now. null while they load, or when they could not be read. */
export function useClaims(): { list: InsuredClaimList | null; failure: string | null; retry: () => void } {
  const { org } = useApp();
  const fail = useFailure();
  const [list, setList] = useState<InsuredClaimList | null>(null);
  const [failure, setFailure] = useState<string | null>(null);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let cancelled = false;
    Promise.resolve()
      .then(() => listClaims(org.id))
      .then(answer => {
        if (!cancelled) setList(answer);
      })
      .catch((cause: unknown) => {
        if (!cancelled) setFailure(fail(cause));
      });
    return () => {
      cancelled = true;
    };
  }, [org.id, fail, attempt]);

  const retry = useCallback(() => {
    setFailure(null);
    setAttempt(value => value + 1);
  }, []);
  return { list, failure, retry };
}
