"use client";

import { useEffect, useState } from "react";

import { PopNumber } from "@/components/ui/PopNumber";
import { tierStyle, type TierName } from "@/lib/score-tiers";

// The full-circle dial of /score. Drawn with pathLength=100 so the dash offset is just `100 - score`, like ScoreGauge.
// The tier is a prop, never derived from the score here: the API owns the banding.
/** The score as the page shows it, so the dial and any line that quotes it say the same number. */
export function displayScore(score: number) {
  return Math.min(100, Math.max(0, Math.round(score)));
}

export default function ScoreDial({ score, tier }: { score: number; tier: TierName }) {
  const value = displayScore(score);

  // The ring starts empty and fills on mount: one state flip, the transition runs on the compositor.
  const [filled, setFilled] = useState(false);
  useEffect(() => {
    const frame = requestAnimationFrame(() => setFilled(true));
    return () => cancelAnimationFrame(frame);
  }, []);

  return (
    <div className="relative grid h-[156px] w-[156px] shrink-0 place-items-center sm:h-[206px] sm:w-[206px]">
      <svg
        viewBox="0 0 206 206"
        className="absolute inset-0 h-full w-full -rotate-90"
        role="img"
        aria-label={`AI Governance Score: ${value} out of 100`}
      >
        <circle cx="103" cy="103" r="96" className="fill-none stroke-cielo/20" strokeWidth={1} />
        <circle cx="103" cy="103" r="86" className="fill-none stroke-cielo/10" strokeWidth={11} />
        {/* A zero draws no arc: a dash of no length still paints its round cap. */}
        {value > 0 && (
          <circle
            cx="103"
            cy="103"
            r="86"
            pathLength={100}
            className={`fill-none ${tierStyle(tier).stroke} transition-[stroke-dashoffset] duration-1000 ease-out motion-reduce:transition-none`}
            strokeWidth={11}
            strokeLinecap="round"
            strokeDasharray={100}
            strokeDashoffset={filled ? 100 - value : 100}
          />
        )}
        <circle cx="103" cy="103" r="62" className="fill-none stroke-cielo/20" strokeWidth={1} />
      </svg>
      <div aria-hidden className="relative text-center">
        <span className="block font-heading text-[46px] font-bold leading-[44px] tracking-[-0.04em] tabular-nums text-marino sm:text-[62px] sm:leading-[58px]">
          <PopNumber>{value}</PopNumber>
        </span>
        <span className="mt-1.5 block font-heading text-[10px] font-medium uppercase tracking-[0.16em] text-marino/80">
          out of 100
        </span>
      </div>
    </div>
  );
}
