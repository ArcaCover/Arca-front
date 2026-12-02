// @vitest-environment jsdom
import type { AnchorHTMLAttributes } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { AnswerValue, AssessmentView, PollResponse, StartedAssessmentResponse } from "@arca/contracts";
import AssessmentPage from "@/app/assessment/page";
import AssessmentResultsPage from "@/app/assessment/results/page";
import ScorePage from "@/app/score/page";
import { ApiError, completeAssessment, downloadAssessmentReport, getAssessment, getAssessmentResult, pollScan, saveAnswer, startAssessment } from "@/lib/api/client";
import { saveFile } from "@/lib/api/download";
import { recallSession, rememberSession } from "@/lib/api/session";
import { recallAssessment, rememberAssessment } from "@/lib/api/assessment-session";
import { fixtureAssessment, fixtureAssessmentResult, fixtureQuestion, fixtureUnderwritingResult } from "@/lib/test-fixtures/assessment";
import { fixtureResult } from "@/lib/api/fixture";

const navigation = vi.hoisted(() => ({
  query: "scan=sc_demo&a=as_demo",
  router: { replace: vi.fn(), push: vi.fn() },
}));

vi.mock("next/navigation", () => ({
  useRouter: () => navigation.router,
  useSearchParams: () => new URLSearchParams(navigation.query),
}));
vi.mock("next/link", () => ({ default: (props: AnchorHTMLAttributes<HTMLAnchorElement>) => <a {...props} /> }));
vi.mock("@/lib/api/client", async importOriginal => ({
  ...await importOriginal<typeof import("@/lib/api/client")>(),
  startAssessment: vi.fn(), getAssessment: vi.fn(), saveAnswer: vi.fn(),
  completeAssessment: vi.fn(), getAssessmentResult: vi.fn(), pollScan: vi.fn(), downloadAssessmentReport: vi.fn(),
}));
vi.mock("@/lib/api/download", () => ({ saveFile: vi.fn() }));

function assessment(overrides: Partial<AssessmentView> = {}) {
  return fixtureAssessment({ expiresAt: new Date(Date.now() + 3600000).toISOString(), ...overrides });
}
const yes: AnswerValue = { kind: "option", optionId: "yes" };
const no: AnswerValue = { kind: "option", optionId: "no" };
const reviewed = () => assessment({ answers: { "governance.policy": yes }, progress: { answered: 1, total: 1 } });
const button = (name: string | RegExp) => screen.getByRole<HTMLButtonElement>("button", { name });
const attestation = () => screen.getByRole<HTMLInputElement>("checkbox", { name: /I confirm these answers/ });

// The versions as the back sends them today: both ids carry the word "demo".
const BANK = "0.1.0-demo.1";
const MODEL = "layer2-demo-fixed-coverage-0.1.0";
// The one small line the results print for them: the numbers only, since the notice already says "demo".
const VERSION_LINE = "Question bank 0.1.0 · Scoring model 0.1.0";
// DN-12 §14: what the results say when the website could not be read and the score is the answers alone.
const ANSWERS_ONLY = "Based only on your answers; no public evidence could be verified (low confidence).";
// The back's own copy, which repeats the disclosure on every follow-up and on every action.
const FOLLOW_UP_HELP = "This follow-up adds context and does not change the demo score.";
const actionDetail = (step: string) =>
  `Illustrative next step: ${step}. This estimate is independent of other steps and is not a pricing or coverage promise.`;

/** One disclosure per screen: the shell's notice. `versionLine`, the results' small version line, has to appear exactly
    once; nothing else may carry the word, the version line included. */
function expectOneDisclosure(versionLine: string | null) {
  const notices = screen.getAllByRole("note", { name: "About this assessment" });
  expect(notices).toHaveLength(1);
  expect(notices[0].textContent).toMatch(/provisional/);
  expect(notices[0].textContent).toMatch(/indicative estimate, not an offer of insurance/);
  const page = document.body.cloneNode(true) as HTMLElement;
  page.querySelector('[aria-label="About this assessment"]')!.remove();
  const rest = page.textContent ?? "";
  if (versionLine) expect(rest.split(versionLine)).toHaveLength(2);
  expect(rest).not.toMatch(/demo|provisional|illustrative/i);
}

function deferred<T>() {
  let resolve!: (value: T) => void;
  let reject!: (reason: unknown) => void;
  const promise = new Promise<T>((resolvePromise, rejectPromise) => { resolve = resolvePromise; reject = rejectPromise; });
  return { promise, resolve, reject };
}

beforeEach(() => {
  vi.resetAllMocks();
  sessionStorage.clear();
  navigation.query = "scan=sc_demo&a=as_demo";
  window.history.replaceState(null, "", "/assessment?scan=sc_demo&a=as_demo");
  rememberSession("sc_demo", "synthetic-test-capability");
  vi.mocked(startAssessment).mockResolvedValue({ assessmentId: "as_demo", status: "READY" });
  vi.mocked(getAssessment).mockResolvedValue(assessment());
  vi.mocked(saveAnswer).mockResolvedValue(reviewed());
  vi.mocked(completeAssessment).mockResolvedValue(fixtureAssessmentResult());
  vi.mocked(getAssessmentResult).mockResolvedValue(fixtureAssessmentResult());
});

afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.restoreAllMocks();
  vi.unstubAllEnvs();
});

