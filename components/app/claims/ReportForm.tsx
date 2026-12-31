"use client";

import type { InsuredClaimView } from "@arca/contracts";

export type FullClaim = Extract<InsuredClaimView, { access: "full" }>;

// Task 1 of docs/superpowers/plans/2026-12-31-insurance-claims-front.md writes this.
export default function ReportForm(_props: { draft: FullClaim | null; onSubmitted: (claim: InsuredClaimView) => void }) {
  return null;
}
