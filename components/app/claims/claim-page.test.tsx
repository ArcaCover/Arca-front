// @vitest-environment jsdom
import type { AnchorHTMLAttributes } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, cleanup, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { EMPTY_FNOL, InsuredClaimView, type Role } from "@arca/contracts";

import { AppContext } from "@/components/app/AppContext";
import ClaimPage from "@/components/app/claims/ClaimPage";
import { CLAIM_ID, ORG_ID, REPORT, appState, firmClaim, testMe, testOrg, uuid } from "@/components/app/claims/fixtures";
import { CLAIM_CHANGED } from "@/components/app/claims/useClaim";
import { ApiError } from "@/lib/api/client";
import { CLAIM_NOTICE_FOLLOWED } from "@/lib/app/claims";
import {
  answerInfo, claimDocumentLink, convertClaim, getClaim, requestReview, uploadClaimDocument, withdrawClaim,
} from "@/lib/app/claims-client";

const router = vi.hoisted(() => ({ replace: vi.fn(), push: vi.fn() }));
vi.mock("next/navigation", () => ({ useRouter: () => router }));
vi.mock("next/link", () => ({ default: (props: AnchorHTMLAttributes<HTMLAnchorElement>) => <a {...props} /> }));
vi.mock("@/lib/app/claims-client");
vi.mock("@/components/app/claims/ReportForm", () => ({
  default: ({ draft, onSubmitted }: { draft: InsuredClaimView; onSubmitted: (claim: InsuredClaimView) => void }) => (
    <button type="button" onClick={() => onSubmitted(firmClaim())}>report form of {draft.id}</button>
  ),
}));

const AT = "2027-01-12T15:00:00.000Z";
const REQUEST = uuid(10);
const QUESTION = uuid(11);
const INVOICE = uuid(12);

const file = (n: number, change: object = {}) => ({
  id: uuid(n), purpose: "info" as const, name: `file-${n}.pdf`, contentType: "application/pdf" as const, sizeBytes: 2048, uploadedAt: AT,
  uploadedBy: "me@smithlaw.com", available: true, ...change,
});
const request = (documents: ReturnType<typeof file>[] = [], id = REQUEST, itemId = QUESTION) => ({
  id, requestedAt: AT, dueDate: "2027-01-26", status: "open" as const, answeredAt: null,
  items: [
    { id: itemId, kind: "answer" as const, prompt: "Who reviewed the brief?", answer: null, documents: [] },
    { id: INVOICE, kind: "document" as const, prompt: "The court's order", answer: null, documents },
  ],
});
const asked = (documents: ReturnType<typeof file>[] = [], revision = 4) =>
  firmClaim({ label: "Action needed", revision, infoRequests: [request(documents)], documents, actions: ["answer_info", "withdraw"] });

const memberClaim = (infoRequest: object | null) =>
  InsuredClaimView.parse({
    access: "contributor", id: CLAIM_ID, caseNumber: "ARCA-CLM-2027-000001", label: "Action needed", createdAt: AT, reportedAt: AT,
    revision: 4, infoRequest, actions: infoRequest ? ["answer_info"] : [],
  });

function open(claim: InsuredClaimView, role: Role = "owner") {
  vi.mocked(getClaim).mockResolvedValue(claim);
  render(<AppContext.Provider value={appState(role)}><ClaimPage claimId={CLAIM_ID} /></AppContext.Provider>);
}
/** What an upload answers for one of these files. */
const receipt = (n: number) => {
  const { purpose: _p, uploadedBy: _u, available: _a, ...answer } = file(n);
  return answer;
};
const followNotice = () => act(async () => { window.dispatchEvent(new Event(CLAIM_NOTICE_FOLLOWED)); });
const NO_CONNECTION = new ApiError("network", "No connection.");
const pdf = () => new File(["%PDF-"], "order.pdf", { type: "application/pdf" });
const button = (name: string | RegExp) => screen.getByRole<HTMLButtonElement>("button", { name });

beforeEach(() => vi.resetAllMocks());
afterEach(cleanup);

