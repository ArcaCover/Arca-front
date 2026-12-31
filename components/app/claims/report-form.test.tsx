// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { EMPTY_FNOL, INCIDENT_CATEGORIES, type ClaimDocumentView, type FnolDraft, type InsuredClaimView } from "@arca/contracts";

import { AppContext } from "@/components/app/AppContext";
import ReportForm, { type FullClaim } from "@/components/app/claims/ReportForm";
import { CLAIM_ID, ORG_ID, REPORT, appState, firmClaim, uuid } from "@/components/app/claims/fixtures";
import { CLAIM_CHANGED } from "@/components/app/claims/useClaim";
import { mayLeave } from "@/components/app/claims/useUnsaved";
import { ApiError } from "@/lib/api/client";
import {
  getClaim, removeClaimDocument, saveReport, startClaim, submitClaim, uploadClaimDocument, withdrawClaim,
} from "@/lib/app/claims-client";

const router = vi.hoisted(() => ({ replace: vi.fn(), push: vi.fn() }));
vi.mock("next/navigation", () => ({ useRouter: () => router }));
vi.mock("@/lib/app/claims-client");

const LETTER: ClaimDocumentView = {
  id: uuid(10), purpose: "demand", name: "letter.pdf", contentType: "application/pdf", sizeBytes: 2048,
  uploadedAt: "2027-01-12T15:00:00.000Z", uploadedBy: "me@smithlaw.com", available: true,
};
const { purpose: _purpose, uploadedBy: _by, available: _available, ...RECEIPT } = LETTER;

const draftClaim = (change: Partial<FullClaim> = {}) =>
  firmClaim({
    caseNumber: null, label: "Draft", reportedAt: null, policyNumber: null, revision: 1, report: EMPTY_FNOL, timeline: [],
    actions: ["edit", "submit", "withdraw"], ...change,
  });
/** One that is ready to go: only the button is missing. */
const readyDraft = (change: Partial<FullClaim> = {}) => draftClaim({ report: REPORT, documents: [LETTER], revision: 3, ...change });

const onSubmitted = vi.fn();
const form = (draft: FullClaim | null) => (
  <AppContext.Provider value={appState()}>
    <ReportForm draft={draft} onSubmitted={onSubmitted} />
  </AppContext.Provider>
);
const button = (name: string) => screen.getByRole("button", { name });
const description = () => screen.getByLabelText<HTMLTextAreaElement>("What happened?");
const file = (name = "letter.pdf") => new File(["%PDF-1.7"], name, { type: "application/pdf" });
const pending = <T,>() => {
  let resolve!: (value: T) => void;
  let reject!: (cause: unknown) => void;
  const promise = new Promise<T>((yes, no) => {
    resolve = yes;
    reject = no;
  });
  return { promise, resolve, reject };
};
/** The report of the nth save. */
const sentReport = (call = 0) => vi.mocked(saveReport).mock.calls[call][3];
const changed = () => new ApiError("claim_changed", "This claim changed since you opened it");

beforeEach(() => {
  vi.resetAllMocks();
  // The clock only: the waits of Testing Library and user-event need the real timers.
  vi.useFakeTimers({ toFake: ["Date"], now: new Date("2027-01-13T02:00:00.000Z") });
  window.history.replaceState(null, "", "/app/claims/new");
  // The API answers each save with what it stored and the next revision.
  vi.mocked(saveReport).mockImplementation(async (_org, _id, revision, report) => draftClaim({ revision: revision + 1, report }));
});
afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

