// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, cleanup, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import {
  OpsClaimExposure, OpsClaimPage,
  type MeResponse, type OpsClaimCommandResponse, type OpsClaimExposureRow, type OpsClaimRow,
} from "@arca/contracts";

import ClaimsConsolePage from "@/app/app/admin/claims/page";
import { AccountContext } from "@/components/app/AppContext";
import { opsClaim, testMe, uuid } from "@/components/app/claims/fixtures";
import { ApiError } from "@/lib/api/client";
import { commandClaim, getClaimExposure, listOpsClaims } from "@/lib/app/claims-client";

const router = vi.hoisted(() => ({ replace: vi.fn(), push: vi.fn() }));
vi.mock("next/navigation", () => ({ useRouter: () => router }));
vi.mock("@/lib/app/claims-client");

const NO_FLAGS = { lateNotice: false, outOfPeriod: false, onHold: false, urgent: false, updateDue: false };
const number = (n: number) => `ARCA-CLM-2027-${String(n).padStart(6, "0")}`;

const row = (n: number, change: Partial<OpsClaimRow> = {}): OpsClaimRow => ({
  id: uuid(n), caseNumber: number(n), state: "triage", revision: 3, reportedAt: "2027-01-12T15:00:00.000Z", assignedTo: null,
  flags: NO_FLAGS, nextDue: null, canOpen: false, canTake: true, ...change,
});
const page = (claims: OpsClaimRow[], nextBefore: number | null = null) => OpsClaimPage.parse({ claims, nextBefore });
const exposure = (...claims: OpsClaimExposureRow[]) => OpsClaimExposure.parse({ claims });

/** Somebody of ARCA who belongs to no organization, which is all the console may count on. */
function open(me: Partial<MeResponse>) {
  const account = { me: testMe({ organizations: [], ...me }), reload: vi.fn(), leave: vi.fn(), switchOrg: vi.fn() };
  render(
    <AccountContext.Provider value={account}>
      <ClaimsConsolePage />
    </AccountContext.Provider>,
  );
  return account;
}
const handler = () => open({ opsRoles: ["claims_handler"] });

/** An answer the test gives when it wants to. */
function pending<T>() {
  let resolve!: (value: T) => void;
  const promise = new Promise<T>(done => {
    resolve = done;
  });
  return { promise, resolve };
}
const rowOf = async (n: number) => within((await screen.findByRole("rowheader", { name: number(n) })).closest("tr")!);

beforeEach(() => {
  vi.resetAllMocks();
  vi.mocked(listOpsClaims).mockResolvedValue(page([]));
  vi.mocked(getClaimExposure).mockResolvedValue(exposure());
});
afterEach(cleanup);

describe("who sees what", () => {
  it.each(["claims_handler", "claims_lead"] as const)("gives a %s the queue, and never asks for the exposure", async role => {
    open({ opsRoles: [role] });
    expect(await screen.findByText("No open claims")).toBeTruthy();
    expect(listOpsClaims).toHaveBeenCalledWith({ queue: "open" });
    expect(screen.queryByRole("tab")).toBeNull();
    expect(getClaimExposure).not.toHaveBeenCalled();
  });

  it("gives an underwriter the exposure, and never asks for the queue", async () => {
    open({ opsRoles: ["underwriter"] });
    expect(await screen.findByText("No claims reported")).toBeTruthy();
    expect(screen.queryByRole("tab")).toBeNull();
    expect(screen.queryByRole("group", { name: "Queue" })).toBeNull();
    expect(listOpsClaims).not.toHaveBeenCalled();
  });

  it.each<[string, Partial<MeResponse>]>([
    ["a platform admin", { platformAdmin: true }],
    ["a handler who is also an underwriter", { opsRoles: ["claims_handler", "underwriter"] }],
  ])("gives %s both, each asked for when it is opened", async (_who, me) => {
    open(me);
    await screen.findByText("No open claims");
    expect(getClaimExposure).not.toHaveBeenCalled();
    await userEvent.click(screen.getByRole("tab", { name: "Exposure" }));
    expect(await screen.findByText("No claims reported")).toBeTruthy();
  });
});

