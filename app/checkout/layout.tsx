import type { Metadata } from "next";
import type { ReactNode } from "react";
import Link from "next/link";

import { ArcaWordmark } from "@/components/brand/ArcaWordmark";

export const metadata: Metadata = {
  title: "Your coverage — Arca",
};

// The policy checkout and its confirmation, on the funnel's lit canvas. In the debug modes the debug strip is fixed over the top
// (one 1.5rem line), so the page leaves room for it. Literal comparisons, as DN-09 asks.
export default function CheckoutLayout({ children }: { children: ReactNode }) {
  const strip = process.env.NEXT_PUBLIC_ARCA_MODE === "mock" || process.env.NEXT_PUBLIC_ARCA_MODE === "live-debug";
  return (
    <div className={`assessment-canvas min-h-screen text-marino${strip ? " pt-6" : ""}`}>
      <header className="mx-auto flex max-w-[1240px] items-center px-6 py-4 sm:px-8 lg:px-12">
        <Link href="/" aria-label="Arca" className="rounded focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-marino">
          <ArcaWordmark className="h-[22px] w-auto text-marino" />
        </Link>
      </header>
      <main className="mx-auto max-w-[1240px] px-5 pb-16 pt-4 sm:px-8 lg:px-12 lg:pt-8">{children}</main>
    </div>
  );
}
