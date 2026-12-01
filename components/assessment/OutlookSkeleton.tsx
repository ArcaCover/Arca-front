import { Skeleton, SkeletonRegion } from "@/components/ui/Skeleton";

/**
 * The "Your outlook" card of /assessment/results while the result loads: the gauge and its tier, the explanation, the
 * report button and the two score tiles, in the card's own grid, so the result fills them in where they stand.
 */
export function OutlookSkeleton() {
  return (
    <SkeletonRegion
      label="Bringing your outlook together…"
      className="overflow-hidden rounded-[28px] border border-marino/8 bg-white p-6 shadow-sm sm:p-8"
    >
      <Skeleton className="h-4 w-28" />
      <div className="mt-7 grid justify-items-center gap-5 sm:grid-cols-[230px_minmax(0,1fr)] sm:items-center sm:justify-items-start sm:gap-x-8">
        <div className="w-full max-w-[230px] sm:row-span-2">
          <Skeleton className="skeleton-gauge w-full" />
          <Skeleton className="mx-auto mt-4 h-7 w-28 rounded-full" />
        </div>
        <div className="order-last w-full max-w-sm sm:order-none sm:self-end">
          <Skeleton className="h-6 w-64 max-w-full" />
          <Skeleton className="mt-3 h-3 w-full" />
          <Skeleton className="mt-2 h-3 w-4/5" />
        </div>
        <div className="flex flex-col items-center sm:items-start sm:self-start">
          <Skeleton className="h-[42px] w-60 rounded-full" />
          <Skeleton className="mt-2 h-3 w-52" />
        </div>
      </div>
      <div className="mt-7 grid grid-cols-2 gap-3 border-t border-marino/10 pt-6">
        {[0, 1].map(index => (
          <div key={index} className="rounded-2xl bg-bruma/35 p-4">
            <Skeleton className="h-3 w-24" />
            <Skeleton className="mt-2 h-8 w-20" />
          </div>
        ))}
      </div>
    </SkeletonRegion>
  );
}