describe("assessment route interactions", () => {
  it("starts once without a saved ID, stores only the resume ID, and keeps suggestions unselected", async () => {
    navigation.query = "scan=sc_demo";
    vi.mocked(getAssessment).mockResolvedValue(assessment({ questions: [fixtureQuestion({ suggestedAnswer: yes })] }));
    render(<AssessmentPage />);
    await screen.findByRole("heading", { name: "Is there a written AI policy?" });
    expect(startAssessment).toHaveBeenCalledExactlyOnceWith("sc_demo", "synthetic-test-capability");
    expect(recallAssessment("sc_demo")).toBe("as_demo");
    expect(window.location.search).toBe("?scan=sc_demo&a=as_demo");
    expect(window.location.href).not.toContain("synthetic-test-capability");
    expect(button("Continue").disabled).toBe(true);
    expect(saveAnswer).not.toHaveBeenCalled();
    await userEvent.click(button("Use this answer"));
    expect(button("Continue").disabled).toBe(false);
    expect(saveAnswer).not.toHaveBeenCalled();
    await userEvent.click(button("Continue"));
    await screen.findByRole("heading", { name: "One last look." });
    expect(saveAnswer).toHaveBeenCalledExactlyOnceWith("as_demo", "governance.policy", yes, "synthetic-test-capability");
    expect(sessionStorage.getItem("arca.assessment.sc_demo")).not.toContain("optionId");
  });

  it("preserves the selected draft after a failed save and retries without duplicate requests", async () => {
    const pending = deferred<AssessmentView>();
    vi.mocked(saveAnswer).mockRejectedValueOnce(new ApiError("network", "Offline")).mockReturnValueOnce(pending.promise);
    render(<AssessmentPage />);
    await screen.findByRole("radio", { name: "Yes" });
    await userEvent.click(screen.getByRole("radio", { name: "Yes" }));
    await userEvent.click(button("Continue"));
    expect((await screen.findByRole("alert")).textContent).toContain("still selected");
    expect(screen.getByRole<HTMLInputElement>("radio", { name: "Yes" }).checked).toBe(true);
    expect(button("Continue").disabled).toBe(false);
    await userEvent.dblClick(button("Continue"));
    expect(saveAnswer).toHaveBeenCalledTimes(2);
    expect(button("Saving…").disabled).toBe(true);
    await act(async () => pending.resolve(reviewed()));
    expect(screen.getByRole("heading", { name: "One last look." })).toBeTruthy();
  });

  it("resumes the first unanswered server question after a reload without starting over", async () => {
    navigation.query = "scan=sc_demo";
    rememberAssessment("sc_demo", "as_demo");
    const second = fixtureQuestion({ id: "training.frequency", text: "How often is training reviewed?" });
    const view = assessment({ questions: [fixtureQuestion(), second], answers: { "governance.policy": yes }, progress: { answered: 1, total: 2 } });
    vi.mocked(getAssessment).mockResolvedValue(view);
    const firstMount = render(<AssessmentPage />);
    await screen.findByRole("heading", { name: second.text });
    expect(screen.getByRole("progressbar").getAttribute("aria-valuenow")).toBe("1");
    firstMount.unmount();
    render(<AssessmentPage />);
    await screen.findByRole("heading", { name: second.text });
    expect(startAssessment).not.toHaveBeenCalled();
    expect(getAssessment).toHaveBeenCalledTimes(2);
    await userEvent.click(button("Back"));
    expect(screen.getByRole<HTMLInputElement>("radio", { name: "Yes" }).checked).toBe(true);
  });

  it("uses the latest server question list to add a follow-up and remove its invalidated answer after editing", async () => {
    const core = fixtureQuestion();
    const followUp = fixtureQuestion({ id: "governance.owner", text: "Who owns this policy?", scored: false });
    vi.mocked(saveAnswer)
      .mockResolvedValueOnce(assessment({ questions: [core, followUp], answers: { [core.id]: yes }, progress: { answered: 1, total: 2 } }))
      .mockResolvedValueOnce(assessment({ questions: [core, followUp], answers: { [core.id]: yes, [followUp.id]: no }, progress: { answered: 2, total: 2 } }))
      .mockResolvedValueOnce(assessment({ questions: [core], answers: { [core.id]: no }, progress: { answered: 1, total: 1 } }));
    render(<AssessmentPage />);
    await screen.findByRole("radio", { name: "Yes" });
    await userEvent.click(screen.getByRole("radio", { name: "Yes" }));
    await userEvent.click(button("Continue"));
    await screen.findByRole("heading", { name: followUp.text });
    expect(screen.getByText("Question 2 of 2")).toBeTruthy();
    expect(screen.getByText("Context only · does not affect your score")).toBeTruthy();
    await userEvent.click(screen.getByRole("radio", { name: "No" }));
    await userEvent.click(button("Continue"));
    await screen.findByRole("heading", { name: "One last look." });
    expect(screen.getByText(followUp.text)).toBeTruthy();
    await userEvent.click(attestation());
    await userEvent.click(button(`Edit answer: ${core.text}`));
    await userEvent.click(screen.getByRole("radio", { name: "No" }));
    await userEvent.click(button("Save change"));
    await screen.findByRole("heading", { name: "One last look." });
    expect(screen.queryByText(followUp.text)).toBeNull();
    expect(screen.getAllByRole("button", { name: /Edit answer:/ })).toHaveLength(1);
    expect(screen.getByRole("progressbar").getAttribute("aria-valuemax")).toBe("1");
    expect(attestation().checked).toBe(false);
    expect(button("See my score").disabled).toBe(true);
  });

  it("answers a new branch introduced while editing and returns directly to review", async () => {
    const followUp = fixtureQuestion({ id: "tools.detail", text: "Which approved tool do you use?", scored: false });
    const last = fixtureQuestion({ id: "last", text: "An already answered final question" });
    const answers = { "governance.policy": no, [last.id]: yes };
    vi.mocked(getAssessment).mockResolvedValue(assessment({ questions: [fixtureQuestion(), last], answers, progress: { answered: 2, total: 2 } }));
    vi.mocked(saveAnswer)
      .mockResolvedValueOnce(assessment({ questions: [fixtureQuestion(), followUp, last], answers, progress: { answered: 2, total: 3 } }))
      .mockResolvedValueOnce(assessment({ questions: [fixtureQuestion(), followUp, last], answers: { ...answers, [followUp.id]: yes }, progress: { answered: 3, total: 3 } }));
    render(<AssessmentPage />);
    await screen.findByRole("heading", { name: "One last look." });
    await userEvent.click(attestation());
    await userEvent.click(button("Edit answer: Is there a written AI policy?"));
    await userEvent.click(screen.getByRole("radio", { name: "No" }));
    await userEvent.click(button("Save change"));
    await screen.findByRole("heading", { name: followUp.text });
    expect(button("Save change").disabled).toBe(true);
    expect(completeAssessment).not.toHaveBeenCalled();
    await userEvent.click(screen.getByRole("radio", { name: "Yes" }));
    await userEvent.click(button("Save change"));
    await screen.findByRole("heading", { name: "One last look." });
    expect(screen.queryByRole("heading", { name: last.text })).toBeNull();
    expect(screen.getByText(last.text)).toBeTruthy();
    expect(attestation().checked).toBe(false);
    expect(button("See my score").disabled).toBe(true);
    expect(saveAnswer).toHaveBeenCalledTimes(2);
  });

  it("requires attestation, prevents repeated completion, and navigates with opaque IDs", async () => {
    const pending = deferred<ReturnType<typeof fixtureAssessmentResult>>();
    vi.mocked(getAssessment).mockResolvedValue(reviewed());
    vi.mocked(completeAssessment).mockReturnValue(pending.promise);
    render(<AssessmentPage />);
    await screen.findByRole("heading", { name: "One last look." });
    expect(button("See my score").disabled).toBe(true);
    await userEvent.click(button("See my score"));
    expect(completeAssessment).not.toHaveBeenCalled();
    await userEvent.click(attestation());
    await userEvent.dblClick(button("See my score"));
    expect(completeAssessment).toHaveBeenCalledExactlyOnceWith("as_demo", "synthetic-test-capability");
    expect(attestation().disabled).toBe(true);
    expect(button("Calculating…").disabled).toBe(true);
    await act(async () => pending.resolve(fixtureAssessmentResult()));
    expect(navigation.router.replace).toHaveBeenCalledWith("/assessment/results?scan=sc_demo&a=as_demo");
  });

  it("retries an uncertain completion against the same assessment", async () => {
    vi.mocked(getAssessment).mockResolvedValue(reviewed());
    vi.mocked(completeAssessment).mockRejectedValueOnce(new ApiError("network", "Offline")).mockResolvedValueOnce(fixtureAssessmentResult());
    render(<AssessmentPage />);
    await screen.findByRole("heading", { name: "One last look." });
    await userEvent.click(attestation());
    await userEvent.click(button("See my score"));
    expect((await screen.findByRole("alert")).textContent).toContain("saved answers are safe");
    expect(attestation().checked).toBe(true);
    await userEvent.click(button("See my score"));
    await waitFor(() => expect(navigation.router.replace).toHaveBeenCalledWith("/assessment/results?scan=sc_demo&a=as_demo"));
    expect(completeAssessment).toHaveBeenCalledTimes(2);
    expect(startAssessment).not.toHaveBeenCalled();
  });

  it("clears attestation and reloads missing questions when completion returns incomplete", async () => {
    vi.mocked(getAssessment).mockResolvedValueOnce(reviewed()).mockResolvedValueOnce(assessment());
    vi.mocked(completeAssessment).mockRejectedValue(new ApiError("incomplete", "An answer is required"));
    render(<AssessmentPage />);
    await screen.findByRole("heading", { name: "One last look." });
    await userEvent.click(attestation());
    await userEvent.click(button("See my score"));
    await screen.findByRole("heading", { name: "Is there a written AI policy?" });
    expect(button("Continue").disabled).toBe(true);
    expect(getAssessment).toHaveBeenCalledTimes(2);
    expect(navigation.router.replace).not.toHaveBeenCalled();
  });

  it("does not treat an untouched scale as a saved answer", async () => {
    vi.mocked(getAssessment).mockResolvedValue(assessment({ questions: [fixtureQuestion({ type: "scale", options: null, scale: { min: 0, max: 5, step: 1, minLabel: "Never", maxLabel: "Always" } })] }));
    render(<AssessmentPage />);
    await screen.findByRole("slider");
    expect(button("Continue").disabled).toBe(true);
    expect(screen.getByRole("progressbar").getAttribute("aria-valuenow")).toBe("0");
    await userEvent.click(button("0: Never"));
    await userEvent.click(button("Continue"));
    expect(saveAnswer).toHaveBeenCalledWith("as_demo", "governance.policy", { kind: "scale", value: 0 }, "synthetic-test-capability");
  });

  it("blocks out-of-range numeric answers and accepts explicit zero", async () => {
    vi.mocked(getAssessment).mockResolvedValue(assessment({ questions: [fixtureQuestion({ type: "number", options: null, number: { min: 0, max: 10, unit: "employees" } })] }));
    render(<AssessmentPage />);
    const number = await screen.findByRole("spinbutton");
    await userEvent.type(number, "11");
    expect(button("Continue").disabled).toBe(true);
    await userEvent.clear(number);
    expect(button("Continue").disabled).toBe(true);
    await userEvent.type(number, "0");
    expect(button("Continue").disabled).toBe(false);
    await userEvent.click(button("Continue"));
    expect(saveAnswer).toHaveBeenCalledWith("as_demo", "governance.policy", { kind: "number", value: 0 }, "synthetic-test-capability");
  });

  it("loads a completed session directly into results without completion again", async () => {
    vi.mocked(getAssessment).mockResolvedValue(assessment({ status: "COMPLETED" }));
    render(<AssessmentPage />);
    await waitFor(() => expect(navigation.router.replace).toHaveBeenCalledWith("/assessment/results?scan=sc_demo&a=as_demo"));
    expect(completeAssessment).not.toHaveBeenCalled();
  });

  it("shows a recoverable session screen without making requests when the tab token is missing", async () => {
    sessionStorage.clear();
    render(<AssessmentPage />);
    expect((await screen.findByRole("alert")).textContent).toContain("no longer has access");
    expect(screen.getByRole("link", { name: "Start a new scan" }).getAttribute("href")).toBe("/quote");
    expect(getAssessment).not.toHaveBeenCalled();
    expect(startAssessment).not.toHaveBeenCalled();
  });

  it.each(["unauthorized", "expired"] as const)("clears the session and saved assessment when loading returns %s", async code => {
    rememberAssessment("sc_demo", "as_demo");
    vi.mocked(getAssessment).mockRejectedValue(new ApiError(code, "Session no longer valid"));
    render(<AssessmentPage />);
    await screen.findByRole("heading", { name: "Let’s reconnect your session." });
    expect(recallSession("sc_demo")).toBeNull();
    expect(recallAssessment("sc_demo")).toBeNull();
    expect(screen.queryByRole("button", { name: "Try again" })).toBeNull();
  });

  it("expires safely when access is lost during answer save", async () => {
    vi.mocked(saveAnswer).mockRejectedValue(new ApiError("expired", "Expired"));
    render(<AssessmentPage />);
    await screen.findByRole("radio", { name: "Yes" });
    await userEvent.click(screen.getByRole("radio", { name: "Yes" }));
    await userEvent.click(button("Continue"));
    await screen.findByRole("heading", { name: "Let’s reconnect your session." });
    expect(recallSession("sc_demo")).toBeNull();
    expect(recallAssessment("sc_demo")).toBeNull();
  });

  it("refreshes from the server when another update invalidated the current question", async () => {
    const replacement = fixtureQuestion({ id: "replacement", text: "A replacement question" });
    vi.mocked(getAssessment).mockResolvedValueOnce(assessment()).mockResolvedValueOnce(assessment({ questions: [replacement] }));
    vi.mocked(saveAnswer).mockRejectedValue(new ApiError("not_visible", "Question no longer visible"));
    render(<AssessmentPage />);
    await screen.findByRole("radio", { name: "Yes" });
    await userEvent.click(screen.getByRole("radio", { name: "Yes" }));
    await userEvent.click(button("Continue"));
    await screen.findByRole("heading", { name: replacement.text });
    expect(getAssessment).toHaveBeenCalledTimes(2);
    expect(button("Continue").disabled).toBe(true);
  });

  it("ignores an old save after navigating to a different assessment on the same scan", async () => {
    const saving = deferred<AssessmentView>();
    vi.mocked(saveAnswer).mockReturnValue(saving.promise);
    const mounted = render(<AssessmentPage />);
    await screen.findByRole("radio", { name: "Yes" });
    await userEvent.click(screen.getByRole("radio", { name: "Yes" }));
    await userEvent.click(button("Continue"));
    const other = fixtureQuestion({ id: "other", text: "The other assessment question" });
    vi.mocked(getAssessment).mockResolvedValue(assessment({ assessmentId: "as_other", questions: [other] }));
    navigation.query = "scan=sc_demo&a=as_other";
    mounted.rerender(<AssessmentPage />);
    await screen.findByRole("heading", { name: other.text });
    await act(async () => saving.resolve(reviewed()));
    expect(screen.getByRole("heading", { name: other.text })).toBeTruthy();
    expect(button("Continue").disabled).toBe(true);
    expect(screen.queryByRole("heading", { name: "One last look." })).toBeNull();
  });
});

