// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { OpsClaimDetail, OpsClaimProposalView } from "@arca/contracts";

import { AccountContext } from "@/components/app/AppContext";
import { CLAIM_ID, opsClaim, testMe, uuid } from "@/components/app/claims/fixtures";
import { useOpsClaim } from "@/components/app/claims/useClaim";
import { ApiError } from "@/lib/api/client";
import { commandClaim, getOpsClaim } from "@/lib/app/claims-client";

import CaseStages from "./CaseStages";

vi.mock("@/lib/app/claims-client");

const ME = testMe({ opsRoles: ["claims_handler", "claims_lead"] });
const AT = "2027-01-15T15:00:00.000Z";
const user = () => userEvent.setup({ delay: null });

/** The stages as the page has them: reading and writing through useOpsClaim, with its problem above. */
function Case() {
  const { claim, busy, problem, run, reload } = useOpsClaim(CLAIM_ID);
  return (
    <>
      {problem && <p role="alert">{problem}</p>}
      <button onClick={() => void reload()}>read again</button>
      {claim && <CaseStages claim={claim} busy={busy} run={run} />}
    </>
  );
}

async function open(claim: OpsClaimDetail) {
  vi.mocked(getOpsClaim).mockResolvedValue(claim);
  render(
    <AccountContext.Provider value={{ me: ME, reload: () => {}, leave: () => {} } as never}>
      <Case />
    </AccountContext.Provider>,
  );
  await waitFor(() => expect(getOpsClaim).toHaveBeenCalled());
  await screen.findByRole("button", { name: "read again" });
}
const answers = (claim: OpsClaimDetail) => vi.mocked(commandClaim).mockResolvedValueOnce({ claim });
const refuses = (code: "claim_changed" | "claim_incomplete", message = "no") =>
  vi.mocked(commandClaim).mockRejectedValueOnce(new ApiError(code as never, message));
const sent = () => vi.mocked(commandClaim).mock.calls.map(([, revision, command]) => [revision, command]);
const press = (name: string) => screen.getByRole<HTMLButtonElement>("button", { name });
const box = (name: string | RegExp) => screen.getByLabelText<HTMLInputElement>(name);
const stage = (name: string) => screen.findByRole("group", { name });

const checksDone: OpsClaimDetail["coverage"] = {
  inForce: true, withinPeriod: true, withinRetro: "met", triggered: ["ai_work_product_errors"], reservationOfRights: true,
};
const reviewing = (change: Partial<OpsClaimDetail> = {}) => opsClaim({
  state: "coverage_review", commands: ["save_coverage", "set_reserve", "start_investigation", "send_to_decision"], ...change,
});
const investigating = (change: Partial<OpsClaimDetail> = {}) => opsClaim({
  state: "investigation", coverage: checksDone, reserveCents: 5_000_000,
  commands: ["save_coverage", "set_reserve", "save_investigation", "send_to_decision"], ...change,
});
const proposal = (change: Partial<OpsClaimProposalView> = {}): OpsClaimProposalView => ({
  id: uuid(600), result: "denied", reason: "The act came before the policy.", message: "We cannot cover this claim.",
  proposedBy: { userId: uuid(200), email: "handler@arca.example" }, proposedAt: AT, status: "open", reviewedBy: null, reviewedAt: null,
  selfApproved: false, reviewNote: null, ...change,
});
const deciding = (change: Partial<OpsClaimDetail> = {}) =>
  opsClaim({ state: "decision_pending", proposals: [proposal()], commands: ["approve_decision", "return_decision"], ...change });
const responding = (change: Partial<OpsClaimDetail> = {}) =>
  opsClaim({ state: "response_active", commands: ["save_response", "agree_settlement"], ...change });
const settled = (change: Partial<OpsClaimDetail> = {}) => opsClaim({
  state: "settlement_agreed", commands: ["compute_payable"],
  settlement: { amountCents: 3_000_000, breakdown: { indemnityCents: 1_500_000, defenseCents: 1_000_000, firstPartyCents: 500_000 } }, ...change,
});

beforeEach(() => {
  vi.resetAllMocks();
});
afterEach(cleanup);