describe("the queue", () => {
  it("tells of a case what the API sends, and opens only what it says can be opened", async () => {
    vi.mocked(listOpsClaims).mockResolvedValue(page([
      row(1, {
        canOpen: true, canTake: false, state: "coverage_review", assignedTo: { userId: uuid(9), email: "ana@arca.example" },
        flags: { lateNotice: true, outOfPeriod: true, onHold: true, urgent: true, updateDue: true },
        nextDue: { clock: "coverage_position", dueAt: "2027-01-20T22:00:00.000Z", overdue: true, paused: false },
      }),
      row(2, { nextDue: { clock: "human_contact", dueAt: "2020-01-13T22:00:00.000Z", overdue: false, paused: false } }),
      row(3, {
        assignedTo: { userId: uuid(9), email: null }, canTake: false,
        nextDue: { clock: "coverage_position", dueAt: "2027-01-20T22:00:00.000Z", overdue: true, paused: true },
      }),
    ]));
    handler();

    const first = await rowOf(1);
    expect(first.getByRole("link", { name: number(1) }).getAttribute("href")).toBe(`/app/admin/claims/${uuid(1)}`);
    for (const text of [
      "Coverage review", "Jan 12, 2027, 10:00 AM ET", "Late notice", "Out of period", "On hold", "Urgent", "Update due",
      "Coverage position", "Jan 20, 2027, 5:00 PM ET", "Overdue", "ana@arca.example",
    ]) expect(first.getByText(text)).toBeTruthy();
    expect(first.queryByRole("button")).toBeNull();

    const second = await rowOf(2);
    expect(second.queryByRole("link")).toBeNull();
    expect(second.getByText("Unassigned")).toBeTruthy();
    expect(second.getByRole("button", { name: `Take ${number(2)}` })).toBeTruthy();
    // Whether a target was missed is the API's to say, whatever the date looks like from here.
    expect(second.queryByText("Overdue")).toBeNull();
    for (const flag of ["Late notice", "Urgent"]) expect(second.queryByText(flag)).toBeNull();

    const third = await rowOf(3);
    expect(third.getByText("Paused")).toBeTruthy();
    expect(third.queryByText("Overdue")).toBeNull();
    expect(third.queryByText("Unassigned")).toBeNull();
  });

  it("never shows the rows of the queue left behind, however late they come", async () => {
    const late = pending<OpsClaimPage>();
    vi.mocked(listOpsClaims).mockReturnValueOnce(late.promise).mockResolvedValueOnce(page([row(2)]));
    handler();
    await userEvent.click(screen.getByRole("button", { name: "Unassigned" }));
    expect(listOpsClaims).toHaveBeenLastCalledWith({ queue: "unassigned" });
    await rowOf(2);
    await act(async () => late.resolve(page([row(1)])));
    expect(screen.queryByText(number(1))).toBeNull();
    expect(screen.getByRole("button", { name: "Unassigned" }).getAttribute("aria-pressed")).toBe("true");
  });

  it("clears the rows as soon as another queue is asked for", async () => {
    vi.mocked(listOpsClaims).mockResolvedValueOnce(page([row(1)])).mockReturnValueOnce(pending<OpsClaimPage>().promise);
    handler();
    await rowOf(1);
    await userEvent.click(screen.getByRole("button", { name: "Closed" }));
    expect(screen.queryByText(number(1))).toBeNull();
    expect(screen.getByRole("status", { name: "Loading claims…" })).toBeTruthy();
  });

  it("adds the next page once, after the ones shown", async () => {
    const second = pending<OpsClaimPage>();
    vi.mocked(listOpsClaims).mockResolvedValueOnce(page([row(9)], 9)).mockReturnValue(second.promise);
    handler();
    const button = await screen.findByRole("button", { name: "Load more" });
    act(() => {
      button.click();
      button.click();
    });
    expect(listOpsClaims).toHaveBeenLastCalledWith({ queue: "open", before: 9 });
    await act(async () => second.resolve(page([row(8)])));
    expect(screen.getAllByRole("rowheader").map(cell => cell.textContent)).toEqual([number(9), number(8)]);
    expect(screen.queryByRole("button", { name: "Load more" })).toBeNull();
  });

  it("does not add a late page to another queue", async () => {
    const late = pending<OpsClaimPage>();
    vi.mocked(listOpsClaims).mockResolvedValueOnce(page([row(9)], 9)).mockReturnValueOnce(late.promise)
      .mockResolvedValueOnce(page([row(2)]));
    handler();
    await userEvent.click(await screen.findByRole("button", { name: "Load more" }));
    await userEvent.click(screen.getByRole("button", { name: "Mine" }));
    await rowOf(2);
    await act(async () => late.resolve(page([row(8)])));
    expect(screen.getAllByRole("rowheader")).toHaveLength(1);
  });

  it("keeps the rows when the next page fails, and can ask for it again", async () => {
    vi.mocked(listOpsClaims).mockResolvedValueOnce(page([row(9)], 9)).mockRejectedValueOnce(new ApiError("network", "No connection."))
      .mockResolvedValueOnce(page([row(8)]));
    handler();
    await userEvent.click(await screen.findByRole("button", { name: "Load more" }));
    expect((await screen.findByRole("alert")).textContent).toBe("No connection.");
    await rowOf(9);
    await userEvent.click(screen.getByRole("button", { name: "Load more" }));
    await rowOf(8);
    expect(screen.queryByRole("alert")).toBeNull();
  });

  it("says why it could not be read, and reads it again when asked", async () => {
    vi.mocked(listOpsClaims).mockRejectedValueOnce(new ApiError("internal_error", "Something went wrong on our side."))
      .mockResolvedValueOnce(page([row(1)]));
    handler();
    expect((await screen.findByRole("alert")).textContent).toBe("Something went wrong on our side.");
    await userEvent.click(screen.getByRole("button", { name: "Try again" }));
    await rowOf(1);
    expect(screen.queryByRole("alert")).toBeNull();
  });

  it("signs out a session the API no longer takes", async () => {
    vi.mocked(listOpsClaims).mockRejectedValue(new ApiError("unauthorized", "Sign in again."));
    const { leave } = handler();
    await vi.waitFor(() => expect(leave).toHaveBeenCalled());
  });
});

