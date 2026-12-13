"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { ArrowRight, Loader2 } from "lucide-react";
import { startAssessment } from "@/lib/api/client";
import { recallSession } from "@/lib/api/session";
import {
  recallAssessment,
  rememberAssessment,
} from "@/lib/api/assessment-session";
import { assessmentHref } from "@/lib/assessment";

export type Refine = {
  open: (from: string) => Promise<void>;
  /** Which control was clicked, while the assessment opens; null otherwise. */
  openingFrom: string | null;
  /** Which control the last failed open came from. */
  failedFrom: string | null;
};

/** The assessment opener behind every "Refine your score" on a page. One preload per scan, shared by all of them, so
    two buttons never start two assessments. */
export function useRefine(scanId: string): Refine {
  const router = useRouter();
  const pending = useRef<Promise<string> | null>(null);
  const [openingFrom, setOpeningFrom] = useState<string | null>(null);
  const [failedFrom, setFailedFrom] = useState<string | null>(null);
  const mounted = useRef(true);
  const openingRef = useRef(false);

  useEffect(() => {
    mounted.current = true;
    const token = recallSession(scanId);
    if (token && !recallAssessment(scanId) && !pending.current) {
      pending.current = startAssessment(scanId, token).then((started) => {
        rememberAssessment(scanId, started.assessmentId);
        return started.assessmentId;
      });
      // Preloading is optional; an explicit click gets a visible retry path.
      void pending.current.catch(() => {
        pending.current = null;
      });
    }
    return () => {
      mounted.current = false;
    };
  }, [scanId]);

  async function open(from: string) {
    if (openingRef.current) return;
    openingRef.current = true;
    setOpeningFrom(from);
    setFailedFrom(null);
    try {
      const token = recallSession(scanId);
      if (!token) {
        router.push("/quote");
        return;
      }
      const saved = recallAssessment(scanId);
      const id =
        saved ??
        (await (pending.current ??
          startAssessment(scanId, token).then(
            (started) => started.assessmentId,
          )));
      if (!id) throw new Error("Assessment ID was not returned");
      rememberAssessment(scanId, id);
      if (mounted.current) router.push(assessmentHref(scanId, id));
    } catch {
      if (mounted.current) setFailedFrom(from);
      pending.current = null;
    } finally {
      openingRef.current = false;
      if (mounted.current) setOpeningFrom(null);
    }
  }

  return { open, openingFrom, failedFrom };
}

/** `hero`: the panel beside the result, compact enough for a phone's first screen. `closing`: the one after the
    evidence, for a visitor who read it all. */
export default function RefineCta({ refine, variant }: { refine: Refine; variant: "hero" | "closing" }) {
  const opening = refine.openingFrom === variant;
  const hero = variant === "hero";

  return (
    <div className={hero ? "text-left" : "w-full rounded-[28px] border border-cielo/20 bg-bruma/40 p-6 text-center sm:p-8"}>
      {!hero && (
        <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-marino/70">
          Go a little deeper
        </p>
      )}
      <h2
        className={
          hero
            ? "font-heading text-[24px] font-bold leading-[28px] tracking-[-0.03em] text-marino sm:text-[27px] sm:leading-[31px]"
            : "mt-3 font-heading text-2xl font-medium tracking-tight text-marino"
        }
      >
        There’s more to your story.
      </h2>
      <p className={hero ? "mt-2 text-sm leading-[22px] text-marino/80" : "mx-auto mt-3 max-w-[470px] text-sm leading-7 text-marino/70"}>
        Tell us which tools your team uses and for what. A few short
        questions turn this pre-score into your full score.
      </p>
      <button
        type="button"
        onClick={() => void refine.open(variant)}
        disabled={refine.openingFrom !== null}
        className={`cta-glow group inline-flex cursor-pointer items-center gap-3.5 rounded-full bg-oro py-2.5 pl-7 pr-2.5 font-heading text-[16px] font-medium tracking-tight text-marino transition-transform duration-200 hover:-translate-y-px focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-marino disabled:cursor-wait disabled:opacity-60 motion-reduce:transition-none ${
          hero ? "mt-4 w-full justify-between" : "mt-6"
        }`}
      >
        {opening ? "Opening assessment…" : "Refine your score"}
        <span className="flex h-[38px] w-[38px] items-center justify-center rounded-full bg-white">
          {opening ? (
            <Loader2
              aria-hidden
              className="h-4 w-4 animate-spin motion-reduce:animate-none"
            />
          ) : (
            <ArrowRight aria-hidden className="h-4 w-4" />
          )}
        </span>
      </button>
      {refine.failedFrom === variant && (
        <p role="alert" className="mt-3 text-sm text-rojo">
          We couldn’t open your assessment. Please try again.
        </p>
      )}
      {!hero && (
        <p className="mt-4 text-xs leading-6 text-marino/70">
          The pre-score is not a coverage decision.
        </p>
      )}
    </div>
  );
}
