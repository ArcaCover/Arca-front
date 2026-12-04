"use client";

import { Suspense, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { ArrowRight, Loader2, LockKeyhole, ShieldCheck } from "lucide-react";
import { can, isUnderwritingResult, type OrgView, type PaymentOption, type QuoteLimit, type UnderwritingResult } from "@arca/contracts";

import { activeOrg } from "@/components/app/AppContext";
import FunnelFrame, { FunnelCard } from "@/components/app/FunnelFrame";
import { buttonClass } from "@/components/app/ui";
import { limitLabel, planLabel } from "@/components/assessment/UnderwritingOutcome";
import { ApiError, getAssessmentResult, startPolicyCheckout } from "@/lib/api/client";
import { recallSession } from "@/lib/api/session";
import { attachAnalysis, createClaim, getMe } from "@/lib/app/client";
import { seedFromClaim } from "@/lib/app/pre-checkout";
import { currentAppSession, savePendingClaim } from "@/lib/app/session";
import {
  SESSION_EXPIRED_HREF, choiceFromParams, recallChoice, rememberChoice, validChoice, type CheckoutChoice,
} from "@/lib/checkout";

const usd = (value: number) => value.toLocaleString("en-US", { style: "currency", currency: "USD", maximumFractionDigits: 0 });

type Ready = { choice: CheckoutChoice; result: UnderwritingResult; limit: QuoteLimit; plan: PaymentOption };
type Failure = { message: string; retry: boolean; billing?: boolean };

const sameEmail = (a: string, b: string) => a.toLowerCase() === b.toLowerCase();

/**
 * The organization a signed-in buyer already has, when the policy can go to it: their role adds analyses there and they are signed in
 * as the scan's email (the back refuses another email). null sends the buyer through the pre-checkout instead, which creates one.
 */
async function existingOrg(scanEmail: string): Promise<OrgView | null> {
  const session = await currentAppSession().catch(() => null);
  if (!session || !sameEmail(session.email, scanEmail)) return null;
  const me = await getMe().catch(() => null);
  const org = me ? activeOrg(me.organizations) : null;
  return org && can(org.role, "analysis.create") ? org : null;
}

const resultsHref = (choice: CheckoutChoice) =>
  `/assessment/results?scan=${encodeURIComponent(choice.scanId)}&a=${encodeURIComponent(choice.assessmentId)}`;

// The step between a quote and Stripe (contracts 0.7.0). The page checks the choice against the stored result, then the API opens
// the policy's payment and the browser goes to Stripe's page: no card data is ever typed on ARCA's site. Stripe's cancel comes
// back here with the choice still in the tab, and the page reads as it did, with no error.
function CheckoutScreen() {
  const params = useSearchParams();
  const router = useRouter();
  const [ready, setReady] = useState<Ready | null>(null);
  const [blocked, setBlocked] = useState<{ message: string; choice: CheckoutChoice | null } | null>(null);
  const [failure, setFailure] = useState<Failure | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let cancelled = false;
    // Read once mounted (the tab's storage), and answered asynchronously like the API's part.
    void Promise.resolve().then(() => {
      if (cancelled) return;
      const choice = choiceFromParams(params) ?? recallChoice();
      if (!choice) {
        setBlocked({ message: "There is no quote to check out in this tab. Coverage starts from the results of an assessment.", choice: null });
        return;
      }
      const token = recallSession(choice.scanId);
      if (!token) {
        router.replace(SESSION_EXPIRED_HREF);
        return;
      }
      getAssessmentResult(choice.assessmentId, token)
        .then(result => {
          if (cancelled) return;
          const valid = isUnderwritingResult(result) ? validChoice(result, choice) : null;
          if (!valid || !isUnderwritingResult(result)) {
            setBlocked({ message: "That limit or plan is not part of your quote. Choose again from your results.", choice });
            return;
          }
          rememberChoice(choice);
          setReady({ choice, result, ...valid });
        })
        .catch((cause: unknown) => {
          if (cancelled) return;
          if (cause instanceof ApiError && (cause.code === "unauthorized" || cause.code === "expired")) {
            router.replace(SESSION_EXPIRED_HREF);
            return;
          }
          setBlocked({ message: "We could not load your quote. Please try again in a moment.", choice });
        });
    });
    return () => {
      cancelled = true;
    };
  }, [params, router]);

  // `attached`: the assessment was just added to the buyer's organization, so a second pre_checkout_required is a failure, not a loop.
  async function pay(attached = false) {
    if (!ready || busy) return;
    const { choice, result } = ready;
    const token = recallSession(choice.scanId);
    if (!token) {
      router.replace(SESSION_EXPIRED_HREF);
      return;
    }
    setBusy(true);
    setFailure(null);
    // DEMO ONLY. The demo answers from a recording in the browser and never leaves for Stripe: the policy is opened (a write
    // the recording knows moves the story on) and the page goes straight to the confirmation, whatever checkoutUrl says.
    // Literal comparison, as DN-09 asks: every other build drops this block.
    if (process.env.NEXT_PUBLIC_ARCA_MODE === "demo") {
      await startPolicyCheckout(choice.assessmentId,
        { limitAmount: choice.limitAmount, paymentOption: choice.paymentOption }, token).catch(() => null);
      router.push("/checkout/confirmation");
      return;
    }
    try {
      const opened = await startPolicyCheckout(choice.assessmentId,
        { limitAmount: choice.limitAmount, paymentOption: choice.paymentOption }, token);
      if (opened.status === "issued" || !opened.checkoutUrl) {
        router.push("/checkout/confirmation");
        return;
      }
      // Stripe's own page. The button stays busy until the browser leaves.
      window.location.assign(opened.checkoutUrl);
    } catch (cause) {
      if (!(cause instanceof ApiError)) {
        setFailure({ message: "Something went wrong. Please try again.", retry: true });
      } else if (cause.code === "policy_exists") {
        router.push("/checkout/confirmation");
        return;
      } else if (cause.code === "pre_checkout_required" && !attached) {
        // The policy is issued to an organization. Someone signed in with one adds this assessment to it and pays at once; anyone else
        // goes through the pre-checkout (account and firm), which opens the payment from here afterwards.
        try {
          const claim = await createClaim(token);
          const org = await existingOrg(claim.email);
          if (org) {
            await attachAnalysis(org.id, claim.claimId);
            setBusy(false);
            await pay(true);
            return;
          }
          savePendingClaim({ ...claim, purpose: "policy" });
          seedFromClaim(claim, result);
          router.push(`/app/signup?claim=${encodeURIComponent(claim.claimId)}`);
          return;
        } catch (attach) {
          if (attach instanceof ApiError && attach.code === "payment_required") {
            setFailure({ message: "Your organization's plan is not active, so this assessment can't be added to it yet. Renew it from Billing, then come back to buy the policy.", retry: false, billing: true });
          } else {
            setFailure({ message: "We could not start your account. Please try again.", retry: true });
          }
        }
      } else if (cause.code === "unauthorized" || cause.code === "expired") {
        router.replace(SESSION_EXPIRED_HREF);
        return;
      } else if (cause.code === "invalid_request") {
        setFailure({ message: "Your quote can't be bought with that choice. Go back to your results and choose again.", retry: false });
      } else if (cause.code === "network") {
        setFailure({ message: "We could not reach ARCA. Check your connection and try again: your choice is kept.", retry: true });
      } else {
        setFailure({ message: "We could not open the payment. Please try again in a moment.", retry: true });
      }
      setBusy(false);
    }
  }

  const aside = (
    <ul className="space-y-3">
      <li className="flex gap-2.5"><LockKeyhole aria-hidden className="mt-1 h-3.5 w-3.5 shrink-0" />Secure payment by Stripe: your card goes to Stripe, never to ARCA.</li>
      <li className="flex gap-2.5"><ShieldCheck aria-hidden className="mt-1 h-3.5 w-3.5 shrink-0" />Your policy is issued as soon as the payment is confirmed.</li>
    </ul>
  );

  if (blocked) {
    return (
      <FunnelFrame eyebrow="Get covered" title="Let's get back to your quote." aside={aside}>
        <FunnelCard>
          <p role="alert" className="text-sm leading-7">{blocked.message}</p>
          <Link href={blocked.choice ? resultsHref(blocked.choice) : "/quote"} className={`${buttonClass.primary} mt-5`}>
            {blocked.choice ? "Back to your results" : "Start an assessment"}
          </Link>
        </FunnelCard>
      </FunnelFrame>
    );
  }

  if (!ready) {
    return (
      <p role="status" className="flex items-center gap-2 text-sm text-marino/70">
        <Loader2 aria-hidden className="h-4 w-4 animate-spin" />
        Loading your quote…
      </p>
    );
  }

  const { title, detail } = planLabel(ready.plan);
  return (
    <FunnelFrame eyebrow="Get covered" title="Review your coverage."
      description="Check the limit and the plan. Payment is on Stripe's secure page, and your policy is issued once it's confirmed."
      aside={aside}>
      <FunnelCard>
        <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-marino/60">AI Professional Malpractice</p>
        <dl className="mt-4 divide-y divide-marino/10 border-y border-marino/10">
          <Row term="Limit" value={`${limitLabel(ready.limit.limit)} per claim`} />
          <Row term="Annual premium" value={usd(ready.limit.annualPremium)} />
          <Row term="Plan" value={`${title} · ${detail}`} />
        </dl>
        <Link href={resultsHref(ready.choice)} className="mt-3 inline-block text-sm font-semibold underline underline-offset-2">
          Change limit or plan
        </Link>
        <div className="mt-7">
          <button
            type="button"
            onClick={() => void pay()}
            disabled={busy}
            aria-busy={busy}
            className="group inline-flex items-center gap-3 rounded-full bg-oro py-2 pl-6 pr-2 font-heading text-base font-medium text-marino transition-transform motion-safe:hover:-translate-y-px focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-marino disabled:opacity-70"
          >
            {busy ? "Opening secure payment…" : "Continue to secure payment"}
            <span className="grid h-9 w-9 place-items-center rounded-full bg-white">
              {busy ? <Loader2 aria-hidden className="h-4 w-4 animate-spin" /> : <ArrowRight aria-hidden className="h-4 w-4" />}
            </span>
          </button>
        </div>
        {failure && (
          <div role="alert" className="mt-4 rounded-2xl bg-bruma/60 p-4 text-sm leading-6">
            <p>{failure.message}</p>
            {failure.billing ? (
              <Link href="/app/billing" className="mt-2 inline-block font-semibold underline underline-offset-2">
                Go to Billing
              </Link>
            ) : !failure.retry && (
              <Link href={resultsHref(ready.choice)} className="mt-2 inline-block font-semibold underline underline-offset-2">
                Back to your results
              </Link>
            )}
          </div>
        )}
      </FunnelCard>
    </FunnelFrame>
  );
}

function Row({ term, value }: { term: string; value: string }) {
  return (
    <div className="flex flex-col gap-1 py-3 text-sm sm:flex-row sm:items-baseline sm:justify-between sm:gap-6">
      <dt className="text-marino/65">{term}</dt>
      <dd className="font-semibold tabular-nums sm:text-right">{value}</dd>
    </div>
  );
}

export default function CheckoutPage() {
  return (
    <Suspense fallback={null}>
      <CheckoutScreen />
    </Suspense>
  );
}