describe("taking a case", () => {
  const taken = { claim: opsClaim() } satisfies OpsClaimCommandResponse;

  it("sends the revision of its row once, holds the other buttons, and goes to the case", async () => {
    const answer = pending<OpsClaimCommandResponse>();
    vi.mocked(listOpsClaims).mockResolvedValue(page([row(1, { revision: 5 }), row(2)]));
    vi.mocked(commandClaim).mockReturnValue(answer.promise);
    handler();
    const button = await screen.findByRole("button", { name: `Take ${number(1)}` });
    // Both before React draws the first one's result, as a double click does.
    act(() => {
      button.click();
      button.click();
    });
    expect(commandClaim).toHaveBeenCalledTimes(1);
    expect(commandClaim).toHaveBeenCalledWith(uuid(1), 5, { type: "take" });
    expect((screen.getByRole("button", { name: `Take ${number(2)}` }) as HTMLButtonElement).disabled).toBe(true);
    expect(router.push).not.toHaveBeenCalled();
    await act(async () => answer.resolve(taken));
    expect(router.push).toHaveBeenCalledWith(`/app/admin/claims/${uuid(1)}`);
  });

  it("does not bring back somebody who left that queue meanwhile", async () => {
    const answer = pending<OpsClaimCommandResponse>();
    vi.mocked(listOpsClaims).mockResolvedValue(page([row(1)]));
    vi.mocked(commandClaim).mockReturnValue(answer.promise);
    handler();
    await userEvent.click(await screen.findByRole("button", { name: `Take ${number(1)}` }));
    await userEvent.click(screen.getByRole("button", { name: "Closed" }));
    await act(async () => answer.resolve(taken));
    expect(router.push).not.toHaveBeenCalled();
  });

  it.each(["claim_changed", "claim_move_refused"] as const)("says it was not taken on %s, and reads the queue again", async code => {
    vi.mocked(listOpsClaims).mockResolvedValueOnce(page([row(1), row(2)]))
      .mockResolvedValue(page([row(1, { revision: 4, canTake: false, assignedTo: { userId: uuid(9), email: "ana@arca.example" } }), row(2)]));
    vi.mocked(commandClaim).mockRejectedValueOnce(new ApiError(code, "Refused.")).mockResolvedValueOnce(taken);
    handler();
    await userEvent.click(await screen.findByRole("button", { name: `Take ${number(1)}` }));
    const alert = await screen.findByRole("alert");
    expect(alert.textContent).toContain(`You did not take ${number(1)}`);
    expect(document.activeElement).toBe(alert);
    expect(await screen.findByText("ana@arca.example")).toBeTruthy();
    expect(screen.queryByRole("button", { name: `Take ${number(1)}` })).toBeNull();
    // What it says stays once the queue is read again, and another case can be taken.
    expect(screen.getByRole("alert")).toBe(alert);
    expect(router.push).not.toHaveBeenCalled();
    await userEvent.click(screen.getByRole("button", { name: `Take ${number(2)}` }));
    expect(router.push).toHaveBeenCalledWith(`/app/admin/claims/${uuid(2)}`);
  });

  it("does not put back the rows of before with a page that was still on its way", async () => {
    const late = pending<OpsClaimPage>();
    vi.mocked(listOpsClaims).mockResolvedValueOnce(page([row(9)], 9)).mockReturnValueOnce(late.promise)
      .mockResolvedValueOnce(page([row(7)]));
    vi.mocked(commandClaim).mockRejectedValue(new ApiError("claim_changed", "Refused."));
    handler();
    await userEvent.click(await screen.findByRole("button", { name: "Load more" }));
    await userEvent.click(screen.getByRole("button", { name: `Take ${number(9)}` }));
    await rowOf(7);
    await act(async () => late.resolve(page([row(8)])));
    expect(screen.getAllByRole("rowheader").map(cell => cell.textContent)).toEqual([number(7)]);
  });

  it("tells any other failure and keeps the queue as it is", async () => {
    vi.mocked(listOpsClaims).mockResolvedValue(page([row(1)]));
    vi.mocked(commandClaim).mockRejectedValue(new ApiError("network", "No connection."));
    handler();
    await userEvent.click(await screen.findByRole("button", { name: `Take ${number(1)}` }));
    expect((await screen.findByRole("alert")).textContent).toBe("No connection.");
    expect(listOpsClaims).toHaveBeenCalledTimes(1);
    expect((screen.getByRole("button", { name: `Take ${number(1)}` }) as HTMLButtonElement).disabled).toBe(false);
  });
});

