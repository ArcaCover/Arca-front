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
  open: () => Promise<void>;
  /** True while the assessment opens. */
  opening: boolean;
  /** True when the last open failed. */
  failed: boolean;
};

/** The assessment opener behind "Refine your score": starts one assessment per scan in the background, so the click
    usually finds it ready. */
export function useRefine(scanId: string): Refine {
  const router = useRouter();
  const pending = useRef<Promise<string> | null>(null);
  const [opening, setOpening] = useState(false);
  const [failed, setFailed] = useState(false);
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

  async function open() {
    if (openingRef.current) return;
    openingRef.current = true;
    setOpening(true);
    setFailed(false);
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
      if (mounted.current) setFailed(true);
      pending.current = null;
    } finally {
      openingRef.current = false;
      if (mounted.current) setOpening(false);
    }
  }

  return { open, opening, failed };
}

/** The panel beside the result, compact enough for a phone's first screen. */
export default function RefineCta({ refine }: { refine: Refine }) {
  return (
    <div className="text-left">
      <h2 className="font-heading text-[24px] font-bold leading-[28px] tracking-[-0.03em] text-marino sm:text-[27px] sm:leading-[31px]">
        There’s more to your story.
      </h2>
      <p className="mt-2 text-sm leading-[22px] text-marino/80">
        Tell us which tools your team uses and for what. A few short
        questions turn this pre-score into your full score.
      </p>
      <button
        type="button"
        onClick={() => void refine.open()}
        disabled={refine.opening}
        className="cta-glow group mt-4 inline-flex w-full cursor-pointer items-center justify-between gap-3.5 rounded-full bg-oro py-2.5 pl-7 pr-2.5 font-heading text-[16px] font-medium tracking-tight text-marino transition-transform duration-200 hover:-translate-y-px focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-marino disabled:cursor-wait disabled:opacity-60 motion-reduce:transition-none"
      >
        {refine.opening ? "Opening assessment…" : "Refine your score"}
        <span className="flex h-[38px] w-[38px] items-center justify-center rounded-full bg-white">
          {refine.opening ? (
            <Loader2
              aria-hidden
              className="h-4 w-4 animate-spin motion-reduce:animate-none"
            />
          ) : (
            <ArrowRight aria-hidden className="h-4 w-4" />
          )}
        </span>
      </button>
      {refine.failed && (
        <p role="alert" className="mt-3 text-sm text-rojo">
          We couldn’t open your assessment. Please try again.
        </p>
      )}
    </div>
  );
}
