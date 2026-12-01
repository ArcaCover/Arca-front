import { ArcaWordmark } from "@/components/brand/ArcaWordmark";
import { Skeleton, SkeletonRegion } from "@/components/ui/Skeleton";

/**
 * /score before the scan's result arrives: the evidence notice, the firm and its report button, the gauge with its tier,
 * and the category bars, in the page's own column, so the result fills them in where they stand.
 */
export function ScoreSkeleton() {
  return (
    <SkeletonRegion label="Loading your results" className="min-h-screen bg-canvas">
      <div className="mx-auto max-w-[960px] px-6 py-10 sm:px-8 lg:py-14">
        <header>
          <ArcaWordmark className="h-7 w-auto text-marino" />
        </header>
        <Skeleton className="mt-8 h-11 w-full rounded-xl" />
        <div className="mt-8 flex flex-col items-center gap-10 md:flex-row md:items-center md:justify-between md:gap-16">
          <div className="flex flex-col items-center md:items-start">
            <Skeleton className="h-9 w-64 sm:h-10" />
            <Skeleton className="mt-3 h-4 w-48" />
            <Skeleton className="mt-6 h-[42px] w-60 rounded-full" />
          </div>
          <div className="flex w-full max-w-[300px] shrink-0 flex-col items-center">
            <Skeleton className="skeleton-gauge w-full" />
            <Skeleton className="mt-5 h-7 w-28 rounded-full" />
            <Skeleton className="mt-3 h-3 w-28" />
          </div>
        </div>
        <div className="mt-16">
          <Skeleton className="h-6 w-44" />
          <Skeleton className="mt-3 h-4 w-full max-w-lg" />
          <div className="mt-6 space-y-5">
            {["w-48", "w-40", "w-36"].map(width => (
              <div key={width}>
                <div className="flex justify-between gap-4">
                  <Skeleton className={`h-4 ${width}`} />
                  <Skeleton className="h-4 w-12" />
                </div>
                <Skeleton className="mt-2 h-2 w-full rounded-full" />
              </div>
            ))}
          </div>
        </div>
      </div>
    </SkeletonRegion>
  );
}
