// @vitest-environment jsdom
import type { AnchorHTMLAttributes, ReactElement } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { MeResponse, OrgView, Role } from "@arca/contracts";

import CoveragePage from "@/app/app/coverage/page";
import HelpPage from "@/app/app/help/page";
import AppLayout from "@/app/app/layout";
import OverviewPage from "@/app/app/page";
import SettingsPage from "@/app/app/settings/page";
import { ORG_ID, testMe, testOrg } from "@/components/app/claims/fixtures";
import { ApiError } from "@/lib/api/client";
import * as claimsClient from "@/lib/app/claims-client";
import { getActionPlan, getMe, listAnalyses, listPolicies } from "@/lib/app/client";
import { saveAppSession } from "@/lib/app/session";
import { fixturePolicyView } from "@/lib/test-fixtures/assessment";

// The ways into insurance claims from the pages that were there before (DN-15 §9): Coverage, the Overview, Settings and Help. While
// /me does not say claims are on, each of them is as it was and asks for nothing of claims.

const { getClaimSettings, listNotices, saveClaimSettings } = claimsClient;

const navigation = vi.hoisted(() => ({ pathname: "/app", router: { replace: vi.fn(), push: vi.fn() } }));
vi.mock("next/navigation", () => ({
  useRouter: () => navigation.router,
  usePathname: () => navigation.pathname,
  useSearchParams: () => new URLSearchParams(),
}));
vi.mock("next/link", () => ({ default: (props: AnchorHTMLAttributes<HTMLAnchorElement>) => <a {...props} /> }));
vi.mock("@/lib/app/client");
vi.mock("@/lib/app/claims-client");

const ROLES: Role[] = ["owner", "admin", "member", "viewer"];
const PAGES: Record<string, () => ReactElement> = {
  "/app": () => <OverviewPage />,
  "/app/coverage": () => <CoveragePage />,
  "/app/settings": () => <SettingsPage />,
  "/app/help": () => <HelpPage />,
};
const ENDED = { effectiveFrom: "2024-01-01", effectiveTo: "2025-01-01" };

function open(pathname: string, org: OrgView = testOrg(), change: Partial<MeResponse> = {}) {
  const me = testMe({ organizations: [org], ...change });
  saveAppSession({ token: "app-token", email: me.user.email, expiresAt: new Date(Date.now() + 3_600_000).toISOString() });
  vi.mocked(getMe).mockResolvedValue(me);
  navigation.pathname = pathname;
  return render(<AppLayout>{PAGES[pathname]()}</AppLayout>);
}

/** The page's own part of the screen: the sidebar has a Claims entry too. */
const main = () => within(screen.getByRole("main"));
const report = () => main().queryByRole("link", { name: "Report an incident" });

beforeEach(() => {
  vi.resetAllMocks();
  localStorage.clear();
  sessionStorage.clear();
  vi.stubEnv("NEXT_PUBLIC_ARCA_MODE", undefined);
  vi.mocked(listAnalyses).mockResolvedValue([]);
  vi.mocked(getActionPlan).mockResolvedValue({ source: null, items: [] });
  vi.mocked(listPolicies).mockResolvedValue([fixturePolicyView()]);
  vi.mocked(listNotices).mockResolvedValue({ notices: [], unread: 0 });
  vi.mocked(getClaimSettings).mockResolvedValue({ notifyAdmins: false });
});
afterEach(() => {
  cleanup();
  vi.unstubAllEnvs();
});