describe("one disclosure per assessment screen", () => {
  it("shows it once while the questions are being prepared", async () => {
    vi.mocked(getAssessment).mockReturnValue(new Promise(() => {}));
    render(<AssessmentPage />);
    await screen.findByText("Preparing assessment");
    expectOneDisclosure(null);
  });

  it("shows it once on a scored question, with no bank version", async () => {
    vi.mocked(getAssessment).mockResolvedValue(assessment({ bankVersion: BANK, questions: [fixtureQuestion({ help: "Use the typical answer for your team." })] }));
    render(<AssessmentPage />);
    await screen.findByRole("heading", { name: "Is there a written AI policy?" });
    expectOneDisclosure(null);
    expect(document.body.textContent).not.toContain("Question bank");
  });

  it("shows it once on a follow-up, although the bank's help repeats it", async () => {
    vi.mocked(getAssessment).mockResolvedValue(assessment({ bankVersion: BANK, questions: [fixtureQuestion({ scored: false, help: FOLLOW_UP_HELP })] }));
    render(<AssessmentPage />);
    await screen.findByRole("heading", { name: "Is there a written AI policy?" });
    expectOneDisclosure(null);
    expect(document.body.textContent).not.toContain("Question bank");
  });

  it("shows it once on the review step, where the acknowledgement stays", async () => {
    vi.mocked(getAssessment).mockResolvedValue(assessment({ bankVersion: BANK, answers: { "governance.policy": yes }, progress: { answered: 1, total: 1 } }));
    render(<AssessmentPage />);
    await screen.findByRole("heading", { name: "One last look." });
    expectOneDisclosure(null);
    expect(document.body.textContent).not.toContain("Question bank");
    expect(attestation().parentElement?.textContent).toMatch(/not an insurance application or a coverage decision/);
  });

  it("shows it once when the session is lost", async () => {
    sessionStorage.clear();
    render(<AssessmentPage />);
    await screen.findByRole("alert");
    expectOneDisclosure(null);
  });

  it("shows it once on the results, although every action and three flags repeat it", async () => {
    vi.mocked(getAssessmentResult).mockResolvedValue(fixtureAssessmentResult({
      bankVersion: BANK, scoringVersion: MODEL,
      flags: ["COMMERCIAL_DECISION_BLOCKED", "DEMO_BANK_NOT_APPROVED", "DEMO_COMPOSITE_FORMULA", "NO_AI_POLICY"],
      actionPlan: [
        { id: "improve:D1.1", domain: "governance", title: "How is your firm’s AI policy shared with the team?", detail: actionDetail("Written and shared with everyone"), pointsGain: 5 },
        { id: "improve:D6.1", domain: "incident_preparedness", title: "Do you have a documented response plan?", detail: actionDetail("Yes"), pointsGain: 2.5 },
      ],
    }));
    render(<AssessmentResultsPage />);
    await screen.findByRole("img", { name: "AI Governance Score: 70 out of 100" });
    expectOneDisclosure(VERSION_LINE);
    // The step survives without its repeated caveat, and the gain keeps its number.
    expect(screen.getByText("Next step: Written and shared with everyone.")).toBeTruthy();
    expect(screen.getByText("Up to +2.5 points")).toBeTruthy();
    expect(screen.getAllByText(/not a promised outcome/)).toHaveLength(1);
  });

  it("shows it once on the results with nothing left to improve", async () => {
    vi.mocked(getAssessmentResult).mockResolvedValue(fixtureAssessmentResult({ bankVersion: BANK, scoringVersion: MODEL, actionPlan: [] }));
    render(<AssessmentResultsPage />);
    await screen.findByRole("img", { name: "AI Governance Score: 70 out of 100" });
    expectOneDisclosure(VERSION_LINE);
    expect(screen.getByText(/not an assurance that all risks are addressed/)).toBeTruthy();
  });

  it.each(["CRITICAL", "FORTIFIED"] as const)("shows it once on %s results scored on the answers alone", async tier => {
    vi.mocked(getAssessmentResult).mockResolvedValue(fixtureAssessmentResult({ bankVersion: BANK, scoringVersion: MODEL, tier,
      layer1Score: null, layer2Score: 60, compositeScore: 60, flags: ["LAYER1_UNAVAILABLE", "WEBSITE_UNAVAILABLE"] }));
    render(<AssessmentResultsPage />);
    await screen.findByText(ANSWERS_ONLY);
    expectOneDisclosure(VERSION_LINE);
  });

  it("dates the result in the visitor's time zone and prints the versions on one line", async () => {
    vi.stubEnv("TZ", "America/New_York");
    vi.mocked(getAssessmentResult).mockResolvedValue(fixtureAssessmentResult({
      bankVersion: BANK, scoringVersion: MODEL, completedAt: "2026-11-10T02:30:00.000Z",
    }));
    render(<AssessmentResultsPage />);
    await screen.findByRole("img", { name: "AI Governance Score: 70 out of 100" });
    const footer = screen.getByText(/^Completed /);
    // Still Nov 9 in Florida, although it is already Nov 10 in UTC.
    expect(footer.textContent).toBe(`Completed Nov 9, 2026${VERSION_LINE}`);
    expect(footer.querySelectorAll("br")).toHaveLength(1);
  });

  it("shows it once when the result cannot be loaded", async () => {
    vi.mocked(getAssessmentResult).mockRejectedValue(new ApiError("network", "Offline"));
    render(<AssessmentResultsPage />);
    await screen.findByRole("alert");
    expectOneDisclosure(null);
  });
});

