"use client";

import { useState } from "react";
import Link from "next/link";
import { FileWarning, Handshake, MessageSquareQuote, ShieldCheck, ShieldOff } from "lucide-react";
import type { PolicyView } from "@arca/contracts";

import PolicySummary from "@/components/checkout/PolicySummary";
import { currentPolicy, policyState, type PolicyState } from "@/lib/app/policies";
import { useOrgPolicies } from "@/lib/app/use-org-policies";

import { useApp } from "@/components/app/AppContext";
import { SampleGate } from "@/components/app/shell/OrgNotices";
import { Badge, Card, Dialog, PageHeader, ReadOnlyNotice, buttonClass, usePreview } from "@/components/app/ui";
import { FIRST_PARTY_GROUP, THIRD_PARTY_GROUP } from "@/components/coverage/coverage-details";
import { useCan } from "@/lib/app/access";
import { ILLUSTRATIVE_LIMITS } from "@/lib/app/mock/records";

type Open = "quote" | "broker" | null;

const POLICY_TITLE: Record<PolicyState, string> = {
  active: "Your policy is active",
  upcoming: "Your policy is issued",
  expired: "Your policy has ended",
};

function IssuedPolicy({ policy }: { policy: PolicyView }) {
  return (
    <Card className="mb-6">
      <div className="mb-5 flex items-center gap-3">
        <span className="grid h-10 w-10 shrink-0 place-items-center rounded-2xl bg-bruma">
          <ShieldCheck aria-hidden className="h-5 w-5" />
        </span>
        <div>
          <h2 className="font-heading text-lg font-semibold">{POLICY_TITLE[policyState(policy)]}</h2>
          <p className="text-sm text-marino/70">AI Professional Malpractice, issued to {policy.insured.name}.</p>
        </div>
      </div>
      <PolicySummary policy={policy} firm={policy.insured.name} />
    </Card>
  );
}