describe("what the firm reads and writes", () => {
  it("shows the transparency text whole, above the form", () => {
    render(form(null));
    const text = screen.getByText(
      "What you report here is stored securely and used only to handle your claim. We keep claim records for the life of your policy plus applicable legal retention periods. If we receive a valid court order or subpoena, we may be legally required to disclose records — we'll notify you first where the law allows.",
    );
    expect(text.compareDocumentPosition(description()) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  });

  it("offers the categories in the contract's words and fills the contact with the person's email", () => {
    render(form(null));
    const options = within(screen.getByRole("radiogroup", { name: /describes it best/ })).getAllByRole("radio");
    expect(options.map(option => option.parentElement!.textContent)).toEqual(Object.values(INCIDENT_CATEGORIES).map(({ label }) => label));
    expect(screen.getByLabelText<HTMLInputElement>("Email").value).toBe("me@smithlaw.com");
    expect(screen.queryByRole("button", { name: "Discard draft" })).toBeNull();
  });

  it("sends everything that was written, in the contract's shape", async () => {
    const user = userEvent.setup();
    vi.mocked(startClaim).mockResolvedValue(draftClaim({ revision: 5 }));
    vi.mocked(uploadClaimDocument).mockResolvedValue(RECEIPT);
    vi.mocked(getClaim).mockResolvedValue(draftClaim({ revision: 5, documents: [LETTER] }));
    const sent = firmClaim();
    vi.mocked(submitClaim).mockResolvedValue(sent);
    render(form(null));

    fireEvent.change(screen.getByLabelText("When did your firm first know about it?"), { target: { value: "2027-01-10" } });
    await user.click(screen.getByLabelText("A client says our AI-assisted work caused them harm"));
    await user.type(description(), "Two cases do not exist.");
    await user.click(screen.getByLabelText("Yes"));
    await user.selectOptions(screen.getByLabelText("What did you receive?"), "Lawsuit");
    fireEvent.change(screen.getByLabelText("When did you receive it?"), { target: { value: "2027-01-11" } });
    await user.upload(screen.getByLabelText("Upload a document"), file());
    await screen.findByRole("button", { name: "letter.pdf" });
    await user.type(screen.getByLabelText("Company"), "Acme");
    await user.type(screen.getByLabelText("System"), "Research Assistant");
    await user.click(button("Add another AI system"));
    // The new row takes the focus, so the next word lands in it.
    await user.keyboard("Globex");
    const second = within(screen.getByRole("group", { name: "AI system 2" }));
    await user.type(second.getByLabelText("System"), "Drafts");
    await user.type(second.getByLabelText("Version (optional)"), "4");
    await user.click(button("Add a deadline"));
    await user.selectOptions(screen.getByLabelText("Set by"), "Court");
    fireEvent.change(screen.getByLabelText("Date"), { target: { value: "2027-02-01" } });
    await user.type(screen.getByLabelText("Name"), "Dana Reyes");
    await user.type(screen.getByLabelText("Phone"), "+1 305 555 0100");
    await user.click(button("Submit report"));

    await waitFor(() => expect(onSubmitted).toHaveBeenCalledWith(sent));
    expect(vi.mocked(saveReport).mock.calls).toEqual([[ORG_ID, CLAIM_ID, 5, {
      awarenessDate: "2027-01-10", demand: { exists: true, kind: "lawsuit", receivedDate: "2027-01-11" },
      incidentCategory: "work_product_harm", shortDescription: "Two cases do not exist.",
      aiSystems: [{ vendor: "Acme", tool: "Research Assistant", version: null }, { vendor: "Globex", tool: "Drafts", version: "4" }],
      contact: { name: "Dana Reyes", email: "me@smithlaw.com", phone: "+1 305 555 0100" },
      deadlines: [{ kind: "court", date: "2027-02-01" }],
    } satisfies FnolDraft]]);
    expect(submitClaim).toHaveBeenCalledWith(ORG_ID, CLAIM_ID, 6);
  });

  it("sends no kind and no day of a demand once the answer turned to no", async () => {
    render(form(readyDraft()));
    await userEvent.click(screen.getByLabelText("No"));
    // The file already uploaded is still the draft's, so it stays in sight and can be removed.
    expect(button("Remove letter.pdf")).toBeTruthy();
    await userEvent.click(button("Save draft"));
    await screen.findByText(/Your draft is saved/);
    expect(sentReport().demand).toEqual({ exists: false, kind: null, receivedDate: null });
  });

  it("says before sending that a report without a demand is only a potential claim", async () => {
    render(form(readyDraft()));
    const potential = () => screen.queryByText(/will be logged as a potential claim\. Nothing else is needed from you now/);
    expect(potential()).toBeNull();
    await userEvent.click(screen.getByLabelText("No"));
    expect(potential()).toBeTruthy();
    // The firm's own costs are an active claim with or without a demand.
    await userEvent.click(screen.getByLabelText("We need to fix or redo work an AI tool got wrong"));
    expect(potential()).toBeNull();
  });

  it("counts the description, and announces only when little is left", () => {
    render(form(null));
    const announced = () => description().parentElement!.querySelector('[role="status"]')!.textContent;
    fireEvent.change(description(), { target: { value: "x".repeat(300) } });
    expect(screen.getByText("300 of 600 characters")).toBeTruthy();
    expect(announced()).toBe("");
    fireEvent.change(description(), { target: { value: "x".repeat(550) } });
    expect(announced()).toBe("100 characters left or fewer");
  });
});

describe("what is missing", () => {
  it("is told beside each field in plain words, with the focus on the first, and nothing is sent", async () => {
    render(form(null));
    await userEvent.click(button("Submit report"));
    const known = screen.getByLabelText("When did your firm first know about it?");
    expect(document.activeElement).toBe(known);
    expect(known.getAttribute("aria-invalid")).toBe("true");
    expect(document.getElementById(known.getAttribute("aria-describedby")!)!.textContent).toBe("Enter the day your firm first knew.");
    for (const text of [
      "Choose the one that fits best.", "Write what happened, in a few sentences.", "Choose yes or no.", "Enter the company that makes it.",
      "Enter the name of the system.", "Enter the person's name.", /^Enter a phone number/,
    ]) expect(screen.getByText(text)).toBeTruthy();
    expect(document.body.textContent).not.toMatch(/Invalid|Required|Expected|String must|Check this answer/);
    expect(screen.getByRole("alert").textContent).toMatch(/can't be submitted yet/);
    expect(startClaim).not.toHaveBeenCalled();
    expect(saveReport).not.toHaveBeenCalled();
  });

  it("asks for a document of the demand, and takes the mark away once it is there", async () => {
    vi.mocked(uploadClaimDocument).mockResolvedValue(RECEIPT);
    vi.mocked(getClaim).mockResolvedValue(readyDraft());
    render(form(readyDraft({ documents: [] })));
    await userEvent.click(button("Submit report"));
    expect(screen.getByText("Upload at least one document of the demand.")).toBeTruthy();
    expect(document.activeElement).toBe(screen.getByLabelText("Upload a document"));
    expect(submitClaim).not.toHaveBeenCalled();
    await userEvent.upload(screen.getByLabelText("Upload a document"), file());
    await waitFor(() => expect(screen.queryByText("Upload at least one document of the demand.")).toBeNull());
  });

  it("refuses a day that has not come yet in New York", async () => {
    // It is already the 13th in UTC.
    render(form(readyDraft({ report: { ...REPORT, awarenessDate: "2027-01-13" } })));
    await userEvent.click(button("Submit report"));
    expect(screen.getByText("This day is in the future. Enter today or an earlier day.")).toBeTruthy();
    expect(saveReport).not.toHaveBeenCalled();
    fireEvent.change(screen.getByLabelText("When did your firm first know about it?"), { target: { value: "2027-01-12" } });
    vi.mocked(submitClaim).mockResolvedValue(firmClaim());
    await userEvent.click(button("Submit report"));
    await waitFor(() => expect(onSubmitted).toHaveBeenCalled());
  });

  it("does not save a description over the limit, and says so", async () => {
    render(form(readyDraft()));
    fireEvent.change(description(), { target: { value: "x".repeat(601) } });
    await userEvent.click(button("Save draft"));
    expect(screen.getByText("Shorten it to 600 characters.")).toBeTruthy();
    expect(document.activeElement).toBe(description());
    expect(saveReport).not.toHaveBeenCalled();
  });
});

it("keeps a pasted phone whole and says it is too long, instead of sending another number", async () => {
  render(form(readyDraft()));
  const phone = screen.getByLabelText<HTMLInputElement>(/phone/i);
  await userEvent.clear(phone);
  await userEvent.click(phone);
  await userEvent.paste("+1 (212) 555-0100 4321");
  expect(phone.value).toBe("+1 (212) 555-0100 4321");
  await userEvent.click(button("Save draft"));
  expect(screen.getByText("Shorten it to 20 characters.")).toBeTruthy();
  expect(saveReport).not.toHaveBeenCalled();
});

describe("the draft", () => {
  it("is started once when a save and an upload need it at the same time, and its address goes in the bar", async () => {
    const started = pending<InsuredClaimView>();
    vi.mocked(startClaim).mockReturnValue(started.promise);
    vi.mocked(uploadClaimDocument).mockResolvedValue(RECEIPT);
    vi.mocked(getClaim).mockResolvedValue(draftClaim({ documents: [LETTER] }));
    render(form(null));
    await userEvent.click(screen.getByLabelText("Yes"));
    await userEvent.type(description(), "Two cases");
    await userEvent.upload(screen.getByLabelText("Upload a document"), file());
    fireEvent.click(button("Save draft"));
    fireEvent.click(screen.getByRole("button", { name: "Saving…" }));
    expect(startClaim).toHaveBeenCalledTimes(1);
    await act(async () => started.resolve(draftClaim({ revision: 5 })));
    await screen.findByText(/Your draft is saved/);
    await screen.findByRole("button", { name: "letter.pdf" });
    expect(startClaim).toHaveBeenCalledTimes(1);
    expect(vi.mocked(saveReport).mock.calls.map(call => call[2])).toEqual([5]);
    expect(window.location.pathname).toBe(`/app/claims/${CLAIM_ID}`);
    expect(description().value).toBe("Two cases");
  });

  it("can be tried again when it could not be started", async () => {
    vi.mocked(startClaim).mockRejectedValueOnce(new ApiError("claim_no_policy", "Your organization has no issued policy."));
    vi.mocked(startClaim).mockResolvedValueOnce(draftClaim());
    render(form(null));
    await userEvent.type(description(), "Two cases");
    await userEvent.click(button("Save draft"));
    expect((await screen.findByRole("alert")).textContent).toBe("Your organization has no issued policy.");
    expect(description().value).toBe("Two cases");
    expect(window.location.pathname).toBe("/app/claims/new");
    await userEvent.click(button("Save draft"));
    await screen.findByText(/Your draft is saved/);
    expect(sentReport().shortDescription).toBe("Two cases");
  });

  it("leaves the address alone when the person has already gone to another page", async () => {
    const started = pending<InsuredClaimView>();
    vi.mocked(startClaim).mockReturnValue(started.promise);
    const { unmount } = render(form(null));
    await userEvent.click(button("Save draft"));
    unmount();
    window.history.replaceState(null, "", "/app/members");
    await act(async () => started.resolve(draftClaim()));
    expect(window.location.pathname).toBe("/app/members");
  });

  it("saves each time with the revision of the save before", async () => {
    render(form(readyDraft()));
    await userEvent.click(button("Save draft"));
    await screen.findByText(/Your draft is saved/);
    await userEvent.type(description(), " More.");
    expect(screen.queryByText(/Your draft is saved/)).toBeNull();
    await userEvent.click(button("Save draft"));
    await screen.findByText(/Your draft is saved/);
    expect(vi.mocked(saveReport).mock.calls.map(call => call[2])).toEqual([3, 4]);
  });

  it("warns before leaving only while something is not saved", async () => {
    const leave = () => {
      const event = new Event("beforeunload", { cancelable: true });
      window.dispatchEvent(event);
      return event.defaultPrevented;
    };
    vi.mocked(startClaim).mockResolvedValue(draftClaim());
    render(form(null));
    expect(leave()).toBe(false);
    await userEvent.type(description(), "Two cases");
    expect(leave()).toBe(true);
    await userEvent.click(button("Save draft"));
    await screen.findByText(/Your draft is saved/);
    expect(leave()).toBe(false);
  });

  // Every link of the app is a plain one here: what Next's own does with the click is not the form's.
  it("asks before a link leaves while something is not saved", async () => {
    const confirm = vi.spyOn(window, "confirm").mockReturnValue(false);
    const followed = vi.fn((event: MouseEvent) => event.preventDefault());
    const link = (href: string, change: Partial<HTMLAnchorElement> = {}) => {
      const anchor = Object.assign(document.createElement("a"), { href, ...change });
      anchor.addEventListener("click", followed);
      document.body.append(anchor);
      return anchor;
    };
    const links = {
      list: link("/app/claims"), here: link("/app/claims/new"), tab: link("/app/claims", { target: "_blank" }), mail: link("mailto:a@b.example"),
    };
    vi.mocked(startClaim).mockResolvedValue(draftClaim());
    render(form(null));
    fireEvent.click(links.list);
    expect(confirm).not.toHaveBeenCalled();
    expect(followed).toHaveBeenCalledTimes(1);

    await userEvent.type(description(), "Two cases");
    fireEvent.click(links.list);
    expect(confirm).toHaveBeenCalledExactlyOnceWith("Leave this page? What you wrote here has not been saved or sent, and it will be lost.");
    expect(followed).toHaveBeenCalledTimes(1);
    // The address of the form is a draft's once there is one, and a link to it draws the claim's own page.
    fireEvent.click(links.here);
    expect(confirm).toHaveBeenCalledTimes(2);
    fireEvent.click(links.tab);
    fireEvent.click(links.mail);
    fireEvent.click(links.list, { ctrlKey: true });
    expect(confirm).toHaveBeenCalledTimes(2);
    expect(followed).toHaveBeenCalledTimes(4);
    confirm.mockReturnValue(true);
    fireEvent.click(links.list);
    expect(followed).toHaveBeenCalledTimes(5);

    confirm.mockClear();
    await userEvent.click(button("Save draft"));
    await screen.findByText(/Your draft is saved/);
    fireEvent.click(links.list);
    expect(confirm).not.toHaveBeenCalled();
    for (const anchor of Object.values(links)) anchor.remove();
  });

  it("asks nothing more once the person chose to discard it", async () => {
    const confirm = vi.spyOn(window, "confirm").mockReturnValue(false);
    vi.mocked(withdrawClaim).mockResolvedValue(firmClaim({ caseNumber: null, reportedAt: null, label: "Withdrawn", actions: [] }));
    render(form(readyDraft()));
    await userEvent.type(description(), " More.");
    await userEvent.click(button("Discard draft"));
    await userEvent.click(within(screen.getByRole("dialog")).getByRole("button", { name: "Discard draft" }));
    await waitFor(() => expect(router.push).toHaveBeenCalled());
    expect(mayLeave()).toBe(true);
    expect(confirm).not.toHaveBeenCalled();
  });

  it("is discarded only after asking, and goes back to the list", async () => {
    vi.mocked(withdrawClaim).mockResolvedValue(firmClaim({ caseNumber: null, reportedAt: null, label: "Withdrawn", actions: [] }));
    render(form(readyDraft()));
    await userEvent.click(button("Discard draft"));
    const dialog = within(screen.getByRole("dialog", { name: "Discard this draft?" }));
    await userEvent.click(dialog.getByRole("button", { name: "Keep the draft" }));
    expect(withdrawClaim).not.toHaveBeenCalled();
    await userEvent.click(button("Discard draft"));
    await userEvent.dblClick(within(screen.getByRole("dialog")).getByRole("button", { name: "Discard draft" }));
    await waitFor(() => expect(router.push).toHaveBeenCalledWith("/app/claims"));
    expect(vi.mocked(withdrawClaim).mock.calls).toEqual([[ORG_ID, CLAIM_ID, 3]]);
  });
});

describe("submitting", () => {
  it("saves and submits once however many times it is clicked", async () => {
    const answered = pending<InsuredClaimView>();
    vi.mocked(submitClaim).mockReturnValue(answered.promise);
    render(form(readyDraft()));
    // Both before the first one is drawn, as a fast double click is.
    act(() => {
      button("Submit report").click();
      button("Submit report").click();
    });
    await waitFor(() => expect(submitClaim).toHaveBeenCalled());
    fireEvent.click(screen.getByRole("button", { name: "Submitting…" }));
    await act(async () => answered.resolve(firmClaim()));
    // Until the page changes, the form takes no other click.
    fireEvent.click(screen.getByRole("button", { name: "Submitting…" }));
    expect(saveReport).toHaveBeenCalledTimes(1);
    expect(vi.mocked(submitClaim).mock.calls).toEqual([[ORG_ID, CLAIM_ID, 4]]);
    expect(onSubmitted).toHaveBeenCalledTimes(1);
  });

  it("starts one draft and sends one claim when a new report is clicked twice", async () => {
    const started = pending<InsuredClaimView>();
    vi.mocked(startClaim).mockReturnValue(started.promise);
    vi.mocked(submitClaim).mockResolvedValue(firmClaim());
    render(form(null));
    fireEvent.change(screen.getByLabelText("When did your firm first know about it?"), { target: { value: "2027-01-10" } });
    fireEvent.click(screen.getByLabelText("We need to fix or redo work an AI tool got wrong"));
    fireEvent.click(screen.getByLabelText("No"));
    for (const [label, value] of [
      ["What happened?", "A filing went out wrong."], ["Company", "Acme"], ["System", "Drafts"], ["Name", "Dana Reyes"], ["Phone", "3055550100"],
    ]) fireEvent.change(screen.getByLabelText(label), { target: { value } });
    act(() => {
      button("Submit report").click();
      button("Submit report").click();
    });
    await act(async () => started.resolve(draftClaim()));
    await waitFor(() => expect(onSubmitted).toHaveBeenCalledTimes(1));
    for (const call of [startClaim, saveReport, submitClaim]) expect(call).toHaveBeenCalledTimes(1);
  });

  it("goes out again with the saved revision when only the submit failed", async () => {
    vi.mocked(submitClaim).mockRejectedValueOnce(new ApiError("network", "We could not reach ARCA."));
    vi.mocked(submitClaim).mockResolvedValueOnce(firmClaim());
    render(form(readyDraft()));
    await userEvent.click(button("Submit report"));
    expect((await screen.findByRole("alert")).textContent).toBe("We could not reach ARCA.");
    await userEvent.click(button("Submit report"));
    await waitFor(() => expect(onSubmitted).toHaveBeenCalled());
    expect(vi.mocked(saveReport).mock.calls.map(call => call[2])).toEqual([3, 4]);
    expect(vi.mocked(submitClaim).mock.calls.map(call => call[2])).toEqual([4, 5]);
  });

  it("waits for a document that is still going up", async () => {
    const uploaded = pending<typeof RECEIPT>();
    vi.mocked(uploadClaimDocument).mockReturnValue(uploaded.promise);
    vi.mocked(getClaim).mockResolvedValue(readyDraft());
    render(form(readyDraft()));
    await userEvent.upload(screen.getByLabelText("Add another document"), file("second.pdf"));
    await userEvent.click(button("Submit report"));
    expect(screen.getByRole("alert").textContent).toMatch(/still on its way/);
    expect(saveReport).not.toHaveBeenCalled();
    await act(async () => uploaded.resolve({ ...RECEIPT, id: uuid(11), name: "second.pdf" }));
  });

  it("never shows the API's names of the fields", async () => {
    vi.mocked(submitClaim).mockRejectedValue(new ApiError("claim_incomplete", "Missing or not valid: demand.documents"));
    vi.mocked(getClaim).mockResolvedValue(readyDraft({ documents: [] }));
    render(form(readyDraft()));
    await userEvent.click(button("Submit report"));
    // Somebody else removed the document: the form has it now, and marks it.
    expect(await screen.findByText("Upload at least one document of the demand.")).toBeTruthy();
    expect(document.body.textContent).not.toContain("demand.documents");
  });
});

describe("when somebody else changed the draft", () => {
  it("keeps what was typed, brings the rest, says so and goes on from the new revision", async () => {
    vi.mocked(saveReport).mockRejectedValueOnce(changed());
    vi.mocked(getClaim).mockResolvedValue(readyDraft({
      revision: 9, report: { ...REPORT, shortDescription: "Theirs", contact: { ...REPORT.contact, name: "Sam Ortiz" } },
    }));
    render(form(readyDraft()));
    await userEvent.clear(description());
    await userEvent.type(description(), "Mine");
    await userEvent.click(button("Save draft"));
    expect((await screen.findByRole("alert")).textContent).toContain(CLAIM_CHANGED);
    expect(description().value).toBe("Mine");
    expect(screen.getByLabelText<HTMLInputElement>("Name").value).toBe("Sam Ortiz");

    await userEvent.click(button("Save draft"));
    await screen.findByText(/Your draft is saved/);
    expect(vi.mocked(saveReport).mock.calls[1][2]).toBe(9);
    expect(sentReport(1)).toMatchObject({ shortDescription: "Mine", contact: { name: "Sam Ortiz" } });
  });

  it("offers no write on a report that was already submitted, and the way to it", async () => {
    vi.mocked(saveReport).mockRejectedValueOnce(changed());
    vi.mocked(getClaim).mockResolvedValue(firmClaim({ revision: 9 }));
    render(form(readyDraft()));
    await userEvent.type(description(), " Mine.");
    await userEvent.click(button("Submit report"));
    expect((await screen.findByRole("alert")).textContent).toMatch(/already submitted/);
    expect(description().value).toContain("Mine.");
    expect(screen.queryByRole("button", { name: "Submit report" })).toBeNull();
    expect(screen.queryByRole("button", { name: "Save draft" })).toBeNull();
    expect(screen.queryByRole("button", { name: "Discard draft" })).toBeNull();
    // Nothing here can be saved any more, so nothing asks before leaving.
    const leave = new Event("beforeunload", { cancelable: true });
    window.dispatchEvent(leave);
    expect(leave.defaultPrevented).toBe(false);
    expect(screen.getByRole("link", { name: "Open the claim" }).getAttribute("href")).toBe(`/app/claims/${CLAIM_ID}`);
  });

  it("does not take their revision with the documents, so the next save still finds out", async () => {
    vi.mocked(uploadClaimDocument).mockResolvedValue(RECEIPT);
    vi.mocked(getClaim).mockResolvedValue(readyDraft({ revision: 9, report: { ...REPORT, shortDescription: "Theirs" } }));
    render(form(readyDraft({ documents: [] })));
    await userEvent.type(description(), " Mine.");
    await userEvent.upload(screen.getByLabelText("Upload a document"), file());
    await screen.findByRole("button", { name: "letter.pdf" });
    await waitFor(() => expect(getClaim).toHaveBeenCalled());
    expect(description().value).toBe(`${REPORT.shortDescription} Mine.`);
    await userEvent.click(button("Save draft"));
    await waitFor(() => expect(saveReport).toHaveBeenCalled());
    expect(vi.mocked(saveReport).mock.calls[0][2]).toBe(3);
  });
});

describe("the documents", () => {
  it("tells beside the button why one was refused, and takes it again", async () => {
    vi.mocked(uploadClaimDocument).mockRejectedValueOnce(new ApiError("claim_file_type", "This file is not a PDF."));
    vi.mocked(uploadClaimDocument).mockResolvedValueOnce(RECEIPT);
    vi.mocked(getClaim).mockResolvedValue(readyDraft());
    render(form(readyDraft({ documents: [] })));
    await userEvent.upload(screen.getByLabelText("Upload a document"), file());
    expect((await screen.findByRole("alert")).textContent).toBe("This file is not a PDF.");
    await userEvent.upload(screen.getByLabelText("Upload a document"), file());
    expect(await screen.findByRole("button", { name: "letter.pdf" })).toBeTruthy();
    expect(screen.queryByRole("alert")).toBeNull();
  });

  it("shows one that went up even if the claim cannot be read after it", async () => {
    vi.mocked(uploadClaimDocument).mockResolvedValue(RECEIPT);
    vi.mocked(getClaim).mockRejectedValue(new ApiError("network", "We could not reach ARCA."));
    render(form(readyDraft({ documents: [] })));
    await userEvent.upload(screen.getByLabelText("Upload a document"), file());
    expect(await screen.findByRole("button", { name: "letter.pdf" })).toBeTruthy();
    expect(screen.queryByRole("alert")).toBeNull();
  });

  it("takes one off the draft", async () => {
    vi.mocked(removeClaimDocument).mockResolvedValue();
    vi.mocked(getClaim).mockResolvedValue(readyDraft({ documents: [] }));
    render(form(readyDraft()));
    await userEvent.click(button("Remove letter.pdf"));
    await waitFor(() => expect(screen.queryByRole("button", { name: "letter.pdf" })).toBeNull());
    expect(removeClaimDocument).toHaveBeenCalledWith(ORG_ID, CLAIM_ID, LETTER.id);
  });
});