describe("assessment planning", () => {
  it("polls planning until ready without creating another assessment", async () => {
    vi.useFakeTimers();
    vi.mocked(getAssessment).mockResolvedValueOnce(assessment({ status: "PLANNING", questions: [] })).mockResolvedValueOnce(assessment());
    await act(async () => { render(<AssessmentPage />); });
    expect(screen.getByText("Preparing assessment")).toBeTruthy();
    await act(async () => { await vi.advanceTimersByTimeAsync(1200); });
    expect(screen.getByRole("heading", { name: "Is there a written AI policy?" })).toBeTruthy();
    expect(getAssessment).toHaveBeenCalledTimes(2);
    expect(startAssessment).not.toHaveBeenCalled();
  });

  it("times out with a retry path, then resumes the same assessment", async () => {
    vi.useFakeTimers();
    vi.mocked(getAssessment).mockResolvedValue(assessment({ status: "PLANNING", questions: [] }));
    await act(async () => { render(<AssessmentPage />); });
    await act(async () => { await vi.advanceTimersByTimeAsync(45600); });
    expect(screen.getByRole("alert").textContent).toContain("taking longer than usual");
    const callsAtTimeout = vi.mocked(getAssessment).mock.calls.length;
    await act(async () => { await vi.advanceTimersByTimeAsync(10000); });
    expect(getAssessment).toHaveBeenCalledTimes(callsAtTimeout);
    vi.mocked(getAssessment).mockResolvedValue(assessment());
    await act(async () => { fireEvent.click(button("Try again")); });
    expect(screen.getByRole("heading", { name: "Is there a written AI policy?" })).toBeTruthy();
    expect(startAssessment).not.toHaveBeenCalled();
  });

  it("cancels planning polling on unmount", async () => {
    vi.useFakeTimers();
    vi.mocked(getAssessment).mockResolvedValue(assessment({ status: "PLANNING", questions: [] }));
    const mounted = render(<AssessmentPage />);
    await act(async () => {});
    mounted.unmount();
    await act(async () => { await vi.advanceTimersByTimeAsync(60000); });
    expect(getAssessment).toHaveBeenCalledTimes(1);
  });
});