describe("what each state shows", () => {
  it("offers no control that the API does not", async () => {
    await open(opsClaim({
      state: "closed", coverage: checksDone, reserveCents: 5_000_000, proposals: [proposal({ status: "approved" })], settlement: settled().settlement,
      outcome: "Settled with the client.", closedAt: AT, commands: ["add_note"],
      response: { arcaControlsDefense: true, counselAssigned: "Ruiz & Lee", approvedCosts: [{ description: "Filing", amountCents: 12_050 }] },
      payment: { ...settled().payment, payableCents: 2_500_000, payee: "The client", retentionCents: 500_000, retentionNote: "Per claim" },
    }));
    const page = within(await stage("Outcome").then(node => node.parentElement!));
    expect(page.queryAllByRole("button")).toEqual([]);
    expect(page.queryAllByRole("textbox")).toEqual([]);
    expect(page.queryAllByRole("radio")).toEqual([]);
    for (const text of ["Settled with the client.", "Ruiz & Lee", "$50,000", "$25,000", "AI Work Product Errors", "Per claim"]) {
      expect(page.getAllByText(text, { exact: false }).length).toBeGreaterThan(0);
    }
    expect(page.getAllByText("$120.50")).toHaveLength(2);
  });

  it("shows no stage the case has not reached", async () => {
    await open(opsClaim({ commands: ["start_coverage_review", "set_reserve"] }));
    await stage("Coverage and reserve");
    expect(screen.getByText(/checks open with the coverage review/)).toBeTruthy();
    for (const name of ["Investigation", "Decision", "Response", "Settlement and payment", "Outcome"]) {
      expect(screen.queryByRole("group", { name })).toBeNull();
    }
  });

  it("shows the policy's dates, its limit, the flags and the firm's request for a review", async () => {
    await open(reviewing({
      flags: { lateNotice: true, outOfPeriod: false, onHold: false, urgent: false, updateDue: false }, daysSinceAwareness: 45,
      reviewRequest: { reason: "The citations came later.", at: AT },
    }));
    const coverage = within(await stage("Coverage and reserve"));
    for (const text of ["Dec 3, 2026", "Dec 3, 2027", "Feb 1, 2028", "$250,000", /45 days after the firm knew/]) {
      expect(coverage.getByText(text)).toBeTruthy();
    }
    expect(coverage.queryByText(/Out of period:/)).toBeNull();
    expect(screen.getByText("The citations came later.")).toBeTruthy();
  });
});