describe("while the API does not say claims are on", () => {
  const READY: Record<string, () => Promise<unknown>> = {
    "/app": () => screen.findByText("Active"),
    "/app/coverage": () => screen.findByRole("heading", { name: "Your policy is active" }),
    "/app/settings": () => screen.findByRole("heading", { name: "Notifications" }),
    "/app/help": () => screen.findByRole("heading", { name: "Frequently asked questions" }),
  };

  // The mock's switch shows what a role may not do, which is not a feature the API lacks: with it on, the outcome is the same.
  it.each(Object.keys(PAGES).flatMap(pathname => [[pathname, false], [pathname, true]] as const))(
    "%s names no claim and asks for none of it (switch on: %s)", async (pathname, forbiddenShown) => {
      if (forbiddenShown) {
        vi.stubEnv("NEXT_PUBLIC_ARCA_MODE", "mock");
        sessionStorage.setItem("arca.debug.showForbidden", "1");
      }
      open(pathname, testOrg(), { claimsEnabled: undefined });
      await READY[pathname]();
      expect(main().queryByText(/report an incident|view claims|claim notices|open claim/i)).toBeNull();
      expect(document.querySelector('a[href^="/app/claims"]')).toBeNull();
      for (const call of Object.values(claimsClient)) if (vi.isMockFunction(call)) expect(call).not.toHaveBeenCalled();
    },
  );

  it("leaves Coverage its other two requests, without the sample report", async () => {
    open("/app/coverage", testOrg(), { claimsEnabled: undefined });
    expect(await screen.findByRole("button", { name: "Request a quote" })).toBeTruthy();
    expect(screen.getByRole("button", { name: "Connect with a broker" })).toBeTruthy();
    expect(screen.queryByRole("button", { name: /incident/ })).toBeNull();
  });
});

describe("Coverage", () => {
  it.each(ROLES)("lets a %s see the claims, and report one only with claims.open", async role => {
    open("/app/coverage", testOrg(role));
    await screen.findByRole("heading", { name: "Your policy is active" });
    expect(main().getByRole("link", { name: "View claims" }).getAttribute("href")).toBe("/app/claims");
    expect(report()?.getAttribute("href")).toBe(role === "owner" || role === "admin" ? "/app/claims/new" : undefined);
    // The page has the one way to report: the sample's button is gone.
    expect(screen.queryByRole("button", { name: /incident/ })).toBeNull();
  });

  // Claims are reported for days after a policy ends, and never need a paid plan (DN-15 §5): the lock is not theirs.
  it("lets a firm with an ended policy and no plan report", async () => {
    vi.mocked(listPolicies).mockResolvedValue([fixturePolicyView(ENDED)]);
    open("/app/coverage", testOrg("owner", { paidAccess: false, billingStatus: "canceled" }));
    expect(await screen.findByRole("heading", { name: "Your policy has ended" })).toBeTruthy();
    expect(screen.getByRole("heading", { name: "Choose a plan to unlock coverage" })).toBeTruthy();
    expect(report()).toBeTruthy();
    expect(main().getByRole("link", { name: "View claims" })).toBeTruthy();
  });

  it("offers no report without an issued policy", async () => {
    vi.mocked(listPolicies).mockResolvedValue([]);
    open("/app/coverage");
    await screen.findByRole("heading", { name: "No active policy" });
    await waitFor(() => expect(listPolicies).toHaveBeenCalled());
    expect(report()).toBeNull();
    expect(main().getByRole("link", { name: "View claims" })).toBeTruthy();
  });
});

describe("the Overview's quick actions", () => {
  const actions = () => within(screen.getByRole("list", { name: "Quick actions" }));

  it.each(ROLES)("offer a %s the report only with claims.open", async role => {
    vi.mocked(listPolicies).mockResolvedValue([fixturePolicyView(ENDED)]);
    open("/app", testOrg(role));
    await screen.findByText("Ended");
    const link = actions().queryByRole("link", { name: "Report an incident" });
    expect(link?.getAttribute("href")).toBe(role === "owner" || role === "admin" ? "/app/claims/new" : undefined);
  });

  it("offer none without an issued policy", async () => {
    vi.mocked(listPolicies).mockResolvedValue([]);
    open("/app");
    await screen.findByText("No analyses saved yet.");
    expect(actions().queryByRole("link", { name: "Report an incident" })).toBeNull();
  });
});

