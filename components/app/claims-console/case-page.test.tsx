// @vitest-environment jsdom
import { useState, type AnchorHTMLAttributes } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import {
  OpsClaimCommand, type OpsClaimCommandType, type OpsClaimDetail, type OpsClaimDocumentView, type OpsClaimEventView,
} from "@arca/contracts";

import { AccountContext } from "@/components/app/AppContext";
import { CLAIM_CHANGED } from "@/components/app/claims/useClaim";
import { CLAIM_ID, REPORT, opsClaim, testMe, uuid } from "@/components/app/claims/fixtures";
import { ApiError } from "@/lib/api/client";
import {
  commandClaim, getOpsClaim, getOpsClaimLog, listClaimHandlers, opsDocumentLink, uploadOpsDocument,
} from "@/lib/app/claims-client";
import CasePage from "./CasePage";

const router = vi.hoisted(() => ({ replace: vi.fn(), push: vi.fn() }));
vi.mock("next/navigation", () => ({ useRouter: () => router }));
vi.mock("next/link", () => ({ default: (props: AnchorHTMLAttributes<HTMLAnchorElement>) => <a {...props} /> }));
vi.mock("@/lib/app/claims-client");
// The other half of the case, with a box of its own and a command whose button goes away.
vi.mock("./CaseStages", () => ({
  default: function Stages({ claim, run }: { claim: OpsClaimDetail; run: (command: OpsClaimCommand) => Promise<boolean> }) {
    const [text, setText] = useState("");
    return (
      <>
        <textarea aria-label="Stage draft" value={text} onChange={event => setText(event.target.value)} />
        {claim.commands.includes("start_coverage_review") && (
          <button type="button" onClick={() => void run({ type: "start_coverage_review", note: null })}>Start coverage review</button>
        )}
      </>
    );
  },
}));

const AT = "2027-01-13T15:00:00.000Z";
const handler = { userId: uuid(200), email: "handler@arca.example" };
const other = { userId: uuid(201), email: "other@arca.example" };
const leave = vi.fn();

/** The page of somebody of ARCA who belongs to no organization: anything that asks for one throws. */
async function open(claim: OpsClaimDetail) {
  vi.mocked(getOpsClaim).mockResolvedValue(claim);
  const user = userEvent.setup();
  render(<Page />);
  await screen.findByRole("heading", { level: 1, name: claim.caseNumber });
  return user;
}
const me = testMe({ organizations: [], opsRoles: ["claims_handler"], user: { id: handler.userId, email: handler.email } });
const Page = () => (
  <AccountContext.Provider value={{ me, reload: () => {}, leave, switchOrg: () => {} }}>
    <CasePage claimId={CLAIM_ID} />
  </AccountContext.Provider>
);

/** The API applies the command and answers the claim one revision later. */
const applied = (change: Partial<OpsClaimDetail> = {}) =>
  vi.mocked(commandClaim).mockResolvedValueOnce({ claim: opsClaim({ revision: 8, ...change }) });
const sent = () => vi.mocked(commandClaim).mock.calls.map(([, revision, command]) => {
  // What the contract would refuse never passes for sent.
  OpsClaimCommand.parse(command);
  return { revision, command };
});
const tab = (name: string) => screen.getByRole("tab", { name });
const button = (name: string | RegExp) => screen.getByRole("button", { name });
const box = (name: string | RegExp) => screen.getByLabelText<HTMLInputElement>(name);
const withCommands = (...commands: OpsClaimCommandType[]) => opsClaim({ commands });

beforeEach(() => {
  vi.resetAllMocks();
  vi.mocked(getOpsClaimLog).mockResolvedValue({ transitions: [] });
  vi.mocked(listClaimHandlers).mockResolvedValue({ handlers: [handler, other] });
});
afterEach(cleanup);

