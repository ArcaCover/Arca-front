import type { PolicyView } from "@arca/contracts";

// The organization's policies as the platform shows them. Every figure and date is the API's: the screen only picks which one to
// show and whether it is in force today.

/** Today's calendar day (YYYY-MM-DD) in America/New_York, the zone the back issues and starts policies in. */
export function policyToday(now: Date = new Date()): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "America/New_York", year: "numeric", month: "2-digit", day: "2-digit" })
    .format(now);
}

/** In force from its first day up to, not including, its end day: the back's own rule for platform access. */
export function isInForce(policy: PolicyView, today: string = policyToday()): boolean {
  const { effectiveFrom, effectiveTo } = policy;
  return effectiveFrom !== null && effectiveTo !== null && effectiveFrom <= today && today < effectiveTo;
}

export type PolicyState = "active" | "upcoming" | "expired";

export function policyState(policy: PolicyView, today: string = policyToday()): PolicyState {
  if (isInForce(policy, today)) return "active";
  return policy.effectiveFrom !== null && today < policy.effectiveFrom ? "upcoming" : "expired";
}

/** The policy the pages lead with: one in force today, else the most recent (the API lists the most recent first). */
export function currentPolicy(policies: PolicyView[], today: string = policyToday()): PolicyView | null {
  return policies.find(policy => isInForce(policy, today)) ?? policies[0] ?? null;
}
