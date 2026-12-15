"use client";

import { useState } from "react";
import Link from "next/link";
import { ArrowRight, CalendarClock, CheckCircle2, ExternalLink, LockKeyhole } from "lucide-react";
import type { PaymentOption, PaymentOptionId, UnderwritingResult } from "@arca/contracts";

import { PopNumber } from "@/components/ui/PopNumber";
import { checkoutHref } from "@/lib/checkout";

// Bank 4.0's outcome (DN-14 in Arca-back) beside the score: a quote or a booking link. A decline has its own screen
// (DeclinedResult). Only a quote shows a number, and every figure comes from the API: the limit selector only switches between the premiums it already priced.
export const SCHEDULE_LINE = "For firms with your profile, a named underwriter confirms the details before a quote. "
  + "It's part of the process, not a sign that something went wrong.";

const usd = (value: number) =>
  value.toLocaleString("en-US", { style: "currency", currency: "USD", maximumFractionDigits: 0 });
export const limitLabel = (limit: number) =>
  limit >= 1_000_000 ? `$${limit / 1_000_000}M` : `$${limit / 1000}K`;

/** How a plan reads, every figure as the API priced it. */
export function planLabel(plan: PaymentOption): { title: string; detail: string } {
  if (plan.id === "annual") {
    return { title: "Annual", detail: `${usd(plan.totalAmount)} once a year${plan.savingsAmount > 0 ? ` · saves ${usd(plan.savingsAmount)}` : ""}` };
  }
  const first = plan.firstInstallmentAmount !== plan.installmentAmount ? ` · first payment ${usd(plan.firstInstallmentAmount)}` : "";
  return { title: "Monthly", detail: `${plan.installmentCount} payments of ${usd(plan.installmentAmount)}${first}` };
}

/**
 * `buy` is where the quote can be bought from: the scan and the assessment the policy is issued for. Without it, or for a limit the
 * API did not price with ways to pay (a quote from before config 1.3.0), the card shows the premiums only, as it always did.
 */