describe("what the case shows", () => {
  it("tells where it stands, what the firm sees, the flags, the targets and when it closes", async () => {
    await open(opsClaim({
      state: "info_requested", label: "Action needed", closesOn: "2027-02-12",
      flags: { lateNotice: true, outOfPeriod: false, onHold: true, urgent: false, updateDue: false },
      clocks: [
        { clock: "coverage_position", dueAt: "2027-01-20T22:00:00.000Z", overdue: false, paused: true },
        { clock: "insured_response", dueAt: "2027-01-12T22:00:00.000Z", overdue: true, paused: false },
      ],
    }));
    expect(screen.getByRole("heading", { name: "Information requested" })).toBeTruthy();
    for (const text of ["Smith Law", "The firm sees: Action needed", "Late notice", "On hold", "You", "Feb 12, 2027"]) {
      expect(screen.getByText(text)).toBeTruthy();
    }
    expect(screen.queryByText("Out of period")).toBeNull();
    const [paused, overdue] = within(screen.getByRole("list", { name: "Targets" })).getAllByRole("listitem");
    expect(paused.textContent).toBe("Coverage positiondue Jan 20, 2027, 5:00 PM ETPaused");
    expect(overdue.textContent).toBe("Firm's answerdue Jan 12, 2027, 5:00 PM ETOverdue");
  });

  it("offers nothing, and asks for no handlers, without a command", async () => {
    const user = await open(opsClaim({ otherPolicies: [{ id: uuid(301), number: "ARCA-FL-2025-000009", effectiveFrom: "2025-12-03", effectiveTo: "2026-12-03" }] }));
    for (const name of ["Case", "Information", "Record"]) {
      await user.click(tab(name));
      expect(within(screen.getByRole("tabpanel")).queryByRole("textbox")).toBeNull();
    }
    expect(screen.queryAllByRole("button", { hidden: true })).toEqual([]);
    expect(document.querySelector("form, input, select")).toBeNull();
    expect(listClaimHandlers).not.toHaveBeenCalled();
  });

  it.each([
    ["take", "Take this claim"], ["assign", "Assign to somebody else"], ["change_policy", "Change the policy"],
    ["confirm_category", "Confirm category"], ["record_demand", "Record a demand or a deadline"],
    ["convert_circumstance", "Convert to an active claim"], ["log_circumstance", "Log as a potential claim"],
    ["handle_circumstance", "Handle it now"], ["save_narrative", "Save"], ["close_info_request", "Close the open request"],
    ["request_info", "Ask the firm for information"], ["add_note", "Add a note"], ["log_communication", "Log a communication"],
  ] satisfies [OpsClaimCommandType, string][])("shows the control of %s, and no other's", async (command, name) => {
    await open(opsClaim({ commands: [command], otherPolicies: [{ id: uuid(301), number: "ARCA-FL-2025-000009", effectiveFrom: "2025-12-03", effectiveTo: "2026-12-03" }] }));
    expect(screen.getByRole("button", { name, hidden: true })).toBeTruthy();
    expect(document.querySelectorAll("form").length).toBe(command === "take" ? 0 : 1);
  });

  it("says a claim is not theirs to open, with the way back", async () => {
    vi.mocked(getOpsClaim).mockRejectedValue(new ApiError("forbidden", "Only the assigned handler can open this claim"));
    render(<Page />);
    expect(await screen.findByRole("heading", { name: "This claim is not yours to open" })).toBeTruthy();
    expect(screen.getByText("Only its handler and the claims leads can open a claim. If nobody has it yet, take it from the queue.")).toBeTruthy();
    expect(screen.getByRole("link", { name: "Back to the claims queue" }).getAttribute("href")).toBe("/app/admin/claims");
  });

  it("does not send anybody to the queue for a claim that is not there", async () => {
    vi.mocked(getOpsClaim).mockRejectedValue(new ApiError("not_found", "Not found"));
    render(<Page />);
    expect(await screen.findByText(/The link may also be incomplete/)).toBeTruthy();
    expect(screen.queryByText(/take it from the queue/)).toBeNull();
  });

  it("reads again after a first read that failed", async () => {
    vi.mocked(getOpsClaim).mockRejectedValueOnce(new ApiError("network", "We could not reach ARCA.")).mockResolvedValue(opsClaim());
    render(<Page />);
    expect((await screen.findByRole("alert")).textContent).toBe("We could not reach ARCA.");
    await userEvent.click(button("Try again"));
    expect(await screen.findByRole("heading", { name: "ARCA-CLM-2027-000001" })).toBeTruthy();
  });
});

