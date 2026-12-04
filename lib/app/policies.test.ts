import { describe, expect, it } from "vitest";

import { fixturePolicyView } from "@/lib/test-fixtures/assessment";

import { currentPolicy, isInForce, policyState, policyToday } from "./policies";

const term = (effectiveFrom: string, effectiveTo: string) => fixturePolicyView({ effectiveFrom, effectiveTo });

describe("an organization's policies", () => {
  it("counts the day in America/New_York, where the back issues policies", () => {
    // 03:00 UTC on Dec 4 is still Dec 3 in New York.
    expect(policyToday(new Date("2026-12-04T03:00:00Z"))).toBe("2026-12-03");
    expect(policyToday(new Date("2026-12-04T06:00:00Z"))).toBe("2026-12-04");
  });

  it("is in force from its first day up to, not including, its end day", () => {
    const policy = term("2026-12-03", "2027-12-03");
    expect(isInForce(policy, "2026-12-02")).toBe(false);
    expect(isInForce(policy, "2026-12-03")).toBe(true);
    expect(isInForce(policy, "2027-12-02")).toBe(true);
    expect(isInForce(policy, "2027-12-03")).toBe(false);
    expect(policyState(policy, "2026-12-01")).toBe("upcoming");
    expect(policyState(policy, "2027-12-03")).toBe("expired");
  });

  it("leads with the one in force, else the most recent", () => {
    const expired = term("2024-01-01", "2025-01-01");
    const active = term("2026-01-01", "2027-01-01");
    expect(currentPolicy([expired, active], "2026-06-01")).toBe(active);
    expect(currentPolicy([expired], "2026-06-01")).toBe(expired);
    expect(currentPolicy([], "2026-06-01")).toBeNull();
  });
});
