import { ArcaWordmark } from "@/components/brand/ArcaWordmark";
import { Skeleton, SkeletonRegion } from "@/components/ui/Skeleton";

/**
 * /score before the scan's result arrives: the firm and its report button, the card with the dial, the tier and the
 * assessment panel, and the category rows, in the page's own measures, so the result fills them in where they stand.
 */
export function ScoreSkeleton() {
  return (
    <SkeletonRegion label="Loading your results" className="min-h-screen bg-canvas">
      <header className="flex items-center justify-between gap-6 px-5 py-3 sm:px-14 sm:py-[17px]">
        <ArcaWordmark className="block h-auto w-[76px] text-marino" />
      </header>
      <div className="mx-auto w-full max-w-[1180px] px-5 pb-16 pt-1 sm:px-14 sm:pt-2.5">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between sm:gap-6">
          <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:gap-x-3.5">
            <Skeleton className="h-[34px] w-56 sm:h-10" />
            <Skeleton className="h-4 w-44 sm:mb-1" />
          </div>
          <Skeleton className="h-[38px] w-56 rounded-xl sm:h-[42px]" />
        </div>
        <div className="mt-4 flex flex-col overflow-hidden rounded-[18px] border border-marino/10 bg-white lg:flex-row lg:rounded-[20px]">
          <div className="flex flex-col items-center gap-5 p-5 sm:min-w-0 sm:flex-1 sm:flex-row sm:gap-[34px] sm:px-9 sm:py-[30px]">
            <Skeleton className="skeleton-dial h-[156px] w-[156px] shrink-0 rounded-full sm:h-[206px] sm:w-[206px]" />
            <div className="flex w-full flex-col items-center sm:items-start">
              <Skeleton className="h-[34px] w-40 sm:h-[38px]" />
              <Skeleton className="mt-3 h-4 w-32" />
              <Skeleton className="mt-6 h-3 w-full max-w-sm" />
              <Skeleton className="mt-2.5 h-3 w-2/3 max-w-[16rem]" />
            </div>
          </div>
          <div className="flex flex-col justify-center border-t border-marino/10 bg-bruma/40 p-5 lg:w-[374px] lg:shrink-0 lg:border-l lg:border-t-0 lg:px-[34px] lg:py-[30px]">
            <Skeleton className="h-7 w-52" />
            <Skeleton className="mt-4 h-3 w-full" />
            <Skeleton className="mt-2.5 h-3 w-4/5" />
            <Skeleton className="mt-5 h-[58px] w-full rounded-full" />
          </div>
        </div>
        <div className="mt-10 sm:mt-12">
          <Skeleton className="h-3 w-32" />
          <Skeleton className="mt-3 h-4 w-full max-w-md" />
          <div className="mt-3 border-t border-marino/10">
            {["w-44", "w-48", "w-32"].map(width => (
              <div key={width} className="flex items-center gap-5 border-b border-marino/10 px-0.5 py-[22px]">
                <span className="shrink-0 sm:w-[206px]">
                  <Skeleton className={`h-5 ${width}`} />
                </span>
                <Skeleton className="hidden h-[7px] flex-1 rounded-full sm:block" />
                <Skeleton className="ml-auto h-5 w-14" />
              </div>
            ))}
          </div>
        </div>
      </div>
    </SkeletonRegion>
  );
}