describe("the exposure", () => {
  const claim = (n: number, change: Partial<OpsClaimExposureRow> = {}): OpsClaimExposureRow => ({
    caseNumber: number(n), policyNumber: "ARCA-FL-2026-000001", reportedAt: "2027-01-12T15:00:00.000Z", open: true, amountCents: null,
    amountKind: null, ...change,
  });

  it("gives each claim its amount and what it is, or a dash", async () => {
    vi.mocked(getClaimExposure).mockResolvedValue(exposure(
      claim(1, { amountCents: 1_250_050, amountKind: "reserve" }),
      claim(2, { open: false, amountCents: 0, amountKind: "settlement" }),
      claim(3),
    ));
    open({ opsRoles: ["underwriter"] });
    const cells = async (n: number) => (await rowOf(n)).getAllByRole("cell").map(cell => cell.textContent);
    expect(await cells(1)).toEqual(["ARCA-FL-2026-000001", "Jan 12, 2027, 10:00 AM ET", "Open", "$12,500.50Reserve"]);
    // A settlement of nothing is an amount, not a missing one.
    expect((await cells(2)).slice(2)).toEqual(["Closed", "$0Settlement"]);
    expect((await cells(3)).slice(2)).toEqual(["Open", "—No amount yet"]);
  });

  it("says why it could not be read, and reads it again when asked", async () => {
    vi.mocked(getClaimExposure).mockRejectedValueOnce(new ApiError("network", "No connection.")).mockResolvedValueOnce(exposure(claim(1)));
    open({ opsRoles: ["underwriter"] });
    expect((await screen.findByRole("alert")).textContent).toBe("No connection.");
    await userEvent.click(screen.getByRole("button", { name: "Try again" }));
    await rowOf(1);
  });
});
