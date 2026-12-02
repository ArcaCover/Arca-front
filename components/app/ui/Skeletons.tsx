import { Skeleton, SkeletonRegion, SkeletonText } from "@/components/ui/Skeleton";

// The loading shapes of /app, built from the base blocks. Each one follows the geometry of what replaces it (the same card
// padding, row heights and grids), so the page does not jump when the data arrives.

/** Rows of a list as /app draws them: an optional avatar, a title and a detail line, an optional control at the end. */
export function RowsSkeleton({ rows = 3, avatar = false, action = false }: { rows?: number; avatar?: boolean; action?: boolean }) {
  return (
    <span aria-hidden className="block divide-y divide-marino/[0.08]">
      {Array.from({ length: rows }, (_, index) => (
        <span key={index} className="flex items-center gap-3 py-3">
          {avatar && <Skeleton className="h-9 w-9 shrink-0 rounded-full" />}
          <span className="min-w-0 flex-1 space-y-2">
            <Skeleton className={`h-3.5 ${index % 2 ? "w-1/3" : "w-1/2"}`} />
            <Skeleton className="h-3 w-1/4" />
          </span>
          {action && <Skeleton className="h-9 w-24 shrink-0 rounded-full" />}
        </span>
      ))}
    </span>
  );
}

/** A Card (same border, corners and padding) with a title, a description and rows. */
export function CardShape({
  rows = 3, avatar = false, action = false, className = "",
}: { rows?: number; avatar?: boolean; action?: boolean; className?: string }) {
  return (
    <span aria-hidden className={`block rounded-3xl border border-marino/[0.08] bg-white p-5 sm:p-6 ${className}`}>
      <Skeleton className="h-5 w-40" />
      <Skeleton className="mt-2 h-3 w-64 max-w-full" />
      <span className="mt-4 block">
        <RowsSkeleton rows={rows} avatar={avatar} action={action} />
      </span>
    </span>
  );
}

/** One CardShape as its own loading region. */
export function CardSkeleton({
  label, rows = 3, avatar = false, action = false, className = "",
}: { label: string; rows?: number; avatar?: boolean; action?: boolean; className?: string }) {
  return (
    <SkeletonRegion label={label} className={className}>
      <CardShape rows={rows} avatar={avatar} action={action} />
    </SkeletonRegion>
  );
}

/** The StatGrid panel and its cells: label, figure, hint. `grid` is the classes of the grid they replace. */
export function StatTilesSkeleton({ count, grid }: { count: number; grid: string }) {
  return (
    <span aria-hidden className={`grid gap-px overflow-hidden rounded-3xl border border-marino/[0.08] bg-marino/[0.08] ${grid}`}>
      {Array.from({ length: count }, (_, index) => (
        <span key={index} className="block bg-white p-5 sm:p-6">
          <Skeleton className="h-4 w-28" />
          <Skeleton className="mt-4 h-8 w-16" />
          <Skeleton className="mt-2.5 h-3 w-24" />
        </span>
      ))}
    </span>
  );
}

/** AnalysisCard: header, the half-circle gauge with its tier, and the category bars. */
export function AnalysisCardSkeleton() {
  return (
    <span aria-hidden className="block rounded-3xl border border-marino/[0.08] bg-white p-6">
      <span className="flex flex-wrap items-baseline justify-between gap-2">
        <Skeleton className="h-6 w-44" />
        <Skeleton className="h-3 w-40" />
      </span>
      <span className="mt-6 flex flex-col gap-6 sm:flex-row">
        <span className="block w-full max-w-[200px] shrink-0">
          <Skeleton className="skeleton-gauge w-full" />
          <Skeleton className="mx-auto mt-3 h-6 w-24 rounded-full" />
        </span>
        <span className="block flex-1 space-y-4">
          {[0, 1, 2].map(index => (
            <span key={index} className="block">
              <span className="flex justify-between gap-4">
                <Skeleton className="h-3.5 w-40" />
                <Skeleton className="h-3.5 w-10" />
              </span>
              <Skeleton className="mt-2 h-2 w-full rounded-full" />
            </span>
          ))}
        </span>
      </span>
      <SkeletonText lines={2} className="mt-5" />
    </span>
  );
}