describe("coverage, the reserve and the investigation", () => {
  it("saves the checks with the revision read, and the next command with the new one", async () => {
    await open(reviewing());
    await stage("Coverage and reserve");
    await user().click(within(screen.getByRole("group", { name: "Was the policy in force?" })).getByLabelText("Yes"));
    await user().click(within(screen.getByRole("group", { name: "Is it within the policy period?" })).getByLabelText("No"));
    await user().selectOptions(box("Retroactive date"), "No retroactive date on this policy");
    await user().click(box("AI Forensic Investigation"));
    await user().click(box("AI Work Product Errors"));
    await user().click(box(/reserves its rights/));
    const coverage: OpsClaimDetail["coverage"] = {
      inForce: true, withinPeriod: false, withinRetro: "no_retroactive_date",
      triggered: ["ai_work_product_errors", "ai_forensic_investigation"], reservationOfRights: true,
    };
    answers(reviewing({ revision: 8, coverage }));
    await user().click(press("Save checks"));
    expect(sent()).toEqual([[7, { type: "save_coverage", coverage }]]);

    answers(reviewing({ revision: 9, coverage, reserveCents: 1_250_050 }));
    await user().type(box("Reserve in dollars"), "$12,500.50");
    await user().click(press("Set reserve"));
    expect(sent()[1]).toEqual([8, { type: "set_reserve", reserveCents: 1_250_050, note: null }]);
    expect(screen.getByText("$12,500.50")).toBeTruthy();
    expect(screen.queryByText(/changes that are not saved/)).toBeNull();
  });

  it("tells an amount typed wrong beside its box and sends nothing", async () => {
    await open(reviewing());
    await stage("Coverage and reserve");
    await user().type(box("Reserve in dollars"), "12.500,00");
    await user().click(press("Set reserve"));
    const amount = box("Reserve in dollars");
    expect(screen.getByRole("alert").id).toBe(amount.getAttribute("aria-describedby"));
    expect(document.activeElement).toBe(amount);
    expect(commandClaim).not.toHaveBeenCalled();
  });

  it("keeps what is typed in one stage when another one saves", async () => {
    await open(investigating());
    await stage("Investigation");
    await user().type(box("Input"), "The brief, pasted whole");
    answers(investigating({ revision: 8, reserveCents: 100 }));
    await user().clear(box("Reserve in dollars"));
    await user().type(box("Reserve in dollars"), "1");
    await user().click(press("Set reserve"));
    expect(box("Input").value).toBe("The brief, pasted whole");

    const causation = { ...investigating().investigation.causation, input: "The brief, pasted whole" };
    answers(investigating({ revision: 9, investigation: { causation, forensicVendor: null } }));
    await user().click(press("Save investigation"));
    expect(sent()[1]).toEqual([8, { type: "save_investigation", causation, forensicVendor: null }]);
    // Saved: the boxes follow the claim again.
    expect(screen.queryByText(/changes that are not saved/)).toBeNull();
  });

  it("keeps the text of a refused save and says that somebody else's is saved now", async () => {
    await open(investigating());
    await stage("Investigation");
    await user().type(box("Output"), "Mine");
    const theirs = { ...investigating().investigation.causation, output: "Theirs", input: "Also theirs" };
    refuses("claim_changed");
    vi.mocked(getOpsClaim).mockResolvedValue(investigating({ revision: 12, investigation: { causation: theirs, forensicVendor: null } }));
    await user().click(press("Save investigation"));
    await screen.findByText(/Somebody else changed this while you were writing/);
    expect(screen.getByText(/What you typed is still here/)).toBeTruthy();
    expect(box("Output").value).toBe("Mine");
    expect(screen.getByText("Theirs")).toBeTruthy();
    // A box nobody touched here shows what the other person saved, and the next save does not undo it.
    expect(box("Input").value).toBe("Also theirs");
    answers(investigating({ revision: 13 }));
    await user().click(press("Save investigation"));
    expect(sent()[1]).toEqual([12, { type: "save_investigation", causation: { ...theirs, output: "Mine" }, forensicVendor: null }]);
  });

  it("brings a draft back when the stage closes and opens again", async () => {
    await open(investigating());
    await stage("Investigation");
    await user().type(box("Output"), "Half written");
    vi.mocked(getOpsClaim).mockResolvedValue(investigating({ state: "info_requested", commands: [], investigation: {
      causation: { ...investigating().investigation.causation, system: "Acme" }, forensicVendor: null } }));
    await user().click(press("read again"));
    expect(await screen.findByText(/come back when this can be edited again/)).toBeTruthy();
    expect(screen.queryByLabelText("Output")).toBeNull();
    vi.mocked(getOpsClaim).mockResolvedValue(investigating());
    await user().click(press("read again"));
    await waitFor(() => expect(box("Output").value).toBe("Half written"));
  });

  it("does not leave a stage with something unsaved in it, until it is saved or discarded", async () => {
    await open(investigating());
    await stage("Investigation");
    await user().type(box("Output"), "x");
    expect(press("Send to decision").disabled).toBe(true);
    await user().click(press("Discard changes"));
    expect(box("Output").value).toBe("");
    await user().type(box("Note for the record (optional)"), " Ready ");
    answers(deciding({ proposals: [], commands: ["propose_decision"], revision: 8 }));
    await user().click(press("Send to decision"));
    expect(sent()).toEqual([[7, { type: "send_to_decision", note: "Ready" }]]);
    // Its button is gone, so the focus goes to the stage the case is in.
    await waitFor(() => expect(document.activeElement).toBe(screen.getByRole("group", { name: "Decision" })));
  });

  it("sends one command for two quick clicks", async () => {
    await open(reviewing());
    await stage("Coverage and reserve");
    let answer!: (value: { claim: OpsClaimDetail }) => void;
    vi.mocked(commandClaim).mockReturnValue(new Promise(resolve => { answer = resolve; }));
    await user().dblClick(press("Start an investigation"));
    expect(press("Moving…").disabled).toBe(true);
    expect(press("Save checks").disabled).toBe(true);
    answer({ claim: investigating({ revision: 8 }) });
    await stage("Investigation");
    expect(commandClaim).toHaveBeenCalledTimes(1);
  });

  it("tells a text over the limit and does not cut it", async () => {
    await open(investigating());
    await stage("Investigation");
    const long = "a".repeat(2001);
    await user().click(box("AI system"));
    await user().paste(long);
    expect(box("AI system").value).toBe(long);
    await user().click(press("Save investigation"));
    expect(screen.getByRole("alert").textContent).toMatch(/Shorten this to 2,000 characters: it has 2,001/);
    expect(commandClaim).not.toHaveBeenCalled();
  });
});

