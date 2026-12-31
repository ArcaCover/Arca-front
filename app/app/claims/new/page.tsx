"use client";

import { useEffect, useState } from "react";
import { usePathname, useRouter } from "next/navigation";

import CannotReport from "@/components/app/claims/CannotReport";
import { BackToClaims, ClaimPageSkeleton } from "@/components/app/claims/ClaimPageSkeleton";
import ReportForm from "@/components/app/claims/ReportForm";
import { useClaims } from "@/components/app/claims/useClaims";
import { CardSkeleton, LoadFailed, PageHeader } from "@/components/app/ui";

export default function NewClaimPage() {
  const router = useRouter();
  const pathname = usePathname();
  // Once a draft exists the form puts its address in the bar, and the router still draws this page under it. Going back to that entry
  // of the history mounts this page again, with a blank form at the address of a draft: that address is opened instead.
  const [draftAddress] = useState(() => (pathname === "/app/claims/new" ? null : pathname));
  useEffect(() => {
    if (draftAddress) router.replace(draftAddress);
  }, [draftAddress, router]);

  return draftAddress ? <ClaimPageSkeleton /> : <NewReport />;
}

function NewReport() {
  const router = useRouter();
  // Asked before the form, so nobody fills it in to be told at the end that they cannot send it.
  const { list, failure, retry } = useClaims();

  if (list?.canOpen) {
    return (
      <>
        <BackToClaims />
        <ReportForm draft={null} onSubmitted={claim => router.replace(`/app/claims/${claim.id}`)} />
      </>
    );
  }
  return (
    <>
      <BackToClaims />
      <PageHeader title="Report an incident" />
      {failure ? (
        <LoadFailed message={failure} onRetry={retry} />
      ) : list ? (
        <CannotReport title="You can't report an incident from this account" />
      ) : (
        <CardSkeleton label="Loading the form…" rows={5} className="max-w-3xl" />
      )}
    </>
  );
}