function Coverage({ insured }: { insured: boolean }) {
  const [open, setOpen] = useState<Open>(null);
  const close = () => setOpen(null);
  const preview = usePreview();
  // Quotes and broker introductions speak for the organization, so they follow org.update (DN-11 §6.2).
  // The rest read the page; only the debug switch brings the buttons back.
  const canAct = useCan("org.update");

  return (
    <>
      {!canAct && <ReadOnlyNotice>Ask an owner or admin to request a quote or connect with a broker.</ReadOnlyNotice>}
      <Card>
        {insured ? (
          <h2 className="font-heading text-lg font-semibold">About your policy</h2>
        ) : (
          <div className="flex flex-wrap items-start gap-4">
            <span className="grid h-12 w-12 shrink-0 place-items-center rounded-2xl bg-bruma">
              <ShieldOff aria-hidden className="h-5 w-5" />
            </span>
            <div className="min-w-0 flex-1">
              <h2 className="font-heading text-lg font-semibold">No active policy</h2>
              <p className="mt-1 max-w-2xl text-sm text-marino/70">
                Coverage starts from an assessment: when its results end in a quote, you choose the limit and the plan and
                buy the policy from there.
              </p>
            </div>
          </div>
        )}
        {canAct && (
          <div className="mt-5 flex flex-wrap gap-2">
            <button type="button" onClick={() => setOpen("quote")} className={buttonClass.primary}>
              <MessageSquareQuote aria-hidden className="h-4 w-4" />
              Request a quote
            </button>
            <button type="button" onClick={() => setOpen("broker")} className={buttonClass.secondary}>
              <Handshake aria-hidden className="h-4 w-4" />
              Connect with a broker
            </button>
          </div>
        )}
      </Card>

      <Card
        className="mt-6"
        title="What the policy would cover"
        description="The eight coverages planned for AI Professional Malpractice."
        sample
        actions={<Badge>Coverage names pending validation</Badge>}
      >
        <div className="grid gap-6 md:grid-cols-2">
          {[THIRD_PARTY_GROUP, FIRST_PARTY_GROUP].map(group => (
            <div key={group.id}>
              <h3 className="font-heading text-base font-semibold">{group.label}</h3>
              <ul className="mt-3 space-y-3">
                {group.coverages.map(coverage => (
                  <li key={coverage.number} className="rounded-2xl bg-bruma/60 p-4">
                    <p className="text-sm font-semibold">{coverage.name}</p>
                    <p className="mt-1 text-sm text-marino/70">{coverage.description}</p>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      </Card>

      <Card
        className="mt-6"
        title="Limit options"
        description="Limits only. Your premium comes from your assessment's quote."
        sample="illustrative"
      >
        <ul className="grid gap-4 sm:grid-cols-3">
          {ILLUSTRATIVE_LIMITS.map(limit => (
            <li key={limit.key} className="rounded-2xl border border-marino/10 p-4">
              <p className="font-heading text-base font-semibold">{limit.name}</p>
              <dl className="mt-3 space-y-2 text-sm">
                <div className="flex justify-between gap-2">
                  <dt className="text-marino/60">Per claim</dt>
                  <dd className="font-semibold">{limit.perClaim}</dd>
                </div>
                <div className="flex justify-between gap-2">
                  <dt className="text-marino/60">Aggregate</dt>
                  <dd className="font-semibold">{limit.aggregate}</dd>
                </div>
              </dl>
              <p className="mt-3 text-xs text-marino/60">{limit.note}</p>
            </li>
          ))}
        </ul>
        <p className="mt-4 text-xs text-marino/60">Illustrative: your quote shows the limits you can buy.</p>
      </Card>

      <Dialog
        open={open === "quote"}
        onClose={close}
        title="Request a quote"
        footer={
          <button type="button" onClick={close} className={buttonClass.secondary}>
            Close
          </button>
        }
      >
        <p className="font-semibold">A quote starts from an assessment.</p>
        <p className="mt-2 text-marino/70">
          Run a scan and the assessment. When the results end in a quote, you choose the limit and the plan and buy the policy
          from there.
        </p>
        <Link href="/quote" className={`${buttonClass.primary} mt-4`}>
          Start an assessment
        </Link>
      </Dialog>

      <Dialog
        open={open === "broker"}
        onClose={close}
        title="Connect with a broker"
        description="Brokers are how most firms will buy ARCA coverage."
        footer={
          <>
            <button type="button" onClick={close} className={buttonClass.secondary}>
              Close
            </button>
            <button
              type="button"
              onClick={() => {
                close();
                preview("Broker introductions start once ARCA has a carrier partner.");
              }}
              className={buttonClass.primary}
            >
              Request an introduction
            </button>
          </>
        }
      >
        <p>
          ARCA will connect you with a certified broker who already works with law firms. They receive your score and report so
          the conversation starts from your actual practices.
        </p>
      </Dialog>
    </>
  );
}

/**
 * The ways into insurance claims, outside the sample gate since claims never need a paid plan. A policy that ended still lets the firm
 * report, for the days its reporting period runs on: whether a report is late is the API's to say.
 */
function ClaimLinks({ hasPolicy }: { hasPolicy: boolean }) {
  const canReport = useCan("claims.open");
  return (
    <>
      <Link href="/app/claims" className={buttonClass.ghost}>
        View claims
      </Link>
      {canReport && hasPolicy && (
        <Link href="/app/claims/new" className={buttonClass.secondary}>
          <FileWarning aria-hidden className="h-4 w-4" />
          Report an incident
        </Link>
      )}
    </>
  );
}

export default function CoveragePage() {
  const { me } = useApp();
  // Outside the sample gate: the policies need no paid access, so an expired one still shows here.
  const { policies, error } = useOrgPolicies();
  const policy = policies ? currentPolicy(policies) : null;
  return (
    <>
      <PageHeader
        eyebrow="Coverage"
        title="Your coverage"
        description="Your policy, what it covers and how to reach us about it."
        actions={me.claimsEnabled && <ClaimLinks hasPolicy={policy !== null} />}
      />
      {error && (
        <p role="alert" className="mb-6 text-sm text-rojo">
          {error}
        </p>
      )}
      {policy && <IssuedPolicy policy={policy} />}
      <SampleGate feature="coverage">
        <Coverage insured={policy !== null && policyState(policy) !== "expired"} />
      </SampleGate>
    </>
  );
}