describe("commands", () => {
  it("sends the revision last read, and the next one after it", async () => {
    const user = await open(withCommands("add_note"));
    await user.click(tab("Record"));
    for (const [note, revision] of [["First", 8], ["Second", 9]] as const) {
      applied({ revision, commands: ["add_note"] });
      await user.click(button("Add a note"));
      await user.type(box("Note"), `  ${note} `);
      await user.click(button("Add note"));
      // Folded and empty again, with the focus on its title.
      await waitFor(() => expect(document.activeElement).toBe(button("Add a note")));
      expect(box("Note").value).toBe("");
    }
    expect(sent()).toEqual([
      { revision: 7, command: { type: "add_note", text: "First" } }, { revision: 8, command: { type: "add_note", text: "Second" } },
    ]);
  });

  it("sends one command for two clicks", async () => {
    const user = await open(withCommands("take"));
    let answer!: (value: { claim: OpsClaimDetail }) => void;
    vi.mocked(commandClaim).mockReturnValue(new Promise(resolve => { answer = resolve; }));
    await user.dblClick(button("Take this claim"));
    answer({ claim: opsClaim({ revision: 8 }) });
    await waitFor(() => expect(screen.queryByRole("button", { name: /Tak/ })).toBeNull());
    expect(sent()).toEqual([{ revision: 7, command: { type: "take" } }]);
  });

  it("keeps what was typed when somebody changed the claim first, says so, and sends the new revision next", async () => {
    const user = await open(withCommands("save_narrative"));
    await user.type(box(/The harm/), "The client lost the motion.");
    vi.mocked(commandClaim).mockRejectedValueOnce(new ApiError("claim_changed", "changed"));
    vi.mocked(getOpsClaim).mockResolvedValue(opsClaim({
      revision: 9, commands: ["save_narrative"], narrative: { ...opsClaim().narrative, incidentDescription: "Written by a lead." },
    }));
    await user.click(button("Save"));

    const alert = await screen.findByRole("alert");
    expect(alert.textContent).toBe(CLAIM_CHANGED);
    expect(document.activeElement).toBe(alert);
    expect(box(/The harm/).value).toBe("The client lost the motion.");
    // The box nobody touched here follows the claim, so saving does not undo the lead's.
    expect(box(/The incident, in detail/).value).toBe("Written by a lead.");

    applied({ revision: 10, commands: ["save_narrative"] });
    await user.click(button("Save"));
    await waitFor(() => expect(commandClaim).toHaveBeenCalledTimes(2));
    expect(sent()[1]).toEqual({
      revision: 9, command: { type: "save_narrative", narrative: {
        ...opsClaim().narrative, incidentDescription: "Written by a lead.", harmDescription: "The client lost the motion." } },
    });
  });

  it("does not call the old claim current when it changed and cannot be read again", async () => {
    const user = await open(withCommands("take"));
    vi.mocked(commandClaim).mockRejectedValueOnce(new ApiError("claim_changed", "changed"));
    vi.mocked(getOpsClaim).mockRejectedValue(new ApiError("internal_error", "The claim could not be read"));
    await user.click(button("Take this claim"));
    expect((await screen.findByRole("alert")).textContent).toBe("The claim could not be read");
  });

  it("tells the handler, on the case itself, that the firm asked for a review", async () => {
    await open(opsClaim({ reviewRequest: { reason: "The citations came later.", at: AT } }));
    expect(screen.getAllByText("The firm asked for a review").length).toBeGreaterThan(0);
  });

  it("shows the text somebody else saved in the same box, before it is replaced", async () => {
    const user = await open(withCommands("save_narrative"));
    await user.type(box(/The harm/), "Mine");
    vi.mocked(commandClaim).mockRejectedValueOnce(new ApiError("claim_changed", "changed"));
    vi.mocked(getOpsClaim).mockResolvedValue(opsClaim({
      revision: 9, commands: ["save_narrative"], narrative: { ...opsClaim().narrative, harmDescription: "Theirs" } }));
    await user.click(button("Save"));
    expect(await screen.findByText("Theirs")).toBeTruthy();
    expect(box(/The harm/).value).toBe("Mine");
  });

  it("keeps the text on screen, with nothing to send it, when the claim no longer takes the command", async () => {
    const user = await open(withCommands("request_info"));
    await user.click(tab("Information"));
    await user.click(button("Ask the firm for information"));
    await user.type(box("Item 1: what you ask"), "The engagement letter");
    vi.mocked(commandClaim).mockRejectedValueOnce(new ApiError("claim_changed", "changed"));
    vi.mocked(getOpsClaim).mockResolvedValue(opsClaim({ revision: 9, state: "info_requested", label: "Action needed" }));
    await user.click(button("Send the request"));

    await screen.findByText(/no longer takes this/);
    expect(box("Item 1: what you ask").value).toBe("The engagement letter");
    expect(screen.queryByRole("button", { name: "Send the request" })).toBeNull();
    await user.click(button("Clear it"));
    expect(screen.queryByLabelText("Item 1: what you ask")).toBeNull();
  });

  it("keeps what is half written in every tab through a look at the others and an update of the claim", async () => {
    const user = await open(withCommands("save_narrative", "request_info", "log_communication", "take"));
    await user.type(box(/The matter affected/), "Case 12");
    await user.click(tab("Information"));
    await user.click(button("Ask the firm for information"));
    await user.type(box("Item 1: what you ask"), "The order");
    await user.click(tab("Coverage & decision"));
    await user.type(box("Stage draft"), "Half a reason");
    await user.click(tab("Record"));
    await user.click(button("Log a communication"));
    await user.type(box("With whom"), "Dana");
    applied({ commands: ["save_narrative", "request_info", "log_communication"] });
    await user.click(button("Take this claim"));
    await waitFor(() => expect(screen.queryByRole("button", { name: "Take this claim" })).toBeNull());

    expect(box("With whom").value).toBe("Dana");
    await user.click(tab("Coverage & decision"));
    expect(screen.getByRole<HTMLTextAreaElement>("textbox").value).toBe("Half a reason");
    await user.click(tab("Information"));
    expect(screen.getByRole<HTMLTextAreaElement>("textbox", { name: "Item 1: what you ask" }).value).toBe("The order");
    await user.click(tab("Case"));
    expect(screen.getByRole<HTMLTextAreaElement>("textbox", { name: /The matter affected/ }).value).toBe("Case 12");
  });

  it("moves the focus to the claim when a command takes its own button away", async () => {
    const user = await open(withCommands("start_coverage_review"));
    await user.click(tab("Coverage & decision"));
    applied({ state: "coverage_review" });
    await user.click(button("Start coverage review"));
    await waitFor(() => expect(document.activeElement?.contains(screen.getByRole("heading", { level: 1 }))).toBe(true));
    expect(document.activeElement).not.toBe(document.body);
  });

  it("assigns to another handler, and says so when the claim no longer opens", async () => {
    const user = await open(withCommands("assign"));
    await user.click(button("Assign to somebody else"));
    await screen.findByRole("option", { name: other.email });
    // Not whoever has it already.
    expect(screen.queryByRole("option", { name: handler.email })).toBeNull();
    await user.selectOptions(box("Claims handler"), other.email);
    vi.mocked(commandClaim).mockResolvedValueOnce({ claim: null });
    await user.click(button("Assign"));
    expect(await screen.findByRole("heading", { name: "Somebody else has this claim now" })).toBeTruthy();
    expect(screen.queryByText("Smith Law")).toBeNull();
    expect(screen.getByRole("link", { name: "Back to the claims queue" }).getAttribute("href")).toBe("/app/admin/claims");
    expect(sent()).toEqual([{ revision: 7, command: { type: "assign", handlerUserId: other.userId } }]);
  });

  it("changes the policy with a note, and confirms the category", async () => {
    const otherPolicies = [{ id: uuid(301), number: "ARCA-FL-2025-000009", effectiveFrom: "2025-12-03", effectiveTo: "2026-12-03" }];
    const user = await open(opsClaim({ commands: ["change_policy", "confirm_category"], otherPolicies }));
    await user.click(button("Change the policy"));
    await user.selectOptions(box("Policy"), uuid(301));
    expect(screen.getByRole<HTMLButtonElement>("button", { name: "Change policy" }).disabled).toBe(true);
    await user.type(box("Why this policy"), "In force that day");
    applied({ commands: ["confirm_category"] });
    await user.click(button("Change policy"));
    await waitFor(() => expect(screen.queryByRole("button", { name: "Change the policy" })).toBeNull());

    // It starts from the firm's own choice.
    expect(box("Category").value).toBe(REPORT.incidentCategory);
    await user.selectOptions(box("Category"), "bias_claim");
    applied({ revision: 9 });
    await user.click(button("Confirm category"));
    await waitFor(() => expect(commandClaim).toHaveBeenCalledTimes(2));
    expect(sent()).toEqual([
      { revision: 7, command: { type: "change_policy", policyId: uuid(301), note: "In force that day" } },
      { revision: 8, command: { type: "confirm_category", category: "bias_claim" } },
    ]);
  });
});