/** An analysis page under its back link: PageHeader, the four tabs and the Overview tab's card, where Detail puts them. */
export function AnalysisDetailSkeleton() {
  return (
    <SkeletonRegion label="Loading analysis…">
      <span aria-hidden className="mb-8 flex flex-wrap items-end justify-between gap-4">
        <span className="block">
          <Skeleton className="h-3 w-16" />
          <Skeleton className="mt-2 h-8 w-64 max-w-full" />
          <Skeleton className="mt-3 h-3.5 w-52" />
        </span>
        <span className="flex gap-2">
          <Skeleton className="h-9 w-24 rounded-full" />
          <Skeleton className="h-9 w-48 rounded-full" />
        </span>
      </span>
      <span aria-hidden className="flex gap-6 border-b border-marino/[0.08] pb-3 pt-1">
        {["w-16", "w-16", "w-24", "w-14"].map((width, index) => (
          <Skeleton key={index} className={`h-4 ${width}`} />
        ))}
      </span>
      <span className="block pt-6">
        <AnalysisCardSkeleton />
      </span>
    </SkeletonRegion>
  );
}

/** A whole page before it knows what it holds: PageHeader, a row of tiles and a card. */
export function PageSkeleton({ label }: { label: string }) {
  return (
    <SkeletonRegion label={label}>
      <span className="mb-8 block">
        <Skeleton className="h-3 w-20" />
        <Skeleton className="mt-2 h-8 w-72 max-w-full" />
        <Skeleton className="mt-3 h-3.5 w-96 max-w-full" />
      </span>
      <StatTilesSkeleton count={3} grid="sm:grid-cols-3" />
      <span className="mt-6 block rounded-3xl border border-marino/[0.08] bg-white p-5 sm:p-6">
        <Skeleton className="h-5 w-40" />
        <span className="mt-4 block">
          <RowsSkeleton rows={3} />
        </span>
      </span>
    </SkeletonRegion>
  );
}

/**
 * The private shell while the account loads: the sidebar, the top bar and a page, in the same places as the real ones
 * (layout.tsx), so the swap only fills them in. `top` leaves room for the debug strip, as the real shell does.
 */
export function AppShellSkeleton({ top }: { top: string }) {
  return (
    <div className="min-h-screen bg-canvas text-marino" style={{ paddingTop: top }}>
      <aside
        aria-hidden
        style={{ top }}
        className="fixed bottom-0 left-0 z-40 hidden w-64 flex-col border-r border-marino/[0.08] bg-white lg:flex"
      >
        <span className="flex h-16 items-center px-6">
          <Skeleton className="h-6 w-20" />
        </span>
        <span className="block flex-1 space-y-4 px-6 pt-2">
          <Skeleton className="mb-3 h-3 w-20" />
          {Array.from({ length: 6 }, (_, index) => (
            <Skeleton key={index} className="h-5 w-36" />
          ))}
          <Skeleton className="mb-3 mt-6 h-3 w-24" />
          {Array.from({ length: 4 }, (_, index) => (
            <Skeleton key={index} className="h-5 w-32" />
          ))}
        </span>
        <span className="flex items-center gap-3 border-t border-marino/[0.08] px-6 py-4">
          <Skeleton className="h-9 w-9 rounded-full" />
          <span className="flex-1 space-y-2">
            <Skeleton className="h-3.5 w-28" />
            <Skeleton className="h-3 w-14" />
          </span>
        </span>
      </aside>
      <div className="lg:pl-64">
        <div aria-hidden className="flex h-16 items-center gap-3 border-b border-marino/[0.08] bg-white px-4 sm:px-6 lg:px-10">
          <Skeleton className="h-9 w-9 rounded-full lg:hidden" />
          <Skeleton className="h-4 w-36" />
          <span className="ml-auto flex items-center gap-2">
            <Skeleton className="h-8 w-24 rounded-full sm:w-52" />
            <Skeleton className="h-9 w-32 rounded-full max-sm:hidden" />
            <Skeleton className="h-9 w-9 rounded-full" />
          </span>
        </div>
        <main className="mx-auto max-w-[1200px] px-4 pb-16 pt-8 sm:px-6 lg:px-10 lg:pt-10">
          <PageSkeleton label="Loading your account…" />
        </main>
      </div>
    </div>
  );
}
