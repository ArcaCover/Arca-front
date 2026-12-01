import type { ReactNode } from "react";

/**
 * One grey block in the shape of what is still loading. Size and corners come from `className`; the colour and the sweep
 * are `.skeleton` in globals.css, which keeps still with reduced motion. Hidden from screen readers: the region says it.
 */
export function Skeleton({ className = "" }: { className?: string }) {
  return <span aria-hidden className={`skeleton block ${className}`} />;
}

/** A few lines of text, the last one shorter, as a paragraph reads. */
export function SkeletonText({ lines = 2, className = "" }: { lines?: number; className?: string }) {
  return (
    <span aria-hidden className={`block space-y-2 ${className}`}>
      {Array.from({ length: lines }, (_, index) => (
        <Skeleton key={index} className={`h-3 ${index === lines - 1 && lines > 1 ? "w-2/3" : "w-full"}`} />
      ))}
    </span>
  );
}

/**
 * The loading region: a live status that is busy, named and said by `label` (the words the page used before it had a
 * skeleton), with the shapes inside hidden from screen readers.
 */
export function SkeletonRegion({ label, className = "", children }: { label: string; className?: string; children: ReactNode }) {
  return (
    <div role="status" aria-busy="true" aria-label={label} className={className}>
      <span className="sr-only">{label}</span>
      {children}
    </div>
  );
}