describe("a text over its limit", () => {
  const LONG = `${"x".repeat(4995)}, END`;
  const TOO_LONG = "Shorten this to 4,000 characters: it has 5,000.";
  const submit = (name: string) => screen.getByRole<HTMLButtonElement>("button", { name });
  async function paste(user: ReturnType<typeof userEvent.setup>, name: string | RegExp, text: string) {
    await user.clear(box(name));
    await user.click(box(name));
    await user.paste(text);
  }
  /** What is said of a box, as a screen reader ties it to the box. */
  const problemOf = (name: string | RegExp) => {
    const id = box(name).getAttribute("aria-invalid") === "true" && box(name).getAttribute("aria-describedby");
    return id ? document.getElementById(id)?.textContent : null;
  };

  it("keeps a pasted note whole, says it is too long and sends it once it fits", async () => {
    const user = await open(withCommands("add_note"));
    await user.click(tab("Record"));
    await user.click(button("Add a note"));
    await paste(user, "Note", LONG);
    expect(box("Note").value).toBe(LONG);
    expect(problemOf("Note")).toBe(TOO_LONG);
    expect(submit("Add note").disabled).toBe(true);
    fireEvent.submit(screen.getByRole("form", { name: "Add a note" }));
    expect(commandClaim).not.toHaveBeenCalled();

    await paste(user, "Note", LONG.slice(-4000));
    expect(problemOf("Note")).toBeNull();
    applied();
    await user.click(submit("Add note"));
    await waitFor(() => expect(commandClaim).toHaveBeenCalled());
    expect(sent()[0].command).toEqual({ type: "add_note", text: LONG.slice(-4000) });
  });

  it("does the same with a note that may be left blank, and with the reason for another policy", async () => {
    const otherPolicies = [{ id: uuid(301), number: "ARCA-FL-2025-000009", effectiveFrom: "2025-12-03", effectiveTo: "2026-12-03" }];
    const user = await open(opsClaim({ commands: ["log_circumstance", "change_policy"], otherPolicies }));
    await user.click(button("Log as a potential claim"));
    await paste(user, /Note on why it is only logged/, LONG);
    expect(problemOf(/Note on why it is only logged/)).toBe(TOO_LONG);
    expect(submit("Log it").disabled).toBe(true);

    await user.click(button("Change the policy"));
    await user.selectOptions(box("Policy"), uuid(301));
    await paste(user, "Why this policy", LONG);
    expect(problemOf("Why this policy")).toBe(TOO_LONG);
    expect(submit("Change policy").disabled).toBe(true);
  });

  it("holds a communication for either of its texts", async () => {
    const user = await open(withCommands("log_communication"));
    await user.click(tab("Record"));
    await user.click(button("Log a communication"));
    await user.selectOptions(box("How"), "email");
    await user.selectOptions(box("Direction"), "inbound");
    await user.type(box("Day it happened"), "2027-01-15");
    await paste(user, "With whom", "y".repeat(201));
    await paste(user, "What was said", LONG);
    expect(box("With whom").value).toHaveLength(201);
    expect(problemOf("With whom")).toBe("Shorten this to 200 characters: it has 201.");
    expect(box("What was said").value).toBe(LONG);
    expect(problemOf("What was said")).toBe(TOO_LONG);

    await paste(user, "What was said", "Short");
    expect(submit("Log it").disabled).toBe(true);
    await paste(user, "With whom", "y".repeat(200));
    expect(submit("Log it").disabled).toBe(false);
    await paste(user, "What was said", LONG);
    expect(submit("Log it").disabled).toBe(true);
  });

  it("holds the account for one box, and a request for one question", async () => {
    const user = await open(withCommands("save_narrative", "request_info"));
    await paste(user, /The matter affected/, "z".repeat(2001));
    expect(problemOf(/The matter affected/)).toBe("Shorten this to 2,000 characters: it has 2,001.");
    expect(submit("Save").disabled).toBe(true);
    await paste(user, /The matter affected/, "Case 12");
    expect(submit("Save").disabled).toBe(false);

    await user.click(tab("Information"));
    await user.click(button("Ask the firm for information"));
    await user.type(box("Item 1: what you ask"), "The order");
    await user.click(button("Ask for something else"));
    await paste(user, "Item 2: what you ask", "z".repeat(1001));
    expect(problemOf("Item 2: what you ask")).toBe("Shorten this to 1,000 characters: it has 1,001.");
    expect(submit("Send the request").disabled).toBe(true);
  });
});

