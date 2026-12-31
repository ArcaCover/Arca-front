"use client";

import { useParams } from "next/navigation";

import ClaimPage from "@/components/app/claims/ClaimPage";

export default function FirmClaimPage() {
  const { claimId } = useParams<{ claimId: string }>();
  // Keyed, so a notice that opens another claim from here starts clean: nothing typed about one can be sent on the other.
  return <ClaimPage key={claimId} claimId={claimId} />;
}