describe("the decision", () => {
  it("proposes with the reason and the message each in its place, and needs the three", async () => {
    await open(deciding({ proposals: [], commands: ["propose_decision"] }));
    await stage("Decision");
    await user().click(press("Propose decision"));
    expect(screen.getAllByRole("alert")).toHaveLength(3);
    expect(commandClaim).not.toHaveBeenCalled();
    await user().click(box("Accept in part"));
    await user().type(box("Reason"), "For us");
    await user().type(box("Message to the firm"), "For them");
    answers(deciding({ revision: 8, commands: [] }));
    await user().click(press("Propose decision"));
    expect(sent()).toEqual([[7, { type: "propose_decision", result: "partial", reason: "For us", message: "For them" }]]);
    expect(await screen.findByText(/waits for a claims lead/)).toBeTruthy();
  });

  it("shows a handler the proposal, with no way to approve it or return it", async () => {
    await open(deciding({ commands: [] }));
    const decision = within(await stage("Decision"));
    expect(decision.getByText(/Proposed by handler@arca.example/)).toBeTruthy();
    expect(decision.queryAllByRole("button")).toEqual([]);
  });

  it("approves only behind the message the firm will read", async () => {
    await open(deciding());
    await stage("Decision");
    await user().click(press("Approve…"));
    const dialog = within(screen.getByRole("dialog"));
    expect(dialog.getByText("We cannot cover this claim.")).toBeTruthy();
    expect(dialog.getByText("Not covered")).toBeTruthy();
    expect(dialog.queryByText("The act came before the policy.")).toBeNull();
    expect(dialog.queryByText(/You proposed this decision yourself/)).toBeNull();
    expect(commandClaim).not.toHaveBeenCalled();
    answers(opsClaim({ state: "denied", revision: 8, proposals: [proposal({ status: "approved" })], closesOn: "2027-02-14" }));
    await user().click(dialog.getByRole("button", { name: "Approve and tell the firm" }));
    expect(sent()).toEqual([[7, { type: "approve_decision", proposalId: uuid(600) }]]);
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
    expect(screen.getByText(/closes by itself on Feb 14, 2027/)).toBeTruthy();
    await waitFor(() => expect(document.activeElement).toBe(screen.getByRole("group", { name: "Decision" })));
  });

  it("tells the person who proposed it that they approve their own", async () => {
    await open(deciding({ proposals: [proposal({ proposedBy: { userId: ME.user.id, email: ME.user.email } })] }));
    await stage("Decision");
    await user().click(press("Approve…"));
    expect(within(screen.getByRole("dialog")).getByText(/You proposed this decision yourself/)).toBeTruthy();
  });

  it("closes the dialog on a refused approval, so the reason can be read", async () => {
    await open(deciding());
    await stage("Decision");
    await user().click(press("Approve…"));
    refuses("claim_incomplete", "Not yet");
    await user().click(press("Approve and tell the firm"));
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
    expect(screen.getByRole("alert").textContent).toBe("Not yet");
    expect(screen.getByText("The decision was not approved.")).toBeTruthy();
  });

  it("returns the open proposal, never without a note, and keeps the earlier ones in sight", async () => {
    await open(deciding({ proposals: [proposal(), proposal({ id: uuid(601), status: "returned", reviewNote: "Check the dates", message: "Old" })] }));
    await stage("Decision");
    expect(screen.getByText("Check the dates")).toBeTruthy();
    await user().click(press("Return to coverage review"));
    expect(commandClaim).not.toHaveBeenCalled();
    await user().type(box("Why"), "Cite the clause");
    answers(reviewing({ revision: 8 }));
    await user().click(press("Return to coverage review"));
    expect(sent()).toEqual([[7, { type: "return_decision", proposalId: uuid(600), note: "Cite the clause" }]]);
  });
});