it("has the browser refuse a year of five digits in every date", async () => {
  const user = await open(withCommands("record_demand", "request_info", "log_communication"));
  await user.click(button("Record a demand or a deadline"));
  await user.click(button("Add a deadline"));
  const dates = [...document.querySelectorAll<HTMLInputElement>('input[type="date"]')];
  expect(dates).toHaveLength(4);
  for (const date of dates) {
    fireEvent.change(date, { target: { value: "20277-02-01" } });
    expect(date.validity.rangeOverflow).toBe(true);
    fireEvent.change(date, { target: { value: "2027-02-01" } });
    expect(date.validity.valid).toBe(true);
  }
});

describe("demands and circumstances", () => {
  it("records a deadline alone, but never half a demand", async () => {
    const user = await open(withCommands("record_demand"));
    await user.click(button("Record a demand or a deadline"));
    const record = screen.getByRole<HTMLButtonElement>("button", { name: "Record" });
    expect(record.disabled).toBe(true);
    await user.click(button("Add a deadline"));
    await user.selectOptions(box("Deadline 1: who set it"), "court");
    expect(record.disabled).toBe(true);
    await user.type(box("Deadline 1: day"), "2027-02-01");
    expect(record.disabled).toBe(false);
    await user.selectOptions(box("Kind of demand"), "lawsuit");
    expect(record.disabled).toBe(true);
    await user.selectOptions(box("Kind of demand"), "");
    applied();
    await user.click(record);
    await waitFor(() => expect(commandClaim).toHaveBeenCalled());
    expect(sent()[0].command).toEqual({ type: "record_demand", demand: null, deadlines: [{ kind: "court", date: "2027-02-01" }] });
  });

  it("converts a circumstance with its demand, uploaded first, and keeps the form through the upload", async () => {
    const circumstance = { state: "circumstance_noted", label: "Logged", commands: ["convert_circumstance", "handle_circumstance"] } as const;
    const user = await open(opsClaim({ ...circumstance, commands: [...circumstance.commands] }));
    await user.click(button("Convert to an active claim"));
    await user.selectOptions(box("Kind of demand"), "lawsuit");
    await user.type(box("Day the firm received it"), "2027-01-11");

    const file = new File(["%PDF"], "complaint.pdf", { type: "application/pdf" });
    const document: OpsClaimDocumentView = {
      id: uuid(600), purpose: "demand", name: "complaint.pdf", contentType: "application/pdf", sizeBytes: 4, uploadedAt: AT,
      available: true, uploadedBy: handler, uploadedByArca: true,
    };
    vi.mocked(getOpsClaim).mockResolvedValue(opsClaim({ ...circumstance, commands: [...circumstance.commands], documents: [document] }));
    await user.upload(box("Upload a document of the demand"), file);
    expect(uploadOpsDocument).toHaveBeenCalledWith(CLAIM_ID, file, { purpose: "demand" });
    const list = await screen.findByRole("list", { name: "Documents of the demand" });
    expect(list.textContent).toContain("Sent by handler@arca.example, ARCA");

    applied();
    await user.click(button("Convert"));
    await waitFor(() => expect(commandClaim).toHaveBeenCalled());
    expect(sent()[0].command)
      .toEqual({ type: "convert_circumstance", demand: { kind: "lawsuit", receivedDate: "2027-01-11" }, deadlines: [] });
  });

  it("lists a file that went up even when the claim cannot be read after it", async () => {
    const user = await open(withCommands("record_demand"));
    await user.click(button("Record a demand or a deadline"));
    vi.mocked(uploadOpsDocument).mockResolvedValueOnce({
      id: uuid(610), name: "complaint.pdf", contentType: "application/pdf", sizeBytes: 4, uploadedAt: AT,
    });
    vi.mocked(getOpsClaim).mockRejectedValueOnce(new ApiError("network", "We could not reach ARCA."));
    await user.upload(box("Upload a document of the demand"), new File(["text"], "complaint.pdf", { type: "application/pdf" }));
    expect((await screen.findByRole("alert")).textContent).toBe("The latest version of this claim could not be loaded. We could not reach ARCA.");
    expect(screen.getByRole("list", { name: "Documents of the demand" }).textContent).toContain("complaint.pdf");
  });

  it("asks before a reload throws a half written note away, and not once it is sent", async () => {
    const leaving = () => {
      const event = new Event("beforeunload", { cancelable: true });
      window.dispatchEvent(event);
      return event.defaultPrevented;
    };
    const user = await open(withCommands("handle_circumstance"));
    await user.click(button("Handle it now"));
    expect(leaving()).toBe(false);
    await user.type(box("Why it needs handling now"), "A hearing");
    expect(leaving()).toBe(true);
    applied();
    await user.click(button("Move to triage"));
    await waitFor(() => expect(leaving()).toBe(false));
  });

  it("tells why a file was refused beside its button, keeps the form and takes another", async () => {
    const user = await open(withCommands("record_demand"));
    await user.click(button("Record a demand or a deadline"));
    await user.selectOptions(box("Kind of demand"), "lawsuit");
    const file = new File(["text"], "complaint.pdf", { type: "application/pdf" });
    vi.mocked(uploadOpsDocument).mockRejectedValueOnce(new ApiError("claim_file_type", "Send a PDF, a DOCX, a JPEG or a PNG"));
    await user.upload(box("Upload a document of the demand"), file);
    expect((await screen.findByRole("alert")).textContent).toBe("Send a PDF, a DOCX, a JPEG or a PNG");
    expect(getOpsClaim).toHaveBeenCalledTimes(1);
    await user.upload(box("Upload a document of the demand"), file);
    await waitFor(() => expect(getOpsClaim).toHaveBeenCalledTimes(2));
    expect(screen.queryByRole("alert")).toBeNull();
    expect(box("Kind of demand").value).toBe("lawsuit");
  });

  it("takes a note to handle one now, and none to log one", async () => {
    const user = await open(withCommands("handle_circumstance", "log_circumstance"));
    await user.click(button("Handle it now"));
    expect(screen.getByRole<HTMLButtonElement>("button", { name: "Move to triage" }).disabled).toBe(true);
    await user.type(box("Why it needs handling now"), "   ");
    expect(screen.getByRole<HTMLButtonElement>("button", { name: "Move to triage" }).disabled).toBe(true);
    await user.click(button("Log as a potential claim"));
    applied();
    await user.click(button("Log it"));
    await waitFor(() => expect(commandClaim).toHaveBeenCalled());
    expect(sent()[0].command).toEqual({ type: "log_circumstance", note: null });
  });
});

