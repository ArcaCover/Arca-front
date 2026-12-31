"use client";

import { useEffect, useState } from "react";
import { FileText } from "lucide-react";
import type { OpsClaimExposureRow } from "@arca/contracts";

import { useFailure } from "@/components/app/AppContext";
import { Card, EmptyState, LoadFailed, RowsSkeleton, SkeletonRegion } from "@/components/app/ui";
import { formatCents, formatMoment } from "@/lib/app/claims";
import { getClaimExposure } from "@/lib/app/claims-client";

const KIND_LABEL = { settlement: "Settlement", reserve: "Reserve" } as const;

/** That each claim exists and its amount, which is all an underwriter may see of it (DN-15 §5). */
export function Exposure() {
  const fail = useFailure();
  const [claims, setClaims] = useState<OpsClaimExposureRow[] | null>(null);
  const [failure, setFailure] = useState<string | null>(null);
  // Bumped by Try again.
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let cancelled = false;
    Promise.resolve()
      .then(getClaimExposure)
      .then(answer => {
        if (!cancelled) setClaims(answer.claims);
      })
      .catch((cause: unknown) => {
        if (!cancelled) setFailure(fail(cause));
      });
    return () => {
      cancelled = true;
    };
  }, [attempt, fail]);

  if (failure) {
    return (
      <LoadFailed
        message={failure}
        onRetry={() => {
          setFailure(null);
          setAttempt(value => value + 1);
        }}
      />
    );
  }
  if (!claims) {
    return (
      <SkeletonRegion label="Loading the exposure…">
        <span className="block rounded-3xl border border-marino/10 bg-white px-5 sm:px-6">
          <RowsSkeleton rows={4} />
        </span>
      </SkeletonRegion>
    );
  }
  if (claims.length === 0) {
    return <EmptyState icon={FileText} title="No claims reported" description="Every claim a firm reports shows here, with its amount." />;
  }
  return (
    <Card>
      <div role="region" aria-label="Exposure table" tabIndex={0} className="relative overflow-x-auto">
        <table aria-label="Exposure" className="w-full min-w-[44rem] text-left text-sm">
          <thead>
            <tr className="border-b border-marino/10 text-xs uppercase tracking-wide text-marino/65">
              <th scope="col" className="py-2 pr-4 font-semibold">Case</th>
              <th scope="col" className="py-2 pr-4 font-semibold">Policy</th>
              <th scope="col" className="py-2 pr-4 font-semibold">Reported</th>
              <th scope="col" className="py-2 pr-4 font-semibold">Status</th>
              <th scope="col" className="py-2 text-right font-semibold">Amount</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-marino/10">
            {claims.map(row => (
              <tr key={row.caseNumber} className="align-top">
                <th scope="row" className="whitespace-nowrap py-3 pr-4 font-semibold">{row.caseNumber}</th>
                <td className="whitespace-nowrap py-3 pr-4">{row.policyNumber}</td>
                <td className="py-3 pr-4 text-marino/80">{formatMoment(row.reportedAt)}</td>
                <td className="py-3 pr-4">{row.open ? "Open" : "Closed"}</td>
                <td className="py-3 text-right tabular-nums">
                  {row.amountCents === null || row.amountKind === null ? (
                    <>
                      <span aria-hidden>—</span>
                      <span className="sr-only">No amount yet</span>
                    </>
                  ) : (
                    <>
                      {formatCents(row.amountCents)}
                      <span className="block text-marino/70">{KIND_LABEL[row.amountKind]}</span>
                    </>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </Card>
  );
}
