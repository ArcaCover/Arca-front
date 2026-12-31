import {
  ClaimNoticeList, InsuredClaimView, OpsClaimDetail,
  type ClaimNotice, type ClaimState, type FnolSubmission, type MeResponse, type OrgView, type Role,
} from "@arca/contracts";

import type { AppState } from "@/components/app/AppContext";

// Claims for the tests of these pages. Each one is parsed by the contract, so a test cannot stand on a shape the API would never send.

export const uuid = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12, "0")}`;
export const CLAIM_ID = uuid(1);
export const ORG_ID = uuid(100);
const AT = "2027-01-12T15:00:00.000Z";

export const REPORT: FnolSubmission = {
  awarenessDate: "2027-01-10", demand: { exists: true, kind: "demand_letter", receivedDate: "2027-01-10" },
  incidentCategory: "work_product_harm", shortDescription: "The research assistant cited two cases that do not exist.",
  aiSystems: [{ vendor: "Acme", tool: "Research Assistant", version: null }],
  contact: { name: "Dana Reyes", email: "dana@smithlaw.com", phone: "+1 305 555 0100" }, deadlines: [],
};

type Full = Extract<InsuredClaimView, { access: "full" }>;

/** An active claim as an owner or an admin sees it. */
export const firmClaim = (change: Partial<Full> = {}): Full =>
  InsuredClaimView.parse({
    access: "full", id: CLAIM_ID, caseNumber: "ARCA-CLM-2027-000001", label: "Under review", createdAt: AT, reportedAt: AT, revision: 4,
    policyNumber: "ARCA-FL-2026-000001", report: REPORT, documents: [], infoRequests: [],
    timeline: [{ event: "reported", at: AT }], decisions: [], actions: ["withdraw"], ...change,
  }) as Full;

const person = { userId: uuid(200), email: "handler@arca.example" };

/** A claim as its handler sees it, in triage. */
export const opsClaim = (change: Partial<OpsClaimDetail> = {}): OpsClaimDetail =>
  OpsClaimDetail.parse({
    id: CLAIM_ID, caseNumber: "ARCA-CLM-2027-000001", state: "triage" satisfies ClaimState, label: "Under review", revision: 7,
    insuredName: "Smith Law", orgId: ORG_ID,
    policy: { id: uuid(300), number: "ARCA-FL-2026-000001", effectiveFrom: "2026-12-03", effectiveTo: "2027-12-03", limitCents: 25_000_000 },
    otherPolicies: [], reportedAt: AT, convertedAt: null, daysSinceAwareness: 2, reportingEndsOn: "2028-02-01",
    flags: { lateNotice: false, outOfPeriod: false, onHold: false, urgent: false, updateDue: false },
    clocks: [{ clock: "coverage_position", dueAt: "2027-01-20T22:00:00.000Z", overdue: false, paused: false }],
    assignedTo: person, report: REPORT, confirmedCategory: null,
    narrative: { incidentDescription: "", aiOutputDescription: "", aiHowUsed: "", harmDescription: "", affectedMatterRef: "" },
    documents: [], infoRequests: [],
    coverage: { inForce: null, withinPeriod: null, withinRetro: null, triggered: [], reservationOfRights: false }, reserveCents: null,
    investigation: {
      causation: { system: "", input: "", output: "", howUsed: "", reviewProcess: "", linkToHarm: "" }, forensicVendor: null,
    },
    proposals: [], response: { arcaControlsDefense: false, counselAssigned: null, approvedCosts: [] }, settlement: null,
    payment: {
      payableCents: null, payee: null, retentionCents: null, retentionNote: null, overLimitNote: null,
      disbursementEnabled: false, paymentExecuted: false,
    },
    outcome: null, lossLessons: null, resolvedAt: null, closedAt: null, closesOn: null, reviewRequest: null, events: [], commands: [],
    ...change,
  });

export const notice = (change: Partial<ClaimNotice> = {}): ClaimNotice =>
  ClaimNoticeList.shape.notices.element.parse({
    id: uuid(400), kind: "decision_available", at: AT, read: false, claimId: CLAIM_ID, caseNumber: "ARCA-CLM-2027-000001", orgId: ORG_ID,
    clock: null, dueDate: null, ...change,
  });

export const testOrg = (role: Role = "owner", change: Partial<OrgView> = {}): OrgView => ({
  id: ORG_ID, name: "Smith Law", domain: "smithlaw.com", billingStatus: "active", role, deletionPending: false, paidAccess: true, ...change,
});

export const testMe = (change: Partial<MeResponse> = {}): MeResponse => ({
  user: { id: uuid(500), email: "me@smithlaw.com" }, organizations: [testOrg()], platformAdmin: false, claimsEnabled: true, ...change,
});

/** What the layout hands a private page, for one rendered alone. */
export const appState = (role: Role = "owner", change: Partial<AppState> = {}): AppState => {
  const org = testOrg(role);
  return { me: testMe({ organizations: [org] }), org, reload: () => {}, leave: () => {}, switchOrg: () => {}, ...change };
};
