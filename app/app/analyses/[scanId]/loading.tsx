import Link from "next/link";
import { ArrowLeft } from "lucide-react";

import { AnalysisDetailSkeleton, buttonClass } from "@/components/app/ui";

// A dynamic route is not prefetched whole, so a click on an analysis waits for the server. This shows the page's own
// loading skeleton at once, and the page keeps it until the analyses arrive.
export default function Loading() {
  return (
    <>
      <div className="mb-4">
        <Link href="/app/analyses" className={buttonClass.ghost}>
          <ArrowLeft aria-hidden className="h-4 w-4" />
          All analyses
        </Link>
      </div>
      <AnalysisDetailSkeleton />
    </>
  );
}
