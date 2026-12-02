import { ArrowRight, CalendarClock, ExternalLink } from "lucide-react";
import type { UnderwritingResult } from "@arca/contracts";

type Declined = Extract<UnderwritingResult["outcome"], { type: "declined" }>["declined"];
type Step = { id: string; title: string; detail: string };

/** How many improvements the screen shows: enough to act on, not a list of everything that lost points. */
export const MAX_STEPS = 3;

/**
 * The whole result of a declined assessment: the API's message, what would change the result, and the way back. No
 * score, no tier, no category breakdown and no number of any kind: a low number does not help the firm act, and nothing
 * here may hint at which answer settled it. The steps come from the API's action plan, framed as what to do next.
 */
export default function DeclinedResult({ declined, steps }: { declined: Declined; steps: Step[] }) {
  const shown = steps.slice(0, MAX_STEPS);
  const days = declined.reassessAfterDays;

  return (
    <>
      <section className="rounded-[28px] border border-marino/8 bg-white p-6 shadow-sm sm:p-8" aria-labelledby="declined-heading">
        <p className="text-[10px] font-semibold uppercase tracking-[0.15em] text-marino/70">Next step</p>
        <h2 id="declined-heading" className="mt-2 font-heading text-2xl font-medium tracking-tight">
          Not yet, and here is the way forward.
        </h2>
        <p className="mt-3 text-sm leading-7 text-marino/75">{declined.message}</p>
      </section>

      {shown.length > 0 && (
        <section className="mt-7" aria-labelledby="declined-steps-heading">
          <h2 id="declined-steps-heading" className="font-heading text-2xl font-medium tracking-tight">
            What would change the result.
          </h2>
          <p className="mt-2 text-sm leading-7 text-marino/70">
            Based on your answers, these are the changes that would make the biggest difference.
          </p>
          <ol className="mt-5 space-y-3">
            {shown.map((step) => (
              <li key={step.id} className="flex items-start gap-4 rounded-2xl border border-marino/8 bg-white p-5">
                <ArrowRight aria-hidden className="mt-1 h-4 w-4 shrink-0 text-cielo" />
                <div>
                  <h3 className="font-heading text-[16px] font-medium leading-6 tracking-tight">{step.title}</h3>
                  <p className="mt-2 text-xs leading-6 text-marino/70">{step.detail}</p>
                </div>
              </li>
            ))}
          </ol>
        </section>
      )}

      <section className="mt-7 rounded-[28px] border border-marino/8 bg-white p-6 sm:p-8" aria-labelledby="declined-back-heading">
        <h2 id="declined-back-heading" className="font-heading text-xl font-medium tracking-tight">
          Talk it through with us.
        </h2>
        <p className="mt-2 text-sm leading-7 text-marino/75">
          You can run a new assessment in {days} {days === 1 ? "day" : "days"}.
        </p>
        <a
          href={declined.bookingUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="mt-5 inline-flex items-center gap-2 rounded-full bg-oro px-5 py-3 text-sm font-semibold text-marino focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-marino"
        >
          <CalendarClock aria-hidden className="h-4 w-4" />
          Talk to us
          <ExternalLink aria-hidden className="h-3.5 w-3.5" />
        </a>
      </section>
    </>
  );
}