describe("Settings, the claim notices", () => {
  const box = () => screen.findByRole<HTMLInputElement>("checkbox", { name: "Send them to admins too" });

  it.each(ROLES)("shows them to a %s only with org.update, and asks nothing otherwise", async role => {
    open("/app/settings", testOrg(role));
    await screen.findByRole("heading", { name: "Notifications" });
    const allowed = role === "owner" || role === "admin";
    if (allowed) expect((await box()).checked).toBe(false);
    expect(screen.queryByRole("heading", { name: "Claim notices" }) !== null).toBe(allowed);
    expect(getClaimSettings).toHaveBeenCalledTimes(allowed ? 1 : 0);
  });

  it("saves the change once, however many clicks, and keeps the focus on the box", async () => {
    let answer: (settings: { notifyAdmins: boolean }) => void = () => {};
    vi.mocked(saveClaimSettings).mockReturnValue(new Promise(resolve => (answer = resolve)));
    open("/app/settings");
    const toggle = await box();
    await userEvent.dblClick(toggle);
    expect(toggle.checked).toBe(true);
    expect(document.activeElement).toBe(toggle);
    expect(saveClaimSettings).toHaveBeenCalledExactlyOnceWith(ORG_ID, { notifyAdmins: true });
    expect(screen.queryByText("Saved.")).toBeNull();

    answer({ notifyAdmins: true });
    expect(await screen.findByText("Saved.")).toBeTruthy();
    expect(toggle.checked).toBe(true);
    await userEvent.click(toggle);
    expect(saveClaimSettings).toHaveBeenLastCalledWith(ORG_ID, { notifyAdmins: false });
  });

  it("puts the box back when the change is refused, says why, and can be tried again", async () => {
    vi.mocked(getClaimSettings).mockResolvedValue({ notifyAdmins: true });
    vi.mocked(saveClaimSettings).mockRejectedValueOnce(new ApiError("forbidden", "Your role does not allow this"))
      .mockResolvedValue({ notifyAdmins: false });
    open("/app/settings");
    const toggle = await box();
    await userEvent.click(toggle);
    expect((await screen.findByRole("alert")).textContent).toBe("Your role does not allow this");
    expect(toggle.checked).toBe(true);
    expect(screen.queryByText("Saved.")).toBeNull();

    await userEvent.click(toggle);
    expect(await screen.findByText("Saved.")).toBeTruthy();
    expect(toggle.checked).toBe(false);
    expect(screen.queryByRole("alert")).toBeNull();
  });

  // A session that ended has no message: it goes to the login, and nothing was saved.
  it("does not say it saved when the session ended", async () => {
    vi.mocked(saveClaimSettings).mockRejectedValue(new ApiError("unauthorized", "Invalid or missing session token"));
    open("/app/settings");
    await userEvent.click(await box());
    await waitFor(() => expect(navigation.router.replace).toHaveBeenCalledWith("/app/login?next=%2Fapp%2Fsettings"));
    expect(screen.queryByText("Saved.")).toBeNull();
  });

  it("offers no box it could not read, and reads it again", async () => {
    vi.mocked(getClaimSettings).mockRejectedValueOnce(new ApiError("network", "We could not reach ARCA."));
    open("/app/settings");
    expect((await screen.findByRole("alert")).textContent).toBe("We could not reach ARCA.");
    expect(screen.queryByRole("checkbox", { name: "Send them to admins too" })).toBeNull();
    await userEvent.click(screen.getByRole("button", { name: "Try again" }));
    expect((await box()).checked).toBe(false);
  });
});

describe("Help", () => {
  it("says how to report an incident, and what an open claim does to a deletion", async () => {
    open("/app/help", testOrg("member"));
    const question = await screen.findByRole("button", { name: "How do I report an incident?" });
    await userEvent.click(question);
    const answer = document.getElementById(question.getAttribute("aria-controls") ?? "");
    expect(answer?.hidden).toBe(false);
    expect(answer?.textContent).toContain("An owner or admin opens Claims and chooses Report an incident.");
    expect(screen.getByText("An organization with an open claim cannot be deleted.")).toBeTruthy();
  });
});
