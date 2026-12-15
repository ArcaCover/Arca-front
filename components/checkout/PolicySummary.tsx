import type { Policy } from "@arca/contracts";

import { limitLabel } from "@/components/assessment/UnderwritingOutcome";

// An issued policy as the back holds it: every figure and date is the API's, the screen only formats them. Shared by the purchase
// confirmation and /app/coverage, where the policy lives afterwards.

export const usd = (value: number) => value.toLocaleString("en-US", { style: "currency", currency: "USD", maximumFractionDigits: 0 });

// The API's calendar days (YYYY-MM-DD) are read as midnight UTC and printed in UTC, so they stay the same day for every visitor.
export const day = (value: string) =>
  new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric", year: "numeric", timeZone: "UTC" }).format(new Date(value));

export function planText(policy: Policy): string {
  if (policy.paymentOption === "annual") return `Annual · ${usd(policy.totalAmount)} once a year`;
  const first = policy.firstInstallmentAmount !== policy.installmentAmount ? `, the first ${usd(policy.firstInstallmentAmount)}` : "";
  return `Monthly · ${policy.installmentCount} payments of ${usd(policy.installmentAmount)}${first}`;
}

export default function PolicySummary({ policy, firm }: { policy: Policy; firm: string | null }) {
  const rows: Array<[string, string]> = [
    ...(firm ? [["Insured firm", firm] as [string, string]] : []),
    ["Coverage", "AI Professional Malpractice"],
    ["Limit", `${limitLabel(policy.limitAmount)} per claim`],
    ["Annual premium", usd(policy.annualPremium)],
    ["Plan", planText(policy)],
    ...(policy.effectiveFrom && policy.effectiveTo
      ? [["Policy period", `${day(policy.effectiveFrom)} – ${day(policy.effectiveTo)}`] as [string, string]]
      : []),
  ];
  return (
    <div>
      <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-marino/60">Policy number</p>
      <p className="mt-1 font-heading text-2xl font-semibold tracking-tight tabular-nums break-all">{policy.policyNumber}</p>
      <dl className="mt-5 divide-y divide-marino/10 border-y border-marino/10">
        {rows.map(([term, value]) => (
          <div key={term} className="flex flex-col gap-1 py-3 text-sm sm:flex-row sm:items-baseline sm:justify-between sm:gap-6">
            <dt className="text-marino/65">{term}</dt>
            <dd className="font-semibold tabular-nums sm:text-right">{value}</dd>
          </div>
        ))}
      </dl>
    </div>
  );
}
