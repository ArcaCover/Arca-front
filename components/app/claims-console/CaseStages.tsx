"use client";

import type { OpsClaimCommand, OpsClaimCommandType, OpsClaimDetail } from "@arca/contracts";

// Task 5 of docs/superpowers/plans/2026-12-31-insurance-claims-front.md writes this.
export default function CaseStages(_props: {
  claim: OpsClaimDetail;
  busy: OpsClaimCommandType | null;
  run: (command: OpsClaimCommand) => Promise<boolean>;
}) {
  return null;
}