describe("assessment result recovery", () => {
  it.each(["not_ready", "incomplete"] as const)("links %s results back to the existing assessment", async code => {
    vi.mocked(getAssessmentResult).mockRejectedValue(new ApiError(code, "Finish the assessment first"));
    render(<AssessmentResultsPage />);
    const link = await screen.findByRole("link", { name: "Return to assessment" });
    expect(link.getAttribute("href")).toBe("/assessment?scan=sc_demo&a=as_demo");
    expect(screen.queryByRole("link", { name: "Start a new scan" })).toBeNull();
  });

  it("retries a failed result load and renders the server score with demo boundaries", async () => {
    vi.mocked(getAssessmentResult).mockRejectedValueOnce(new ApiError("network", "Offline")).mockResolvedValueOnce(fixtureAssessmentResult());
    render(<AssessmentResultsPage />);
    await screen.findByRole("alert");
    await userEvent.click(button("Try again"));
    await screen.findByRole("img", { name: "AI Governance Score: 70 out of 100" });
    expect(screen.getByRole("note", { name: "About this assessment" }).textContent).toMatch(/not an offer of insurance/);
    expect(screen.getByText("Document the policy")).toBeTruthy();
    expect(getAssessmentResult).toHaveBeenCalledTimes(2);
    expect(screen.queryByRole("button", { name: /buy|bind|quote|pay/i })).toBeNull();
  });

  it("does not retry unauthorized results or display a different scan's result", async () => {
    vi.mocked(getAssessmentResult).mockResolvedValue(fixtureAssessmentResult({ scanId: "another_scan" }));
    render(<AssessmentResultsPage />);
    expect((await screen.findByRole("alert")).textContent).toContain("does not belong");
    expect(screen.queryByRole("button", { name: "Try again" })).toBeNull();
    expect(screen.queryByRole("img", { name: /AI Governance Score/ })).toBeNull();
  });
});

