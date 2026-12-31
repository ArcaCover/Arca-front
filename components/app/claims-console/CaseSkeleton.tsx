import Link from "next/link";
import { ArrowLeft } from "lucide-react";

import { CardShape, Skeleton, SkeletonRegion, buttonClass } from "@/components/app/ui";

/** The way back, above the case whatever becomes of it. */
export function QueueLink() {
  return (
    <div className="mb-4">
      <Link href="/app/admin/claims" className={buttonClass.ghost}>
        <ArrowLeft aria-hidden className="h-4 w-4" />
        All claims
      </Link>
    </div>
  );
}

/** A case under its back link: the header, its card, the four tabs and the first cards, where CasePage puts them. */
export function CaseSkeleton() {
  return (
    <SkeletonRegion label="Loading the claim…">
      <span aria-hidden className="mb-8 block">
        <Skeleton className="h-8 w-72 max-w-full" />
        <Skeleton className="mt-3 h-3.5 w-52" />
      </span>
      <CardShape rows={3} />
      <span aria-hidden className="mt-8 flex gap-4 border-b border-marino/10 px-3 pb-3 pt-2.5">
        {["w-12", "w-20", "w-32", "w-14"].map(width => (
          <Skeleton key={width} className={`h-4 ${width}`} />
        ))}
      </span>
      <CardShape rows={4} className="mt-6" />
    </SkeletonRegion>
  );
}