describe("information", () => {
  it("asks for an answer and a document, by default without a due date", async () => {
    const user = await open(withCommands("request_info"));
    await user.click(tab("Information"));
    await user.click(button("Ask the firm for information"));
    await user.type(box("Item 1: what you ask"), "Who reviewed the brief?");
    await user.click(button("Ask for something else"));
    await user.click(button("Ask for something else"));
    await user.selectOptions(box("Item 2: kind"), "document");
    await user.type(box("Item 2: what you ask"), "The court's order");
    // A blank item is not sent: it is removed first.
    expect(screen.getByRole<HTMLButtonElement>("button", { name: "Send the request" }).disabled).toBe(true);
    await user.click(button("Remove item 3"));
    expect(document.activeElement).toBe(button("Ask for something else"));
    applied({ state: "info_requested" });
    await user.click(button("Send the request"));
    await waitFor(() => expect(commandClaim).toHaveBeenCalled());
    expect(sent()[0].command).toEqual({ type: "request_info", dueDate: null, items: [
      { kind: "answer", prompt: "Who reviewed the brief?" }, { kind: "document", prompt: "The court's order" }] });
  });

  it("uploads a requested document only while the request is open, and closes the request with a note", async () => {
    const items = [
      { id: uuid(701), kind: "answer" as const, prompt: "Who reviewed it?", answer: null, documents: [] },
      { id: uuid(702), kind: "document" as const, prompt: "The order", answer: null, documents: [] },
    ];
    const ask = { requestedAt: AT, requestedBy: handler, dueDate: "2027-01-28", items };
    const user = await open(opsClaim({ commands: ["close_info_request"], infoRequests: [
      { id: uuid(700), ...ask, status: "open", endedAt: null },
      { id: uuid(710), ...ask, requestedAt: "2027-01-12T16:00:00.000Z", status: "closed", endedAt: AT },
    ] }));
    await user.click(tab("Information"));
    const file = new File(["%PDF"], "order.pdf", { type: "application/pdf" });
    // One, of the four items: the document of the open request.
    await user.upload(box("Upload it for the firm"), file);
    expect(uploadOpsDocument).toHaveBeenCalledWith(CLAIM_ID, file, { purpose: "info", itemId: uuid(702) });
    await waitFor(() => expect(getOpsClaim).toHaveBeenCalledTimes(2));
    await user.click(button("Close the open request"));
    await user.type(box("Why it is closed, or how the answer came"), "It came by email");
    applied();
    await user.click(button("Close the request"));
    await waitFor(() => expect(commandClaim).toHaveBeenCalled());
    expect(sent()[0].command).toEqual({ type: "close_info_request", note: "It came by email" });
  });

  it("asks for a document's address only when it is opened, and says which side sent it", async () => {
    const document: OpsClaimDocumentView = {
      id: uuid(600), purpose: "demand", name: "letter.pdf", contentType: "application/pdf", sizeBytes: 2048, uploadedAt: AT,
      available: true, uploadedBy: { userId: uuid(500), email: "me@smithlaw.com" }, uploadedByArca: false,
    };
    const user = await open(opsClaim({ documents: [document] }));
    await user.click(tab("Information"));
    expect(screen.getByRole("list", { name: "Documents" }).textContent).toContain("Sent by me@smithlaw.com, the firm");
    expect(opsDocumentLink).not.toHaveBeenCalled();
    vi.spyOn(window, "open").mockReturnValue({ location: {}, close: () => {} } as unknown as Window);
    vi.mocked(opsDocumentLink).mockResolvedValue({ url: "https://files.example/letter", expiresAt: AT });
    await user.click(button("letter.pdf"));
    expect(opsDocumentLink).toHaveBeenCalledWith(CLAIM_ID, uuid(600));
  });
});