describe("notes on the results", () => {
  const ready = () => screen.findByRole("img", { name: "AI Governance Score: 70 out of 100" });

  it("words the flags a visitor can act on and prints no machine flag", async () => {
    vi.mocked(getAssessmentResult).mockResolvedValue(fixtureAssessmentResult({
      flags: ["COMMERCIAL_DECISION_BLOCKED", "DEMO_BANK_NOT_APPROVED", "DEMO_COMPOSITE_FORMULA", "NO_AI_POLICY", "NO_CITATION_REVIEW", "PROVIDER_COST_UNKNOWN", "SOME_FUTURE_FLAG"],
    }));
    render(<AssessmentResultsPage />);
    await ready();
    const notes = screen.getByText("Notes for review (2)").closest("details")!;
    expect([...notes.querySelectorAll("li")].map(item => item.textContent)).toEqual([
      "Your answers say the firm has no AI policy yet.",
      "AI-generated citations are not checked consistently.",
    ]);
    expect(document.body.textContent).not.toMatch(/provider cost|bank not approved|composite formula|decision blocked|future flag/i);
    expect(document.body.textContent).not.toMatch(/[A-Z]{2,}_[A-Z]{2,}/);
  });

  it("shows no notes at all when no flag is one a visitor can act on", async () => {
    vi.mocked(getAssessmentResult).mockResolvedValue(fixtureAssessmentResult({ flags: ["PROVIDER_COST_UNKNOWN", "DEMO_BANK_NOT_APPROVED", "SOME_FUTURE_FLAG"] }));
    render(<AssessmentResultsPage />);
    await ready();
    expect(screen.queryByText(/Notes for review/)).toBeNull();
    expect(document.querySelector("details")).toBeNull();
    expect(document.body.textContent).not.toMatch(/provider cost|bank not approved|future flag/i);
  });

  it("says beside the score that it rests on the answers alone, with no Layer 1 number (DN-12 §14)", async () => {
    vi.mocked(getAssessmentResult).mockResolvedValue(fixtureAssessmentResult({
      layer1Score: null, layer2Score: 21, compositeScore: 21, tier: "CRITICAL", decision: "UNKNOWN",
      flags: ["COMMERCIAL_DECISION_BLOCKED", "INCOMPLETE_EVIDENCE", "INCOMPLETE_SOURCES", "INSUFFICIENT_EVIDENCE", "LAYER1_UNAVAILABLE",
        "WEBSITE_UNAVAILABLE"],
    }));
    render(<AssessmentResultsPage />);
    const gauge = await screen.findByRole("img", { name: "AI Governance Score: 21 out of 100" });
    const line = screen.getByText(ANSWERS_ONLY);
    expect(gauge.closest("section")!.contains(line)).toBe(true);
    expect(screen.getAllByText(/no public evidence could be verified/)).toHaveLength(1);
    expect(document.body.textContent).not.toMatch(/combines the public evidence/);
    // Layer 1 has no number: it was not scored, not scored zero.
    expect(screen.getByText("Public evidence · Layer 1").parentElement?.textContent).toContain("Not scored");
    // The line already says the public evidence is missing, so the notes do not say it again.
    expect(screen.queryByText(/Notes for review/)).toBeNull();
    expect(screen.queryByRole("note", { name: "About this outlook" })).toBeNull();
    expect(document.body.textContent).not.toMatch(/WEBSITE_UNAVAILABLE|LAYER1_UNAVAILABLE|referral|highest-risk|manual review/i);
  });

  // Low confidence, not high risk, whatever tier the answers alone reach.
  it.each(["FORTRESS", "FORTIFIED", "GUARDED", "EXPOSED", "CRITICAL"] as const)("never names a risk group or a manual review when the tier is %s", async tier => {
    vi.mocked(getAssessmentResult).mockResolvedValue(fixtureAssessmentResult({
      layer1Score: null, layer2Score: 73.6, compositeScore: 73.6, tier, decision: "UNKNOWN",
      flags: ["COMMERCIAL_DECISION_BLOCKED", "INSUFFICIENT_EVIDENCE", "LAYER1_UNAVAILABLE", "WEBSITE_UNAVAILABLE"],
    }));
    render(<AssessmentResultsPage />);
    expect(await screen.findByText(ANSWERS_ONLY)).toBeTruthy();
    expect(document.body.textContent).not.toMatch(/highest-risk|manual review|WEBSITE_UNAVAILABLE|referral/i);
  });

  // The minimal profile: every source answered, the evidence was thin. /score says all three answered, so the note
  // must not say the scan failed to gather it.
  it("says the public evidence was limited when every source answered", async () => {
    vi.mocked(getAssessmentResult).mockResolvedValue(fixtureAssessmentResult({
      flags: ["COMMERCIAL_DECISION_BLOCKED", "INCOMPLETE_EVIDENCE", "INSUFFICIENT_EVIDENCE"],
    }));
    render(<AssessmentResultsPage />);
    await ready();
    const notes = screen.getByText("Notes for review (1)").closest("details")!;
    expect(notes.querySelector("li")!.textContent).toBe(
      "The public evidence about the firm was limited, so that part of the score rests on less than usual.",
    );
    expect(document.body.textContent).not.toMatch(/could not gather/);
  });

  it("shows no website notice when the scan read the website", async () => {
    render(<AssessmentResultsPage />);
    await ready();
    expect(screen.queryByRole("note", { name: "About this outlook" })).toBeNull();
  });
});