export default function UnderwritingOutcome({ outcome, buy = null }: {
  outcome: UnderwritingResult["outcome"];
  buy?: { scanId: string; assessmentId: string } | null;
}) {
  const quote = outcome.type === "quote" ? outcome.quote : null;
  const [limit, setLimit] = useState(quote?.defaultLimit ?? 0);
  const [pay, setPay] = useState<PaymentOptionId>("annual");

  if (quote) {
    const selected = quote.limits.find((option) => option.limit === limit) ?? quote.limits[0]!;
    const plans = buy ? selected.paymentOptions ?? [] : [];
    const plan = plans.find((option) => option.id === pay) ?? plans[0];
    return (
      <section className="mt-7 rounded-[28px] border border-marino/8 bg-white p-6 sm:p-8" aria-labelledby="quote-heading">
        <p className="text-[10px] font-semibold uppercase tracking-[0.15em] text-marino/70">Your quote</p>
        <h2 id="quote-heading" className="mt-2 font-heading text-2xl font-medium tracking-tight">
          Your quote is ready.
        </h2>
        <fieldset className="mt-6">
          <legend className="text-xs text-marino/70">Limit per claim</legend>
          <div className="mt-2 flex flex-wrap gap-2">
            {quote.limits.map((option) => (
              <button
                key={option.limit}
                type="button"
                aria-pressed={option.limit === selected.limit}
                onClick={() => setLimit(option.limit)}
                className={`rounded-full border px-4 py-2 text-sm font-semibold tabular-nums transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-marino ${
                  option.limit === selected.limit
                    ? "border-marino bg-marino text-white"
                    : "border-marino/20 text-marino hover:border-marino/50"
                }`}
              >
                {limitLabel(option.limit)}
              </button>
            ))}
          </div>
        </fieldset>
        <p className="mt-6 font-heading text-4xl font-medium tabular-nums tracking-tight" aria-live="polite">
          <PopNumber>{usd(selected.annualPremium)}</PopNumber>
          <span className="ml-2 text-sm font-normal text-marino/70">per year</span>
        </p>
        {buy && plan && (
          <div className="mt-6 border-t border-marino/10 pt-5">
            <fieldset>
              <legend className="text-xs text-marino/70">How you pay</legend>
              <div className="mt-2 grid gap-2 sm:grid-cols-2">
                {plans.map((option) => {
                  const { title, detail } = planLabel(option);
                  return (
                    <label key={option.id}
                      className={`flex cursor-pointer items-start gap-3 rounded-2xl border p-3 text-sm transition-colors has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-marino ${
                        option.id === plan.id ? "border-marino bg-bruma/40" : "border-marino/15 hover:border-marino/40"}`}>
                      <input type="radio" name="payment-option" value={option.id} checked={option.id === plan.id}
                        onChange={() => setPay(option.id)} className="mt-1 accent-[var(--color-marino)]" />
                      <span>
                        <span className="block font-semibold">{title}</span>
                        <span className="block text-xs leading-5 text-marino/70 tabular-nums">{detail}</span>
                      </span>
                    </label>
                  );
                })}
              </div>
            </fieldset>
            <Link
              href={checkoutHref({ ...buy, limitAmount: selected.limit, paymentOption: plan.id })}
              className="group mt-5 inline-flex items-center gap-3 rounded-full bg-oro py-2 pl-6 pr-2 font-heading text-base font-medium text-marino transition-transform motion-safe:hover:-translate-y-px focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-marino"
            >
              Get coverage
              <span className="grid h-9 w-9 place-items-center rounded-full bg-white motion-safe:transition-transform motion-safe:group-hover:translate-x-0.5">
                <ArrowRight aria-hidden className="h-4 w-4" />
              </span>
            </Link>
            <p className="mt-3 flex items-center gap-2 text-xs text-marino/65">
              <LockKeyhole aria-hidden className="h-3.5 w-3.5 shrink-0" />
              Secure payment by Stripe: your card goes to Stripe, never to ARCA.
            </p>
          </div>
        )}
        {quote.conditions.length > 0 && (
          <div className="mt-6 border-t border-marino/10 pt-5">
            {/* What keeps the rate, not a penalty: the API writes each condition, the screen only frames the block. */}
            <h3 className="font-heading text-[16px] font-medium">To keep this rate</h3>
            <p className="mt-1 text-xs leading-6 text-marino/70">
              {quote.conditions.length} {quote.conditions.length === 1 ? "step" : "steps"} within the first{" "}
              {quote.conditions[0]!.dueDays} days.
            </p>
            <ul className="mt-3 space-y-3">
              {quote.conditions.map((condition) => (
                <li key={condition.fromQuestion} className="flex items-start gap-3 text-sm leading-6">
                  <CheckCircle2 aria-hidden className="mt-1 h-4 w-4 shrink-0 text-cielo" />
                  <span>
                    <span className="font-semibold">{condition.what}</span>
                    <span className="block text-xs text-marino/70">{condition.why}</span>
                  </span>
                </li>
              ))}
            </ul>
          </div>
        )}
      </section>
    );
  }

  // A decline is a screen of its own (DeclinedResult), with no score around it.
  if (outcome.type !== "schedule") return null;
  const { schedule } = outcome;
  return (
    <section className="mt-7 rounded-[28px] border border-marino/8 bg-white p-6 sm:p-8" aria-labelledby="next-heading">
      <p className="text-[10px] font-semibold uppercase tracking-[0.15em] text-marino/70">Next step</p>
      <h2 id="next-heading" className="mt-2 font-heading text-2xl font-medium tracking-tight">
        {schedule.withWhom === "senior underwriter" ? "A senior underwriter" : "An underwriter"} will finish this with you.
      </h2>
      {/* A firm that scores high and is then asked to book a call should read it as service, not as a problem. */}
      <p className="mt-3 text-sm leading-7 text-marino/75">{SCHEDULE_LINE}</p>
      <p className="mt-3 text-sm leading-7 text-marino/75">{schedule.message}</p>
      <a
        href={schedule.bookingUrl}
        target="_blank"
        rel="noopener noreferrer"
        className="mt-5 inline-flex items-center gap-2 rounded-full bg-oro px-5 py-3 text-sm font-semibold text-marino focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-marino"
      >
        <CalendarClock aria-hidden className="h-4 w-4" />
        Book a time
        <ExternalLink aria-hidden className="h-3.5 w-3.5" />
      </a>
    </section>
  );
}
