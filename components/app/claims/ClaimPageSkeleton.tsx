import Link from "next/link";
import { ArrowLeft } from "lucide-react";

import { CardShape, Skeleton, SkeletonRegion, buttonClass } from "@/components/app/ui";

export function BackToClaims() {
  return (
    <div className="mb-4">
      <Link href="/app/claims" className={buttonClass.ghost}>
        <ArrowLeft aria-hidden className="h-4 w-4" />
        All claims
      </Link>
    </div>
  );
}

/** A claim while it loads: its way back, the header and the two columns, where ClaimPage puts them. */
export function ClaimPageSkeleton() {
  return (
    <>
      <BackToClaims />
      <SkeletonRegion label="Loading the claim…">
        <span aria-hidden className="mb-8 block">
          <Skeleton className="h-8 w-72 max-w-full" />
          <Skeleton className="mt-3 h-3.5 w-52" />
        </span>
        <span className="grid gap-6 lg:grid-cols-3">
          <CardShape rows={4} className="lg:col-span-2" />
          <CardShape rows={3} />
        </span>
      </SkeletonRegion>
    </>
  );
}