describe("assessment report download", () => {
  const ready = () => screen.findByRole("img", { name: "AI Governance Score: 70 out of 100" });
  const download = () => button("Download report (PDF)");

  it("is a labelled secondary button in the top result card, with the session it works in", async () => {
    render(<AssessmentResultsPage />);
    const card = (await ready()).closest("section")!;
    expect(card.contains(download())).toBe(true);
    // It sits with the score, not inside the explanation, so a phone can show it right under the badge.
    const explanation = screen.getByRole("heading", { name: "Your practices, in perspective." }).parentElement!;
    expect(explanation.contains(download())).toBe(false);
    // Gold stays for the primary action.
    expect(download().className).not.toContain("bg-oro");
    expect(card.textContent).toContain("The download works during this 24-hour session.");
  });

  it("downloads the report with the scan token and hands the file to the browser", async () => {
    const file = { blob: new Blob(["%PDF"]), filename: "arca-assessment-firm.example-2026-10-13.pdf" };
    const pending = deferred<typeof file>();
    vi.mocked(downloadAssessmentReport).mockReturnValue(pending.promise);
    render(<AssessmentResultsPage />);
    await ready();
    await userEvent.click(download());
    expect(downloadAssessmentReport).toHaveBeenCalledExactlyOnceWith("as_demo", "synthetic-test-capability");
    expect(button("Preparing your report…").disabled).toBe(true);
    await act(async () => pending.resolve(file));
    expect(saveFile).toHaveBeenCalledExactlyOnceWith(file);
    expect(download().disabled).toBe(false);
    expect(screen.queryByRole("alert")).toBeNull();
  });

  it("says so beside the button when the report cannot be prepared, and can be tried again", async () => {
    vi.mocked(downloadAssessmentReport).mockRejectedValue(new ApiError("report_unavailable", "The report is unavailable"));
    render(<AssessmentResultsPage />);
    await ready();
    await userEvent.click(download());
    const alert = await screen.findByRole("alert");
    expect(alert.textContent).toBe("We could not prepare your report. Please try again.");
    expect(download().parentElement?.contains(alert)).toBe(true);
    expect(saveFile).not.toHaveBeenCalled();
    expect(download().disabled).toBe(false);
  });

  it.each(["unauthorized", "expired"] as const)("says the session has ended when the download returns %s", async code => {
    vi.mocked(downloadAssessmentReport).mockRejectedValue(new ApiError(code, "Session no longer valid"));
    render(<AssessmentResultsPage />);
    await ready();
    await userEvent.click(download());
    expect((await screen.findByRole("alert")).textContent).toBe("This session has ended, so the report can no longer be downloaded here.");
    expect(saveFile).not.toHaveBeenCalled();
  });

  it("makes no request once the tab has lost the scan token", async () => {
    render(<AssessmentResultsPage />);
    await ready();
    sessionStorage.clear();
    await userEvent.click(download());
    expect((await screen.findByRole("alert")).textContent).toBe("This session has ended, so the report can no longer be downloaded here.");
    expect(downloadAssessmentReport).not.toHaveBeenCalled();
  });
});

describe("saving the results to the webapp", () => {
  const simulation = () => screen.queryByRole("note", { name: "About this simulation" });

  // In production the back answers 501 to the webapp's routes, so the offer would lead nowhere (DN-10 §10).
  it.each([undefined, "production"])("is not offered when the mode is %s", async mode => {
    vi.stubEnv("NEXT_PUBLIC_ARCA_MODE", mode);
    render(<AssessmentResultsPage />);
    await screen.findByRole("img", { name: "AI Governance Score: 70 out of 100" });
    expect(screen.queryByRole("heading", { name: /start closing the gaps/ })).toBeNull();
    expect(screen.queryByRole("button", { name: /Save your results/ })).toBeNull();
    expect(simulation()).toBeNull();
    expect(document.body.textContent).not.toMatch(/simulated/i);
  });

  // DN-13 §8.1: production offers it once the webapp is on, with the real accounts and nothing simulated to say.
  it("is offered in production once NEXT_PUBLIC_WEBAPP_ENABLED is true, with no simulation line", async () => {
    vi.stubEnv("NEXT_PUBLIC_ARCA_MODE", "production");
    vi.stubEnv("NEXT_PUBLIC_WEBAPP_ENABLED", "true");
    render(<AssessmentResultsPage />);
    expect(await screen.findByRole("heading", { name: /start closing the gaps/ })).toBeTruthy();
    expect(await screen.findByRole("button", { name: "Activate your account" })).toBeTruthy();
    expect(simulation()).toBeNull();
    expect(document.body.textContent).not.toMatch(/simulated/i);
  });

  it("is not offered in production with NEXT_PUBLIC_WEBAPP_ENABLED set to anything but true", async () => {
    vi.stubEnv("NEXT_PUBLIC_ARCA_MODE", "production");
    vi.stubEnv("NEXT_PUBLIC_WEBAPP_ENABLED", "false");
    render(<AssessmentResultsPage />);
    await screen.findByRole("img", { name: "AI Governance Score: 70 out of 100" });
    expect(screen.queryByRole("heading", { name: /start closing the gaps/ })).toBeNull();
  });

  it("is offered in mock, where the strip already says nothing is real", async () => {
    vi.stubEnv("NEXT_PUBLIC_ARCA_MODE", "mock");
    render(<AssessmentResultsPage />);
    expect(await screen.findByRole("heading", { name: /start closing the gaps/ })).toBeTruthy();
    expect(await screen.findByRole("button", { name: "Activate your account" })).toBeTruthy();
    expect(simulation()).toBeNull();
  });

  // The scan and the assessment behind this page are real in live-debug; the account it leads to is not, and says so.
  it("is offered in live-debug, with one line saying the account and the payment are simulated", async () => {
    vi.stubEnv("NEXT_PUBLIC_ARCA_MODE", "live-debug");
    render(<AssessmentResultsPage />);
    const heading = await screen.findByRole("heading", { name: /start closing the gaps/ });
    expect(await screen.findByRole("button", { name: "Activate your account" })).toBeTruthy();
    expect(screen.getAllByRole("note", { name: "About this simulation" })).toHaveLength(1);
    expect(simulation()!.textContent).toBe(
      "Simulated in live-debug: this account and its payment are held in memory for this debug session and reset when the API restarts.",
    );
    expect(heading.closest("section")!.contains(simulation())).toBe(true);
    // The screen's one disclosure stays the shell's: this line is about the account, and repeats none of its words.
    expect(simulation()!.textContent).not.toMatch(/demo|provisional|illustrative/i);
  });
});

