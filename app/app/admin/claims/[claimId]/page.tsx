"use client";

import { useParams } from "next/navigation";

import CasePage from "@/components/app/claims-console/CasePage";

export default function OpsClaimPage() {
  const { claimId } = useParams<{ claimId: string }>();
  // Keyed by the case, so nothing typed on one can be sent to another.
  return <CasePage key={claimId} claimId={claimId} />;
}
