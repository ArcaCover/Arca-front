"use client";

import { Suspense, useEffect, useState } from "react";
import Link from "next/link";
import { ArrowRight, Loader2, Mail } from "lucide-react";
import type { Policy } from "@arca/contracts";

import { activeOrg } from "@/components/app/AppContext";
import FunnelFrame, { FunnelCard } from "@/components/app/FunnelFrame";
import PolicySummary from "@/components/checkout/PolicySummary";
import { SuccessCheck } from "@/components/ui/SuccessCheck";
import { getPolicy } from "@/lib/api/client";
import { recallSession } from "@/lib/api/session";
import { getMe } from "@/lib/app/client";
import { currentAppSession } from "@/lib/app/session";
import { POLL_ATTEMPTS, POLL_INTERVAL_MS, recallChoice } from "@/lib/checkout";

// Stripe's success page sends the firm here. The policy is issued when the back hears from Stripe (its webhook), which can take a
// moment after the redirect, so the page asks once a second, for about fifteen seconds. Still pending after that is not an error:
// the payment is being processed and the confirmation follows. Nothing here says paid, received or thanks for the payment: what
// the firm gets is a policy, issued, and its access.
const CONTACT = "hello@arcacover.com";

type State =
  | { kind: "waiting" }
  | { kind: "issued"; policy: Policy }
  | { kind: "processing" }
  | { kind: "cancelled" };

const wait = (ms: number) => new Promise(resolve => setTimeout(resolve, ms));

function ConfirmationScreen() {
  const [state, setState] = useState<State>({ kind: "waiting" });
  const [firm, setFirm] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    const choice = recallChoice();
    const token = choice ? recallSession(choice.scanId) : null;
    void (async () => {
      if (!choice || !token) {
        // Another tab or device: this one cannot read the policy, and the account shows it.
        await Promise.resolve();
        if (!cancelled) setState({ kind: "processing" });
        return;
      }
      for (let attempt = 0; attempt < POLL_ATTEMPTS && !cancelled; attempt += 1) {
        const policy = await getPolicy(choice.assessmentId, token).catch(() => null);
        if (cancelled) return;
        if (policy?.status === "issued" && policy.policyNumber) {
          setState({ kind: "issued", policy });
          return;
        }
        if (policy?.status === "cancelled") {
          setState({ kind: "cancelled" });
          return;
        }
        if (attempt < POLL_ATTEMPTS - 1) await wait(POLL_INTERVAL_MS);
      }
      if (!cancelled) setState({ kind: "processing" });
    })();
    // The insured firm is the organization's name, which is the legal name typed in the pre-checkout.
    currentAppSession()
      .then(session => (session ? getMe().then(me => activeOrg(me.organizations)?.name ?? null) : null))
      .catch(() => null)
      .then(name => {
        if (!cancelled) setFirm(name);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  if (state.kind === "waiting") {
    return (
      <FunnelFrame eyebrow="Get covered" title="Confirming your payment…"
        description="This takes a few seconds. Keep this page open.">
        <FunnelCard>
          <p role="status" className="flex items-center gap-3 text-sm">
            <Loader2 aria-hidden className="h-5 w-5 animate-spin text-cielo motion-reduce:animate-none" />
            Issuing your policy…
          </p>
        </FunnelCard>
      </FunnelFrame>
    );
  }

  if (state.kind === "issued") {
    return (
      <FunnelFrame eyebrow="You're covered" title="Your policy is issued."
        description="Your coverage is active and your ARCA workspace is open: your policy, your score and your action plan, in one place.">
        <FunnelCard>
          <SuccessCheck className="mb-5 h-14 w-14 text-verde" />
          <PolicySummary policy={state.policy} firm={firm} />
          <GoToCoverage />
        </FunnelCard>
      </FunnelFrame>
    );
  }

  return (
    <FunnelFrame eyebrow="Get covered"
      title={state.kind === "cancelled" ? "This policy is not active." : "We're processing your policy."}
      description={state.kind === "cancelled"
        ? "Write to us and we'll sort it out with you."
        : "It can take a few minutes. As soon as it's issued, your policy appears in your account, under Coverage."}>
      <FunnelCard>
        <p role="status" className="text-sm leading-7">
          {state.kind === "cancelled"
            ? "The policy for this quote was cancelled."
            : "There is nothing else to do on your side."}
        </p>
        <p className="mt-3 flex items-center gap-2 text-sm text-marino/75">
          <Mail aria-hidden className="h-4 w-4 shrink-0" />
          Questions? Write to{" "}
          <a href={`mailto:${CONTACT}`} className="font-semibold underline underline-offset-2">{CONTACT}</a>
        </p>
        {state.kind === "processing" && <GoToCoverage />}
      </FunnelCard>
    </FunnelFrame>
  );
}

// The close of the purchase: the platform, where the policy lives (founder decision, 2026-12-03).
function GoToCoverage() {
  return (
    <Link
      href="/app/coverage"
      className="group mt-7 inline-flex items-center gap-3 rounded-full bg-oro py-2 pl-6 pr-2 font-heading text-base font-medium text-marino transition-transform motion-safe:hover:-translate-y-px focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-marino"
    >
      Go to your coverage
      <span className="grid h-9 w-9 place-items-center rounded-full bg-white motion-safe:transition-transform motion-safe:group-hover:translate-x-0.5">
        <ArrowRight aria-hidden className="h-4 w-4" />
      </span>
    </Link>
  );
}

export default function ConfirmationPage() {
  return (
    <Suspense fallback={null}>
      <ConfirmationScreen />
    </Suspense>
  );
}