describe("what each role sees", () => {
  it("shows an owner the claim, and only the buttons the API gave", async () => {
    open(firmClaim({ documents: [file(20, { purpose: "demand", name: "letter.pdf" })] }));
    expect(await screen.findByRole("heading", { name: "ARCA-CLM-2027-000001" })).toBeTruthy();
    expect(screen.getByText("Under review")).toBeTruthy();
    expect(screen.getByText(REPORT.shortDescription)).toBeTruthy();
    expect(screen.getByText("dana@smithlaw.com")).toBeTruthy();
    expect(screen.getByRole("button", { name: "letter.pdf" })).toBeTruthy();
    expect(screen.getByText("You reported it")).toBeTruthy();
    expect(button("Withdraw the claim")).toBeTruthy();
    expect(screen.queryByRole("button", { name: /review|demand|send/i })).toBeNull();
  });

  it("offers nothing without actions, even with a request and a denial on the claim", async () => {
    open(firmClaim({ infoRequests: [request()], actions: [],
      decisions: [{ result: "denied", message: "It is not covered.", decidedAt: AT, reviewUntil: null }] }));
    expect(await screen.findByText("Who reviewed the brief?")).toBeTruthy();
    expect(screen.queryByRole("textbox")).toBeNull();
    expect(screen.queryByRole("button")).toBeNull();
  });

  it("shows a member the request and the names of their own files, which they cannot open", async () => {
    const { purpose: _p, uploadedBy: _u, available: _a, ...own } = file(21, { name: "mine.pdf" });
    open(memberClaim({ id: REQUEST, requestedAt: AT, dueDate: "2027-01-26", items: [
      { id: INVOICE, kind: "document", prompt: "The court's order", hasDocument: true, ownDocuments: [own] },
      { id: uuid(13), kind: "document", prompt: "The invoice", hasDocument: true, ownDocuments: [] },
    ] }), "member");
    expect(await screen.findByText("mine.pdf")).toBeTruthy();
    expect(screen.queryByRole("button", { name: "mine.pdf" })).toBeNull();
    expect(screen.getByText(/already a document for this item/)).toBeTruthy();
    expect(button("Send to ARCA").disabled).toBe(false);
    for (const title of ["Your report", "Timeline", "Contact", "Documents"]) {
      expect(screen.queryByRole("heading", { name: title })).toBeNull();
    }
  });

  it("tells a member that nothing is asked", async () => {
    open(memberClaim(null), "member");
    expect(await screen.findByText(/isn't asking for information/)).toBeTruthy();
    expect(screen.queryByRole("button")).toBeNull();
  });

  it("shows a viewer the number, the label and the date", async () => {
    open(InsuredClaimView.parse({
      access: "status", id: CLAIM_ID, caseNumber: "ARCA-CLM-2027-000001", label: "Action needed", createdAt: AT, reportedAt: AT,
    }), "viewer");
    expect(await screen.findByRole("heading", { name: "ARCA-CLM-2027-000001" })).toBeTruthy();
    expect(screen.getByText("Action needed")).toBeTruthy();
    expect(screen.getByText(/Reported Jan 12, 2027/)).toBeTruthy();
    expect(screen.getAllByRole("heading")).toHaveLength(1);
    expect(screen.queryByRole("button")).toBeNull();
    expect(screen.queryByText(/isn't asking/)).toBeNull();
  });

  it("reads a draft withdrawn before it was sent, with everything blank", async () => {
    open(firmClaim({ caseNumber: null, reportedAt: null, label: "Withdrawn", policyNumber: null, report: EMPTY_FNOL, timeline: [],
      actions: [] }));
    expect(await screen.findByRole("heading", { name: "Report not sent" })).toBeTruthy();
    expect(screen.getByText(/Started Jan 12, 2027/)).toBeTruthy();
    // Category, day, description, demand, policy, systems, and the three of the contact.
    expect(screen.getAllByText("Not given")).toHaveLength(9);
  });
});

describe("a draft", () => {
  const draft = firmClaim({ caseNumber: null, reportedAt: null, label: "Draft", timeline: [], actions: ["edit", "submit", "withdraw"] });

  it("opens the report form, and the claim once it is submitted", async () => {
    open(draft);
    vi.mocked(getClaim).mockResolvedValueOnce(draft).mockResolvedValue(firmClaim());
    await userEvent.click(await screen.findByRole("button", { name: /report form of/ }));
    const line = await screen.findByText("ARCA has your report. Its number is ARCA-CLM-2027-000001.");
    expect(document.activeElement).toBe(line);
    expect(screen.queryByRole("button", { name: /report form of/ })).toBeNull();
    expect(screen.getByRole("heading", { name: "ARCA-CLM-2027-000001" })).toBeTruthy();
  });

  it("does not offer the form again when the sent claim cannot be read", async () => {
    open(draft);
    const form = await screen.findByRole("button", { name: /report form of/ });
    vi.mocked(getClaim).mockRejectedValueOnce(new ApiError("network", "No connection."));
    await userEvent.click(form);
    expect((await screen.findByRole("alert")).textContent).toBe("No connection.");
    await waitFor(() => expect(screen.queryByRole("button", { name: /report form of/ })).toBeNull());
    vi.mocked(getClaim).mockResolvedValue(firmClaim());
    await userEvent.click(button("Try again"));
    expect(await screen.findByRole("heading", { name: "ARCA-CLM-2027-000001" })).toBeTruthy();
    expect(screen.queryByRole("alert")).toBeNull();
  });
});

describe("a claim that cannot be read", () => {
  const missing = new ApiError("not_found", "Claim not found");

  it.each([[1, "The link may be incomplete."], [2, /another of your organizations.*selector above/]])(
    "says it was not found, with %i organizations", async (count, words) => {
      vi.mocked(getClaim).mockRejectedValue(missing);
      const organizations = Array.from({ length: count }, (_, index) => testOrg("owner", { id: uuid(100 + index) }));
      render(
        <AppContext.Provider value={appState("owner", { me: testMe({ organizations }) })}>
          <ClaimPage claimId={CLAIM_ID} />
        </AppContext.Provider>,
      );
      expect(await screen.findByRole("heading", { name: "We couldn't find this claim" })).toBeTruthy();
      expect(screen.getByText(words)).toBeTruthy();
    },
  );

  it("lets any other failure be tried again", async () => {
    vi.mocked(getClaim).mockRejectedValueOnce(new ApiError("network", "No connection.")).mockResolvedValue(firmClaim());
    render(<AppContext.Provider value={appState()}><ClaimPage claimId={CLAIM_ID} /></AppContext.Provider>);
    expect((await screen.findByRole("alert")).textContent).toBe("No connection.");
    await userEvent.click(button("Try again"));
    expect(await screen.findByRole("heading", { name: "ARCA-CLM-2027-000001" })).toBeTruthy();
  });
});

describe("answering a request", () => {
  it("keeps the text through an upload, says what is missing, and sends only the answers", async () => {
    open(asked());
    const box = await screen.findByRole<HTMLTextAreaElement>("textbox", { name: "Who reviewed the brief?" });
    expect(screen.getByText("Due Jan 26, 2027")).toBeTruthy();
    expect(screen.getByText(/Do not upload your firm's own work product, notes or privileged communications/)).toBeTruthy();
    expect(screen.getByText("Before you send: an answer to item 1, a document for item 2.")).toBeTruthy();
    await userEvent.type(box, " Dana did. ");
    expect(screen.getByText("Before you send: a document for item 2.")).toBeTruthy();
    expect(button("Send to ARCA").disabled).toBe(true);

    vi.mocked(uploadClaimDocument).mockResolvedValue(receipt(30));
    vi.mocked(getClaim).mockResolvedValue(asked([file(30)]));
    await userEvent.upload(screen.getByLabelText(/Upload a document/), pdf());
    expect(await screen.findAllByRole("button", { name: "file-30.pdf" })).toHaveLength(2);
    expect(uploadClaimDocument).toHaveBeenCalledWith(ORG_ID, CLAIM_ID, expect.any(File), { purpose: "info", itemId: INVOICE });
    expect(box.value).toBe(" Dana did. ");

    vi.mocked(answerInfo).mockResolvedValue(firmClaim({ revision: 5 }));
    await userEvent.dblClick(button("Send to ARCA"));
    const line = await screen.findByText("ARCA has the information you sent.");
    expect(answerInfo).toHaveBeenCalledTimes(1);
    expect(answerInfo).toHaveBeenCalledWith(ORG_ID, CLAIM_ID, {
      revision: 4, requestId: REQUEST, answers: [{ itemId: QUESTION, answer: "Dana did." }],
    });
    expect(document.activeElement).toBe(line);
    expect(screen.queryByText("What you wrote was not sent")).toBeNull();
  });

  it("sends a member's answer", async () => {
    open(memberClaim({ id: REQUEST, requestedAt: AT, dueDate: "2027-01-26", items: [
      { id: QUESTION, kind: "answer", prompt: "Who reviewed the brief?", hasDocument: false, ownDocuments: [] },
    ] }), "member");
    await userEvent.type(await screen.findByRole("textbox"), "Dana did. ");
    vi.mocked(answerInfo).mockResolvedValue(memberClaim(null));
    await userEvent.click(button("Send to ARCA"));
    expect(await screen.findByText("ARCA has the information you sent.")).toBeTruthy();
    expect(answerInfo).toHaveBeenCalledWith(ORG_ID, CLAIM_ID, {
      revision: 4, requestId: REQUEST, answers: [{ itemId: QUESTION, answer: "Dana did." }],
    });
  });

  it("does not send an answer over the limit, nor cuts it", async () => {
    open(asked([file(30)]));
    const box = await screen.findByRole<HTMLTextAreaElement>("textbox");
    await userEvent.click(box);
    await userEvent.paste("x".repeat(5001));
    expect(box.value).toHaveLength(5001);
    expect(screen.getByText("Before you send: a shorter answer to item 1.")).toBeTruthy();
    expect(button("Send to ARCA").disabled).toBe(true);
    await userEvent.type(box, "{Backspace}");
    expect(button("Send to ARCA").disabled).toBe(false);
  });

  it("keeps the text when the claim changed, and sends it with the new revision", async () => {
    open(asked([file(30)]));
    await userEvent.type(await screen.findByRole("textbox"), "Dana did.");
    vi.mocked(answerInfo).mockRejectedValueOnce(new ApiError("claim_changed", "Changed"));
    vi.mocked(getClaim).mockResolvedValue(asked([file(30)], 6));
    await userEvent.click(button("Send to ARCA"));
    expect((await screen.findByRole("alert")).textContent).toBe(CLAIM_CHANGED);
    expect(screen.getByRole<HTMLTextAreaElement>("textbox").value).toBe("Dana did.");
    vi.mocked(answerInfo).mockResolvedValue(firmClaim());
    await userEvent.click(button("Send to ARCA"));
    await screen.findByText("ARCA has the information you sent.");
    expect(vi.mocked(answerInfo).mock.lastCall?.[2].revision).toBe(6);
  });

  it("hands the text back when somebody else already closed the request", async () => {
    open(asked([file(30)]));
    await userEvent.type(await screen.findByRole("textbox"), "Dana did.");
    vi.mocked(answerInfo).mockRejectedValueOnce(new ApiError("claim_changed", "Changed"));
    vi.mocked(getClaim).mockResolvedValue(firmClaim({ revision: 6 }));
    await userEvent.click(button("Send to ARCA"));
    expect(await screen.findByRole("heading", { name: "What you wrote was not sent" })).toBeTruthy();
    expect(screen.getByRole("alert").textContent).toBe(CLAIM_CHANGED);
    expect(screen.getByText("Dana did.")).toBeTruthy();
    expect(screen.queryByRole("textbox")).toBeNull();
    await userEvent.click(button("Discard it"));
    expect(screen.queryByText("Dana did.")).toBeNull();
  });

  it("tells beside its button why a file was refused, and lets it be sent again", async () => {
    open(asked());
    const input = await screen.findByLabelText<HTMLInputElement>(/Upload a document/);
    vi.mocked(uploadClaimDocument).mockRejectedValueOnce(new ApiError("claim_file_type", "Send a PDF, a DOCX, a JPEG or a PNG"));
    await userEvent.upload(input, pdf());
    expect((await screen.findByRole("alert")).textContent).toBe("Send a PDF, a DOCX, a JPEG or a PNG");
    expect(input.disabled).toBe(false);
    vi.mocked(uploadClaimDocument).mockResolvedValue(receipt(30));
    vi.mocked(getClaim).mockResolvedValue(asked([file(30)]));
    await userEvent.upload(input, pdf());
    expect(await screen.findAllByText("file-30.pdf")).toHaveLength(2);
    expect(screen.queryByRole("alert")).toBeNull();
  });

  it("shows the claim as it is when it stopped taking the file", async () => {
    open(asked());
    const input = await screen.findByLabelText(/Upload a document/);
    vi.mocked(uploadClaimDocument).mockRejectedValueOnce(new ApiError("claim_move_refused", "Not now"));
    vi.mocked(getClaim).mockResolvedValue(firmClaim());
    await userEvent.upload(input, pdf());
    expect((await screen.findByRole("alert")).textContent).toBe(CLAIM_CHANGED);
    expect(screen.queryByText("ARCA needs information from you")).toBeNull();
  });

  it("does not send while a file is going up", async () => {
    open(asked([file(30)]));
    await userEvent.type(await screen.findByRole("textbox"), "Dana did.");
    let arrive = () => {};
    vi.mocked(uploadClaimDocument).mockReturnValue(new Promise(resolve => { arrive = () => resolve(receipt(31)); }));
    await userEvent.upload(screen.getByLabelText(/Add another document/), pdf());
    expect(button("Send to ARCA").disabled).toBe(true);
    arrive();
    await waitFor(() => expect(button("Send to ARCA").disabled).toBe(false));
  });

  it("takes ten files and no more", async () => {
    open(asked(Array.from({ length: 10 }, (_, index) => file(30 + index))));
    expect((await screen.findByLabelText<HTMLInputElement>(/Add another document/)).disabled).toBe(true);
    expect(screen.getByText(/already has 10 files/)).toBeTruthy();
  });

  it("keeps a place for each document that is still missing", async () => {
    const other = { id: uuid(13), kind: "document" as const, prompt: "The invoice", answer: null, documents: [] as ReturnType<typeof file>[] };
    const withFiles = (count: number, invoices: number) => {
      const [orders, sent] = [count, invoices].map((many, at) => Array.from({ length: many }, (_, index) => file(30 + at * 20 + index)));
      const asks = request(orders);
      return firmClaim({ infoRequests: [{ ...asks, items: [...asks.items, { ...other, documents: sent }] }], actions: ["answer_info"] });
    };
    open(withFiles(9, 0));
    expect((await screen.findByLabelText<HTMLInputElement>("Add another document for item 2")).disabled).toBe(true);
    expect(screen.getByText(/the places left are for the items that have no document yet/)).toBeTruthy();
    expect(screen.getByLabelText<HTMLInputElement>("Upload a document for item 3").disabled).toBe(false);

    cleanup();
    open(withFiles(8, 0));
    expect((await screen.findByLabelText<HTMLInputElement>("Add another document for item 2")).disabled).toBe(false);
    cleanup();
    open(withFiles(8, 1));
    expect((await screen.findByLabelText<HTMLInputElement>("Add another document for item 2")).disabled).toBe(false);
    expect(screen.queryByText(/the places left/)).toBeNull();
  });

  it("counts a colleague's document that a member cannot see", async () => {
    const mine = Array.from({ length: 8 }, (_, index) => receipt(30 + index));
    open(memberClaim({ id: REQUEST, requestedAt: AT, dueDate: "2027-01-26", items: [
      { id: INVOICE, kind: "document", prompt: "The court's order", hasDocument: true, ownDocuments: mine },
      { id: uuid(13), kind: "document", prompt: "The invoice", hasDocument: true, ownDocuments: [] },
      { id: uuid(14), kind: "document", prompt: "The letter", hasDocument: false, ownDocuments: [] },
    ] }), "member");
    expect((await screen.findByLabelText<HTMLInputElement>("Add another document for item 1")).disabled).toBe(true);
    expect(screen.getByLabelText<HTMLInputElement>("Upload a document for item 3").disabled).toBe(false);
  });

  it("shows a file that went up even if the claim cannot be read after it", async () => {
    open(asked());
    const input = await screen.findByLabelText(/Upload a document/);
    vi.mocked(uploadClaimDocument).mockResolvedValue(receipt(30));
    vi.mocked(getClaim).mockRejectedValue(NO_CONNECTION);
    await userEvent.upload(input, pdf());
    // In its item and among the documents of the claim.
    expect(await screen.findAllByRole("button", { name: "file-30.pdf" })).toHaveLength(2);
    expect(screen.getByText("Before you send: an answer to item 1.")).toBeTruthy();
    expect((await screen.findByRole("alert")).textContent).toBe("The latest version of this claim could not be loaded. No connection.");
  });

  it("shows a member theirs too", async () => {
    open(memberClaim({ id: REQUEST, requestedAt: AT, dueDate: "2027-01-26", items: [
      { id: INVOICE, kind: "document", prompt: "The court's order", hasDocument: false, ownDocuments: [] },
    ] }), "member");
    const input = await screen.findByLabelText(/Upload a document/);
    vi.mocked(uploadClaimDocument).mockResolvedValue(receipt(30));
    vi.mocked(getClaim).mockRejectedValue(NO_CONNECTION);
    await userEvent.upload(input, pdf());
    expect(await screen.findByText("file-30.pdf")).toBeTruthy();
    expect(button("Send to ARCA").disabled).toBe(false);
  });

  it("asks before leaving while an answer is not sent, and not once it is", async () => {
    const leave = () => {
      const event = new Event("beforeunload", { cancelable: true });
      window.dispatchEvent(event);
      return event.defaultPrevented;
    };
    open(asked([file(30)]));
    const box = await screen.findByRole("textbox");
    expect(leave()).toBe(false);
    await userEvent.type(box, "Dana did.");
    expect(leave()).toBe(true);
    vi.mocked(answerInfo).mockResolvedValue(firmClaim());
    await userEvent.click(button("Send to ARCA"));
    await screen.findByText("ARCA has the information you sent.");
    expect(leave()).toBe(false);
  });
});

describe("a notice about the claim on screen", () => {
  it("reads it again, keeping what is being typed", async () => {
    open(asked([file(30)]));
    const box = await screen.findByRole<HTMLTextAreaElement>("textbox");
    await userEvent.type(box, "Dana did.");
    vi.mocked(getClaim).mockResolvedValue(asked([file(30), file(31)], 6));
    await followNotice();
    expect(await screen.findAllByRole("button", { name: "file-31.pdf" })).toHaveLength(2);
    expect(box.isConnected).toBe(true);
    expect(box.value).toBe("Dana did.");
  });

  it("says that it could not, and tries again", async () => {
    open(firmClaim());
    await screen.findByText("Under review");
    vi.mocked(getClaim).mockRejectedValueOnce(NO_CONNECTION).mockResolvedValue(asked());
    await followNotice();
    expect((await screen.findByRole("alert")).textContent).toBe("The latest version of this claim could not be loaded. No connection.");
    expect(screen.getByText("Under review")).toBeTruthy();
    await userEvent.click(button("Try again"));
    expect(await screen.findByText("ARCA needs information from you")).toBeTruthy();
    expect(screen.queryByRole("alert")).toBeNull();
  });
});

describe("the decision", () => {
  const denied = firmClaim({ label: "Not covered", actions: ["request_review"], decisions: [
    { result: "denied", message: "It is not covered.\nSee section 4 <b>of the policy</b>.", decidedAt: AT, reviewUntil: "2027-02-11" },
    { result: "partial", message: "An earlier one.", decidedAt: "2027-01-02T15:00:00.000Z", reviewUntil: null },
  ] });

  it("lists them newest first, with the message as plain text", async () => {
    open(denied);
    const card = (await screen.findByRole("heading", { name: "Decisions" })).closest("section")!;
    expect(within(card).getAllByRole("heading", { level: 3 }).map(heading => heading.textContent))
      .toEqual(["Not covered", "Partially covered"]);
    const message = within(card).getByText(/It is not covered/);
    expect(message.textContent).toBe("It is not covered.\nSee section 4 <b>of the policy</b>.");
    expect(message.className).toContain("whitespace-pre-line");
    expect(within(card).getByText(/until Feb 11, 2027/)).toBeTruthy();
  });

  it("sends one request for a review, with its reason", async () => {
    open(denied);
    await userEvent.click(await screen.findByRole("button", { name: "Ask for a review" }));
    const dialog = screen.getByRole("dialog", { name: "Ask for a review" });
    const send = within(dialog).getByRole<HTMLButtonElement>("button", { name: "Send the request" });
    expect(send.disabled).toBe(true);
    await userEvent.type(within(dialog).getByRole("textbox"), "The brief was reviewed.");
    vi.mocked(requestReview).mockResolvedValue(firmClaim());
    await userEvent.dblClick(send);
    expect(document.activeElement).toBe(await screen.findByText("ARCA has your request for a review."));
    expect(requestReview).toHaveBeenCalledTimes(1);
    expect(requestReview).toHaveBeenCalledWith(ORG_ID, CLAIM_ID, 4, "The brief was reviewed.");
    expect(screen.queryByRole("dialog")).toBeNull();
  });

  it("keeps the reason when the dialog is closed, and when a colleague asked first", async () => {
    open(denied);
    await userEvent.click(await screen.findByRole("button", { name: "Ask for a review" }));
    await userEvent.type(screen.getByRole("textbox"), "The brief was reviewed.");
    await userEvent.keyboard("{Escape}");
    expect(screen.queryByRole("dialog")).toBeNull();
    await userEvent.click(button("Ask for a review"));
    expect(screen.getByRole<HTMLTextAreaElement>("textbox").value).toBe("The brief was reviewed.");
    vi.mocked(requestReview).mockRejectedValueOnce(new ApiError("claim_changed", "Changed"));
    vi.mocked(getClaim).mockResolvedValue(firmClaim());
    await userEvent.click(button("Send the request"));
    const dialog = screen.getByRole("dialog");
    expect((await within(dialog).findByRole("alert")).textContent).toBe(CLAIM_CHANGED);
    expect(within(dialog).getByRole<HTMLTextAreaElement>("textbox").value).toBe("The brief was reviewed.");
    expect(within(dialog).queryByRole("button", { name: "Send the request" })).toBeNull();
    expect(screen.getAllByRole("alert")).toHaveLength(1);
  });
});

describe("a logged circumstance", () => {
  const logged = (documents: ReturnType<typeof file>[] = []) =>
    firmClaim({ label: "Logged", documents, report: { ...REPORT, demand: { exists: false, kind: null, receivedDate: null } },
      actions: ["convert", "withdraw"] });

  it("becomes a claim with the demand, its document and the deadlines", async () => {
    open(logged());
    await userEvent.click(await screen.findByRole("button", { name: "Add the demand" }));
    const dialog = screen.getByRole("dialog");
    const inside = within(dialog);
    const send = inside.getByRole<HTMLButtonElement>("button", { name: "Send the demand" });
    await userEvent.selectOptions(inside.getByLabelText("What did you receive?"), "lawsuit");
    await userEvent.type(inside.getByLabelText("When did you receive it?"), "2026-12-20");
    expect(inside.getByText("Before you send: a document of the demand.")).toBeTruthy();
    expect(send.disabled).toBe(true);

    vi.mocked(uploadClaimDocument).mockResolvedValue(receipt(40));
    vi.mocked(getClaim).mockResolvedValue(logged([file(40, { purpose: "demand" }), file(41, { purpose: "info" })]));
    await userEvent.upload(inside.getByLabelText("Upload a document"), pdf());
    expect(await inside.findByRole("button", { name: "file-40.pdf" })).toBeTruthy();
    expect(inside.queryByText("file-41.pdf")).toBeNull();
    expect(uploadClaimDocument).toHaveBeenCalledWith(ORG_ID, CLAIM_ID, expect.any(File), { purpose: "demand" });
    expect(send.disabled).toBe(false);
    // The page read the claim again under the dialog, which did not take the focus back to its first control.
    expect(document.activeElement).not.toBe(inside.getByRole("button", { name: "Close" }));

    await userEvent.click(inside.getByRole("button", { name: "Add a deadline" }));
    expect(send.disabled).toBe(true);
    await userEvent.selectOptions(inside.getByLabelText("Set by"), "court");
    await userEvent.type(inside.getByLabelText("Date"), "2027-02-01");
    vi.mocked(convertClaim).mockResolvedValue(firmClaim());
    await userEvent.dblClick(send);
    expect(await screen.findByText(/handling this as an active claim/)).toBeTruthy();
    expect(convertClaim).toHaveBeenCalledTimes(1);
    expect(convertClaim).toHaveBeenCalledWith(ORG_ID, CLAIM_ID, {
      revision: 4, demand: { kind: "lawsuit", receivedDate: "2026-12-20" }, deadlines: [{ kind: "court", date: "2027-02-01" }],
    });
  });

  it("keeps what was typed when the change is refused, and says why in the dialog", async () => {
    open(logged([file(40, { purpose: "demand" })]));
    await userEvent.click(await screen.findByRole("button", { name: "Add the demand" }));
    await userEvent.selectOptions(screen.getByLabelText("What did you receive?"), "lawsuit");
    await userEvent.type(screen.getByLabelText("When did you receive it?"), "2026-12-20");
    vi.mocked(convertClaim).mockRejectedValueOnce(new ApiError("claim_incomplete", "Missing or not valid"));
    await userEvent.click(button("Send the demand"));
    expect((await within(screen.getByRole("dialog")).findByRole("alert")).textContent).toBe("Missing or not valid");
    expect(screen.getByLabelText<HTMLSelectElement>("What did you receive?").value).toBe("lawsuit");
    expect(screen.getByLabelText<HTMLInputElement>("When did you receive it?").value).toBe("2026-12-20");
  });
});

describe("the dialog of the demand", () => {
  const logged = firmClaim({ label: "Logged", report: { ...REPORT, demand: { exists: false, kind: null, receivedDate: null } }, actions: ["convert"] });
  afterEach(() => { vi.useRealTimers(); });

  it("takes today's date when the page has been open since yesterday, and no year of six digits", async () => {
    vi.useFakeTimers({ toFake: ["Date"], now: new Date("2027-01-12T15:00:00.000Z") });
    open(logged);
    await screen.findByRole("button", { name: "Add the demand" });
    vi.setSystemTime(new Date("2027-01-13T15:00:00.000Z"));
    await userEvent.click(button("Add the demand"));
    expect(screen.getByLabelText<HTMLInputElement>("When did you receive it?").max).toBe("2027-01-13");
    await userEvent.click(button("Add a deadline"));
    expect(screen.getByLabelText<HTMLInputElement>("Date").max).toBe("9999-12-31");
  });

  it("shows a document that went up even if the claim cannot be read after it", async () => {
    open(logged);
    await userEvent.click(await screen.findByRole("button", { name: "Add the demand" }));
    const dialog = within(screen.getByRole("dialog"));
    vi.mocked(uploadClaimDocument).mockResolvedValue(receipt(40));
    vi.mocked(getClaim).mockRejectedValue(NO_CONNECTION);
    await userEvent.upload(dialog.getByLabelText("Upload a document"), pdf());
    expect(await dialog.findByRole("button", { name: "file-40.pdf" })).toBeTruthy();
    expect(dialog.queryByText(/a document of the demand/)).toBeNull();
    expect(dialog.queryByRole("alert")).toBeNull();
  });
});

describe("withdrawing", () => {
  it("warns that it is final, and withdraws once", async () => {
    open(firmClaim());
    await userEvent.click(await screen.findByRole("button", { name: "Withdraw the claim" }));
    const dialog = screen.getByRole("dialog");
    expect(dialog.textContent).toMatch(/final.*report a new incident/);
    await userEvent.click(within(dialog).getByRole("button", { name: "Keep the claim" }));
    expect(withdrawClaim).not.toHaveBeenCalled();
    await userEvent.click(button("Withdraw the claim"));
    vi.mocked(withdrawClaim).mockResolvedValue(firmClaim({ label: "Withdrawn", actions: [] }));
    await userEvent.dblClick(within(screen.getByRole("dialog")).getByRole("button", { name: "Withdraw the claim" }));
    expect(await screen.findByText("This claim is withdrawn.")).toBeTruthy();
    expect(withdrawClaim).toHaveBeenCalledTimes(1);
    expect(withdrawClaim).toHaveBeenCalledWith(ORG_ID, CLAIM_ID, 4);
  });
});

it("asks for a document's address only when it is opened", async () => {
  vi.stubGlobal("open", vi.fn(() => ({ location: {}, close: vi.fn() })));
  open(firmClaim({ documents: [file(20)] }));
  const name = await screen.findByRole("button", { name: "file-20.pdf" });
  expect(claimDocumentLink).not.toHaveBeenCalled();
  vi.mocked(claimDocumentLink).mockResolvedValue({ url: "https://files.example/x", expiresAt: AT });
  await userEvent.click(name);
  expect(claimDocumentLink).toHaveBeenCalledWith(ORG_ID, CLAIM_ID, uuid(20));
  vi.unstubAllGlobals();
});
