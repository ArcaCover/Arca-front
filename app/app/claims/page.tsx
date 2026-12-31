"use client";

import Link from "next/link";
import { FileWarning } from "lucide-react";
import { can, type InsuredClaimSummary } from "@arca/contracts";

import { useApp } from "@/components/app/AppContext";
import CannotReport from "@/components/app/claims/CannotReport";
import { useClaims } from "@/components/app/claims/useClaims";
import {
  Badge, EmptyState, LoadFailed, PageHeader, ReadOnlyNotice, RowsSkeleton, SkeletonRegion, buttonClass,
} from "@/components/app/ui";
import { CLAIM_LABEL_TONE, formatDay, formatMomentDay } from "@/lib/app/claims";

export default function ClaimsPage() {
  const { org } = useApp();
  const { list, failure, retry } = useClaims();

  const report = list?.canOpen && (
    <Link href="/app/claims/new" className={buttonClass.primary}>
      <FileWarning aria-hidden className="h-4 w-4" />
      Report an incident
    </Link>
  );

  return (
    <>
      <PageHeader
        title="Claims"
        description="The incidents your firm has reported under its policy, and where each one stands."
        // An empty list has the same button in the middle.
        actions={list && list.claims.length > 0 && report}
      />
      {failure ? (
        <LoadFailed message={failure} onRetry={retry} />
      ) : !list ? (
        <SkeletonRegion label="Loading claims…">
          <span className="block rounded-3xl border border-marino/10 bg-white px-5 sm:px-6">
            <RowsSkeleton rows={3} action />
          </span>
        </SkeletonRegion>
      ) : list.claims.length > 0 ? (
        <>
          {!can(org.role, "claims.open") && <ReadOnlyNotice>Ask an owner or admin to report an incident.</ReadOnlyNotice>}
          <ul aria-label="Claims" className="divide-y divide-marino/10 overflow-hidden rounded-3xl border border-marino/10 bg-white">
            {list.claims.map(claim => (
              <ClaimRow key={claim.id} claim={claim} />
            ))}
          </ul>
        </>
      ) : list.canOpen ? (
        <EmptyState
          icon={FileWarning}
          title="No claims reported"
          description={
            "If a client, a court or a regulator questions work your firm did with AI, or an AI system's mistake costs you money, " +
            "report it here. You can save the form and finish it later."
          }
          action={report}
        />
      ) : (
        <CannotReport title="No claims reported" />
      )}
    </>
  );
}

function ClaimRow({ claim }: { claim: InsuredClaimSummary }) {
  return (
    <li>
      <Link
        href={`/app/claims/${claim.id}`}
        className={
          "flex flex-wrap items-center gap-x-4 gap-y-2 px-5 py-4 text-sm transition-colors hover:bg-bruma/60 sm:px-6 " +
          "focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-cielo"
        }
      >
        <span className="font-heading font-semibold">{claim.caseNumber ?? "Draft"}</span>
        {/* A draft is already called that; one that was discarded says so. */}
        {claim.label !== "Draft" && <Badge tone={CLAIM_LABEL_TONE[claim.label]}>{claim.label}</Badge>}
        {claim.infoDueDate && <span className="font-semibold">Answer by {formatDay(claim.infoDueDate)}</span>}
        <span className="text-marino/70 sm:ml-auto">
          {claim.reportedAt ? `Reported ${formatMomentDay(claim.reportedAt)}` : `Started ${formatMomentDay(claim.createdAt)}`}
        </span>
      </Link>
    </li>
  );
}