describe("the record", () => {
  it("reads the moves when the tab opens, and again when the claim changes", async () => {
    vi.mocked(getOpsClaimLog).mockResolvedValue({ transitions: [
      { seq: 1, at: AT, from: null, to: "draft", actorType: "insured", actor: { userId: uuid(500), email: "me@smithlaw.com" }, note: null, decision: null },
      { seq: 2, at: AT, from: "decision_pending", to: "denied", actorType: "operations", actor: handler, note: "Outside the policy",
        decision: { proposedBy: handler, approvedBy: handler, selfApproved: true } },
    ] });
    const user = await open(withCommands("add_note"));
    expect(getOpsClaimLog).not.toHaveBeenCalled();
    await user.click(tab("Record"));
    const moves = within(await screen.findByRole("list", { name: "Moves" })).getAllByRole("listitem");
    expect(moves[0].textContent).toContain("me@smithlaw.com · The firm");
    expect(moves[1].textContent).toContain("Decision pending to Denied");
    expect(moves[1].textContent).toContain("Outside the policy");
    expect(moves[1].textContent).toContain("Same person");
    expect(getOpsClaimLog).toHaveBeenCalledTimes(1);

    await user.click(button("Add a note"));
    await user.type(box("Note"), "Called them");
    applied();
    await user.click(button("Add note"));
    await waitFor(() => expect(getOpsClaimLog).toHaveBeenCalledTimes(2));
  });

  it("shows the reason when the moves cannot be read, and tries again", async () => {
    vi.mocked(getOpsClaimLog).mockRejectedValueOnce(new ApiError("network", "We could not reach ARCA."));
    const user = await open(opsClaim());
    await user.click(tab("Record"));
    await screen.findByText("We could not reach ARCA.");
    await user.click(button("Try again"));
    expect(await screen.findByRole("list", { name: "Moves" })).toBeTruthy();
    expect(screen.queryByRole("alert")).toBeNull();
  });

  it("logs a communication, and lists what was written apart from what was done, the latest first", async () => {
    const event = (n: number, change: Partial<OpsClaimEventView>): OpsClaimEventView => ({
      id: uuid(800 + n), at: `2027-01-1${n}T15:00:00.000Z`, kind: "note", actor: handler, text: null, change: null, communication: null,
      amountCents: null, ...change,
    });
    const user = await open(opsClaim({ commands: ["log_communication"], events: [
      event(1, { text: "An early note" }),
      event(2, { kind: "category_confirmed", change: { from: "other", to: "bias_claim" } }),
      event(3, { kind: "reserve_set", amountCents: 1_250_000 }),
      event(4, { kind: "communication", text: "Asked for time",
        communication: { channel: "phone", direction: "inbound", with: "Dana Reyes", occurredOn: "2027-01-14" } }),
      event(5, { kind: "assigned", change: { from: null, to: other.email } }),
    ] }));
    await user.click(tab("Record"));
    const rows = (name: string) => within(screen.getByRole("list", { name })).getAllByRole("listitem").map(row => row.textContent);
    const written = rows("Notes and communications");
    expect(written).toHaveLength(2);
    expect(written[0]).toContain("Phone call from Dana Reyes, Jan 14, 2027Asked for time");
    expect(written[1]).toContain("An early note");
    const done = rows("Other events");
    expect(done[0]).toContain(other.email);
    expect(done[1]).toContain("$12,500");
    expect(done[2]).toContain("From “Something else / not sure” to “Someone claims our AI treated people unfairly or with bias”");

    await user.click(button("Log a communication"));
    await user.selectOptions(box("How"), "email");
    await user.selectOptions(box("Direction"), "outbound");
    await user.type(box("With whom"), "Dana Reyes");
    await user.type(box("Day it happened"), "2027-01-15");
    await user.type(box("What was said"), "Confirmed the date");
    applied();
    await user.click(button("Log it"));
    await waitFor(() => expect(commandClaim).toHaveBeenCalled());
    expect(sent()[0].command).toEqual({ type: "log_communication", channel: "email", direction: "outbound", with: "Dana Reyes",
      occurredOn: "2027-01-15", summary: "Confirmed the date" });
  });
});