describe("after acceptance", () => {
  it("saves the defense and the costs, each with its amount", async () => {
    await open(responding());
    await stage("Response");
    await user().click(within(screen.getByRole("group", { name: "Does ARCA control the defense?" })).getByLabelText("Yes"));
    await user().type(box("Counsel assigned"), "Ruiz & Lee");
    await user().click(press("Add a cost"));
    await user().click(press("Add a cost"));
    await user().type(box("Cost 2"), "Expert");
    await user().type(box("Amount of cost 2 in dollars"), "2,000");
    await user().click(press("Save response"));
    expect(commandClaim).not.toHaveBeenCalled();
    expect(document.activeElement).toBe(box("Cost 1"));
    await user().click(press("Remove cost 1"));
    const response = { arcaControlsDefense: true, counselAssigned: "Ruiz & Lee", approvedCosts: [{ description: "Expert", amountCents: 200_000 }] };
    answers(responding({ revision: 8, response }));
    await user().click(press("Save response"));
    expect(sent()).toEqual([[7, { type: "save_response", ...response }]]);
  });

  it("agrees a settlement of three amounts, with their sum in sight, once the response is saved", async () => {
    await open(responding());
    await stage("Response");
    expect(screen.getByText("Disbursement disabled — no carrier")).toBeTruthy();
    await user().type(box("Indemnity in dollars"), "15,000");
    await user().type(box("Defense in dollars"), "10,000.25");
    await user().click(press("Agree settlement"));
    expect(commandClaim).not.toHaveBeenCalled();
    await user().type(box("First-party costs in dollars"), "0");
    expect(screen.getByText("$25,000.25")).toBeTruthy();
    await user().type(box("Counsel assigned"), "Ruiz");
    expect(press("Agree settlement").disabled).toBe(true);
    await user().click(press("Discard changes"));
    answers(settled({ revision: 8 }));
    await user().click(press("Agree settlement"));
    expect(sent()).toEqual([
      [7, { type: "agree_settlement", breakdown: { indemnityCents: 1_500_000, defenseCents: 1_000_025, firstPartyCents: 0 } }],
    ]);
  });

  it("estimates the payable and refuses a retention over indemnity and defense", async () => {
    await open(settled());
    await stage("Settlement and payment");
    expect(screen.getByText("Disbursement disabled — no carrier")).toBeTruthy();
    await user().type(box("Payee"), "The client");
    await user().type(box("Note on the retention"), "Per claim");
    await user().type(box("Retention in dollars"), "25,000.01");
    expect(screen.getByRole("alert").textContent).toMatch(/cannot be more than indemnity and defense together: \$25,000\./);
    await user().click(press("Compute payable"));
    expect(commandClaim).not.toHaveBeenCalled();
    await user().clear(box("Retention in dollars"));
    await user().type(box("Retention in dollars"), "5,000");
    expect(screen.getByText("$25,000")).toBeTruthy();
    expect(screen.queryByLabelText(/goes over the policy's limit/)).toBeNull();
    answers(settled({ revision: 8, state: "payment_pending", commands: ["resolve"], payment: {
      ...settled().payment, payableCents: 2_500_000, payee: "The client", retentionCents: 500_000, retentionNote: "Per claim" } }));
    await user().click(press("Compute payable"));
    expect(sent()).toEqual([[7, {
      type: "compute_payable", payee: "The client", retentionCents: 500_000, retentionNote: "Per claim", overLimitNote: null,
    }]]);
    expect(screen.getByText("Disbursement disabled — no carrier")).toBeTruthy();
  });

  it("asks why only when the payable passes the policy's limit, and the limit itself does not", async () => {
    const policy = { ...settled().policy, limitCents: 2_500_000 };
    await open(settled({ policy }));
    await stage("Settlement and payment");
    await user().type(box("Payee"), "The client");
    await user().type(box("Note on the retention"), "Per claim");
    await user().type(box("Retention in dollars"), "5,000");
    expect(screen.queryByLabelText(/goes over the policy's limit/)).toBeNull();
    await user().clear(box("Retention in dollars"));
    await user().type(box("Retention in dollars"), "4,999.99");
    await user().click(press("Compute payable"));
    expect(commandClaim).not.toHaveBeenCalled();
    await user().type(box(/goes over the policy's limit/), "Agreed with the founder");
    answers(settled({ revision: 8 }));
    await user().click(press("Compute payable"));
    expect(sent()[0][1]).toMatchObject({ retentionCents: 499_999, overLimitNote: "Agreed with the founder" });
  });

  it("goes back to correct the settlement, resolves and reopens, each with its text", async () => {
    await open(settled({ commands: ["revise_settlement", "resolve", "reopen"] }));
    await stage("Outcome");
    for (const name of ["Go back to the response", "Mark as resolved", "Reopen the claim"]) await user().click(press(name));
    expect(commandClaim).not.toHaveBeenCalled();

    vi.mocked(commandClaim).mockRejectedValue(new ApiError("claim_incomplete" as never, "no"));
    await user().type(within(screen.getByRole("form", { name: "Correct the settlement" })).getByLabelText("Why"), "Wrong defense");
    await user().click(press("Go back to the response"));
    await user().type(screen.getByRole<HTMLTextAreaElement>("textbox", { name: "Outcome" }), "Paid by the firm");
    await user().click(press("Mark as resolved"));
    await user().type(within(screen.getByRole("form", { name: "Reopen the claim" })).getByLabelText("Why"), "New facts");
    await user().click(press("Reopen the claim"));
    expect(sent().map(([, command]) => command)).toEqual([
      { type: "revise_settlement", note: "Wrong defense" }, { type: "resolve", outcome: "Paid by the firm", lossLessons: null },
      { type: "reopen", note: "New facts" },
    ]);
    expect(screen.getByRole<HTMLTextAreaElement>("textbox", { name: "Outcome" }).value).toBe("Paid by the firm");
  });
});
