// @vitest-environment jsdom
import { StrictMode, type AnchorHTMLAttributes } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { InsuredClaimList, InsuredClaimSummary, Role } from "@arca/contracts";

import ClaimsPage from "@/app/app/claims/page";
import NewClaimPage from "@/app/app/claims/new/page";
import { AppContext } from "@/components/app/AppContext";
import { CLAIM_ID, ORG_ID, appState, firmClaim, uuid } from "@/components/app/claims/fixtures";
import { ApiError } from "@/lib/api/client";
import { listClaims, startClaim } from "@/lib/app/claims-client";

const navigation = vi.hoisted(() => ({ pathname: "/app/claims", router: { replace: vi.fn(), push: vi.fn() } }));
vi.mock("next/navigation", () => ({ useRouter: () => navigation.router, usePathname: () => navigation.pathname }));
vi.mock("next/link", () => ({ default: (props: AnchorHTMLAttributes<HTMLAnchorElement>) => <a {...props} /> }));
vi.mock("@/lib/app/claims-client");

const row = (change: Partial<InsuredClaimSummary> = {}): InsuredClaimSummary => ({
  id: CLAIM_ID, caseNumber: "ARCA-CLM-2027-000001", label: "Under review", createdAt: "2027-01-03T15:00:00.000Z",
  reportedAt: "2027-01-05T03:00:00.000Z", infoDueDate: null, ...change,
});

function open(page: "list" | "new", list: InsuredClaimList, role: Role = "owner") {
  vi.mocked(listClaims).mockResolvedValue(list);
  navigation.pathname = page === "list" ? "/app/claims" : "/app/claims/new";
  render(<AppContext.Provider value={appState(role)}>{page === "list" ? <ClaimsPage /> : <NewClaimPage />}</AppContext.Provider>);
}

beforeEach(() => vi.resetAllMocks());
afterEach(cleanup);

describe("the list of claims", () => {
  it("shows each claim with its number, its label and its day in New York, and opens it", async () => {
    open("list", {
      canOpen: true,
      claims: [
        row({ label: "Action needed", infoDueDate: "2027-01-20" }),
        row({ id: uuid(2), caseNumber: null, label: "Draft", reportedAt: null }),
      ],
    });
    const [sent, draft] = within(await screen.findByRole("list", { name: "Claims" })).getAllByRole("link");
    // 3:00 UTC on the 5th is still the 4th in New York.
    expect(sent.textContent).toBe("ARCA-CLM-2027-000001Action neededAnswer by Jan 20, 2027Reported Jan 4, 2027");
    expect(sent.getAttribute("href")).toBe(`/app/claims/${CLAIM_ID}`);
    expect(draft.textContent).toBe("DraftStarted Jan 3, 2027");
    expect(listClaims).toHaveBeenCalledWith(ORG_ID);
    expect(screen.getAllByRole("link", { name: "Report an incident" })).toHaveLength(1);
  });

  it("offers the report only when the API says it can be opened, whatever the role", async () => {
    open("list", { canOpen: false, claims: [row()] }, "owner");
    await screen.findByText("ARCA-CLM-2027-000001");
    expect(screen.queryByRole("link", { name: "Report an incident" })).toBeNull();
  });

  it("tells a role that cannot report who can", async () => {
    open("list", { canOpen: false, claims: [row()] }, "viewer");
    expect(await screen.findByText("Ask an owner or admin to report an incident.")).toBeTruthy();
  });

  it.each([
    ["owner", true, /report it here/],
    ["owner", false, /reported against an issued policy/],
    ["member", false, /The owner or an admin of your organization can report/],
    ["viewer", false, /The owner or an admin of your organization can report/],
  ] as const)("empty, for the %s with canOpen %s, says what to do", async (role, canOpen, text) => {
    open("list", { canOpen, claims: [] }, role);
    expect(await screen.findByText(text)).toBeTruthy();
    expect(screen.queryAllByRole("link", { name: "Report an incident" })).toHaveLength(canOpen ? 1 : 0);
  });

  it("says why it could not be read, and reads it again", async () => {
    vi.mocked(listClaims).mockRejectedValueOnce(new ApiError("network", "We could not reach ARCA."));
    vi.mocked(listClaims).mockResolvedValueOnce({ canOpen: true, claims: [row()] });
    render(<AppContext.Provider value={appState()}><ClaimsPage /></AppContext.Provider>);
    expect((await screen.findByRole("alert")).textContent).toBe("We could not reach ARCA.");
    await userEvent.click(screen.getByRole("button", { name: "Try again" }));
    expect(await screen.findByText("ARCA-CLM-2027-000001")).toBeTruthy();
    expect(screen.queryByRole("alert")).toBeNull();
  });
});

describe("the page of a new report", () => {
  it("opens the form without starting a draft", async () => {
    open("new", { canOpen: true, claims: [] });
    expect(await screen.findByRole("button", { name: "Submit report" })).toBeTruthy();
    expect(startClaim).not.toHaveBeenCalled();
  });

  it.each([
    ["owner", /reported against an issued policy/],
    ["member", /The owner or an admin of your organization can report/],
  ] as const)("shows the %s no form when the API does not let them report", async (role, text) => {
    open("new", { canOpen: false, claims: [] }, role);
    expect(await screen.findByText(text)).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Submit report" })).toBeNull();
  });

  it("keeps the form and what was typed when the draft's address goes in the bar and /me is asked again", async () => {
    vi.mocked(listClaims).mockResolvedValue({ canOpen: true, claims: [] });
    vi.mocked(startClaim).mockResolvedValue(firmClaim());
    navigation.pathname = "/app/claims/new";
    const page = () => <StrictMode><AppContext.Provider value={appState()}><NewClaimPage /></AppContext.Provider></StrictMode>;
    const { rerender } = render(page());
    await userEvent.type(await screen.findByLabelText("What happened?"), "Two cases do not exist");
    // What Next does after replaceState: another pathname, and then a new answer of /me with the same organization.
    navigation.pathname = `/app/claims/${CLAIM_ID}`;
    rerender(page());
    expect(screen.getByLabelText<HTMLTextAreaElement>("What happened?").value).toBe("Two cases do not exist");
    expect(navigation.router.replace).not.toHaveBeenCalled();
  });

  // The history keeps this page under the draft's address, so Back can mount it there again.
  it("opens the draft instead of a blank form when it appears at a draft's address", async () => {
    navigation.pathname = `/app/claims/${CLAIM_ID}`;
    render(<AppContext.Provider value={appState()}><NewClaimPage /></AppContext.Provider>);
    await waitFor(() => expect(navigation.router.replace).toHaveBeenCalledWith(`/app/claims/${CLAIM_ID}`));
    expect(screen.queryByRole("button", { name: "Submit report" })).toBeNull();
    expect(listClaims).not.toHaveBeenCalled();
  });
});
