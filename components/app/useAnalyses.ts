"use client";

import { useEffect, useState } from "react";
import { isUnderwritingResult, type AnalysisView } from "@arca/contracts";

import { useApp, useFailure } from "@/components/app/AppContext";
import { adaptScore } from "@arca/contracts";
import { listAnalyses } from "@/lib/app/client";
import type { TierName } from "@/lib/score-tiers";

/**
 * The organization's claimed analyses, from the API (DN-10). An unpaid organization answers 402 here, and useFailure
 * sends the page to billing. Newest first.
 */
export function useAnalyses(): { analyses: AnalysisView[] | null; error: string | null } {
  const { org } = useApp();
  const fail = useFailure();
  const [analyses, setAnalyses] = useState<AnalysisView[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    listAnalyses(org.id)
      .then(list => {
        if (!cancelled) setAnalyses([...list].sort((a, b) => b.claimedAt.localeCompare(a.claimedAt)));
      })
      .catch((cause: unknown) => {
        if (!cancelled) setError(fail(cause));
      });
    return () => {
      cancelled = true;
    };
  }, [org.id, fail]);

  return { analyses, error };
}

/** A declined assessment: like /assessment/results, nothing here shows its score, tier, categories or points. */
export function isDeclined(analysis: AnalysisView): boolean {
  const { assessment } = analysis;
  return assessment !== null && isUnderwritingResult(assessment) && assessment.outcome.type === "declined";
}

/** What the list and the compare panel show in place of the tier of a declined assessment. */
export const DECLINED_LABEL = "Not yet";

/** The headline numbers of an analysis: the assessment's when there is one, otherwise the scan's, as AnalysisCard shows. */
export function headline(analysis: AnalysisView): {
  score: number | null; tier: TierName; kind: "Scan and assessment" | "Scan only"; declined: boolean;
} {
  if (isDeclined(analysis)) return { score: null, tier: "UNKNOWN", kind: "Scan and assessment", declined: true };
  if (analysis.assessment) {
    return { score: analysis.assessment.compositeScore, tier: analysis.assessment.tier, kind: "Scan and assessment", declined: false };
  }
  const scan = adaptScore(analysis.layer1, analysis.scanStatus);
  // No score on /score (an unreadable website, or too little evidence to rate): no number and no risk tier here either
  // (AnalysisCard does the same).
  if (scan.notRated) return { score: null, tier: "UNKNOWN", kind: "Scan only", declined: false };
  return { score: scan.score, tier: scan.tier, kind: "Scan only", declined: false };
}