describe("bank 4.0's three outcomes on the results", () => {
  const BOOKING = "https://calendly.com/arcacover/discovery";
  const schedule = () => fixtureUnderwritingResult({ outcome: { type: "schedule", schedule: {
    message: "A member of our underwriting team will go through your answers with you.", bookingUrl: BOOKING, withWhom: "underwriter" } } });
  const declined = () => fixtureUnderwritingResult({
    compositeScore: 21, tier: "CRITICAL",
    outcome: { type: "declined", declined: { message: "We can't offer coverage on these answers yet.", bookingUrl: BOOKING, reassessAfterDays: 90 } },
    flags: ["NO_HUMAN_REVIEW", "PROVISIONAL_RATES"],
    actionPlan: Array.from({ length: 4 }, (_, index) => ({ id: `improve:Q${index}`, domain: "ai_data_governance" as const,
      title: `Step ${index + 1}`, detail: `Next step: change ${index + 1}.`, pointsGain: 4 })),
  });
  // The webapp's offer carries the subscription's price; mock is a mode that shows it.
  beforeEach(() => vi.stubEnv("NEXT_PUBLIC_ARCA_MODE", "mock"));

  it("keeps the offer to save the results after a quote", async () => {
    vi.mocked(getAssessmentResult).mockResolvedValue(fixtureUnderwritingResult());
    render(<AssessmentResultsPage />);
    expect(await screen.findByRole("heading", { name: /start closing the gaps/ })).toBeTruthy();
  });

  it("shows the score, the tier and the breakdown after a booking link, and no price anywhere", async () => {
    vi.mocked(getAssessmentResult).mockResolvedValue(schedule());
    render(<AssessmentResultsPage />);
    await screen.findByRole("img", { name: "AI Governance Score: 84 out of 100" });
    expect(screen.getByText("Professional Standing")).toBeTruthy();
    expect(screen.getByRole("link", { name: /Book a time/ })).toBeTruthy();
    expect(screen.queryByRole("heading", { name: /start closing the gaps/ })).toBeNull();
    expect(document.body.textContent).not.toMatch(/\$\d/);
  });

  it("shows a decline without score, tier, breakdown, notes, report or price", async () => {
    vi.mocked(getAssessmentResult).mockResolvedValue(declined());
    render(<AssessmentResultsPage />);
    await screen.findByText("We can't offer coverage on these answers yet.");
    expect(screen.queryByRole("img", { name: /AI Governance Score/ })).toBeNull();
    expect(document.body.textContent).not.toMatch(/CRITICAL|Critical|\b21\b|\$\d|points|Professional Standing|Confidence/);
    expect(screen.queryByText(/Notes for review/)).toBeNull();
    expect(screen.queryByRole("button", { name: /Download report/ })).toBeNull();
    expect(screen.queryByRole("heading", { name: /start closing the gaps/ })).toBeNull();
    expect(screen.queryByRole("link", { name: /New scan/ })).toBeNull();
    expect(screen.getAllByText(/^Step \d$/)).toHaveLength(3);
    expect(screen.getByRole("link", { name: /Talk to us/ }).getAttribute("href")).toBe(BOOKING);
  });
});

describe("score-to-assessment navigation", () => {
  it("isolates pending assessment creation when the scan query changes on the same route", async () => {
    const startA = deferred<StartedAssessmentResponse>();
    const startB = deferred<StartedAssessmentResponse>();
    const pollB = deferred<PollResponse>();
    rememberSession("sc_other", "synthetic-other-capability");
    navigation.query = "scan=sc_demo";
    vi.mocked(pollScan).mockResolvedValueOnce({ scanId: "sc_demo", status: "COMPLETED", cached: false, result: fixtureResult({ scanId: "sc_demo" }) }).mockReturnValueOnce(pollB.promise);
    vi.mocked(startAssessment).mockReturnValueOnce(startA.promise).mockReturnValueOnce(startB.promise);
    const mounted = render(<ScorePage />);
    await screen.findByRole("button", { name: "Refine your score" });
    // RefineCta starts the preload from an effect, which can run after the button is found.
    await waitFor(() => expect(startAssessment).toHaveBeenCalledWith("sc_demo", "synthetic-test-capability"));
    navigation.query = "scan=sc_other";
    mounted.rerender(<ScorePage />);
    expect(screen.queryByRole("button", { name: "Refine your score" })).toBeNull();
    expect(screen.getByLabelText("Loading your results")).toBeTruthy();
    await act(async () => pollB.resolve({ scanId: "sc_other", status: "COMPLETED", cached: false, result: fixtureResult({ scanId: "sc_other" }) }));
    await screen.findByRole("button", { name: "Refine your score" });
    await waitFor(() => expect(startAssessment).toHaveBeenCalledWith("sc_other", "synthetic-other-capability"));
    await userEvent.click(button("Refine your score"));
    await act(async () => startA.resolve({ assessmentId: "as_first", status: "READY" }));
    expect(navigation.router.push).not.toHaveBeenCalled();
    expect(recallSession("sc_other")).toBe("synthetic-other-capability");
    await act(async () => startB.resolve({ assessmentId: "as_other", status: "READY" }));
    expect(navigation.router.push).toHaveBeenCalledExactlyOnceWith("/assessment?scan=sc_other&a=as_other");
    expect(recallAssessment("sc_other")).toBe("as_other");
    expect(recallAssessment("sc_demo")).toBe("as_first");
  });
});
