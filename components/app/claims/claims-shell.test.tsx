// @vitest-environment jsdom
import type { AnchorHTMLAttributes } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { MeResponse } from "@arca/contracts";

import AppLayout from "@/app/app/layout";
import { ORG_ID, notice, testMe, testOrg, uuid } from "@/components/app/claims/fixtures";
import { ApiError } from "@/lib/api/client";
import { getMe } from "@/lib/app/client";
import { listNotices, readNotices } from "@/lib/app/claims-client";
import { saveAppSession } from "@/lib/app/session";

const navigation = vi.hoisted(() => ({ pathname: "/app", router: { replace: vi.fn(), push: vi.fn() } }));
vi.mock("next/navigation", () => ({
  useRouter: () => navigation.router,
  usePathname: () => navigation.pathname,
  useSearchParams: () => new URLSearchParams(),
}));
vi.mock("next/link", () => ({
  default: ({ onClick, ...props }: AnchorHTMLAttributes<HTMLAnchorElement>) => (
    <a {...props} onClick={event => { event.preventDefault(); onClick?.(event); }} />
  ),
}));
vi.mock("@/lib/app/client");
vi.mock("@/lib/app/claims-client");

function open(pathname: string, me: MeResponse) {
  saveAppSession({ token: "app-token", email: me.user.email, expiresAt: new Date(Date.now() + 3_600_000).toISOString() });
  vi.mocked(getMe).mockResolvedValue(me);
  navigation.pathname = pathname;
  render(<AppLayout><p>page</p></AppLayout>);
}

beforeEach(() => {
  vi.resetAllMocks();
  localStorage.clear();
  vi.mocked(listNotices).mockResolvedValue({ notices: [], unread: 0 });
});
afterEach(cleanup);

it("keeps the page on screen when /me fails on a later address, so nothing half written is lost", async () => {
  saveAppSession({ token: "app-token", email: "owner@firm.example", expiresAt: new Date(Date.now() + 3_600_000).toISOString() });
  vi.mocked(getMe).mockResolvedValueOnce(testMe()).mockRejectedValue(new ApiError("internal_error", "down"));
  navigation.pathname = "/app/claims/new";
  const page = <AppLayout><p>page</p></AppLayout>;
  const { rerender } = render(page);
  await screen.findByText("page");
  navigation.pathname = `/app/claims/${uuid(1)}`;
  rerender(<AppLayout><p>page</p></AppLayout>);
  await waitFor(() => expect(getMe).toHaveBeenCalledTimes(2));
  await Promise.resolve();
  expect(screen.getByText("page")).toBeTruthy();
  expect(screen.queryByText("down")).toBeNull();
});

// The front ships before the back (DN-15 §11): until /me says claims are on, none of this may show or be asked for.
describe("while the API does not say claims are on", () => {
  const off = testMe({ claimsEnabled: undefined, opsRoles: undefined });

  it("lists no claims page and keeps the bell as it was, asking for no notices", async () => {
    open("/app", off);
    const nav = await screen.findByRole("navigation", { name: "App" });
    expect(within(nav).queryByRole("link", { name: /claims/i })).toBeNull();
    expect(screen.getByRole("button", { name: /^Notifications/ })).toBeTruthy();
    expect(listNotices).not.toHaveBeenCalled();
  });

  it.each(["/app/claims", "/app/claims/new", `/app/claims/${uuid(1)}`, "/app/admin/claims", `/app/admin/claims/${uuid(1)}`])(
    "does not mount %s", async pathname => {
      open(pathname, off);
      expect(await screen.findByText("This page isn't available")).toBeTruthy();
      expect(screen.queryByText("page")).toBeNull();
    },
  );
});

describe("the claims entries", () => {
  it("lists Claims for every role of the firm", async () => {
    open("/app", testMe({ organizations: [testOrg("viewer")] }));
    const nav = await screen.findByRole("navigation", { name: "App" });
    expect(within(nav).getByRole("link", { name: "Claims" })).toBeTruthy();
    expect(within(nav).queryByRole("link", { name: "Claims console" })).toBeNull();
  });

  it("opens the console for an operations role, and marks only its own entry", async () => {
    open("/app/admin/claims", testMe({ opsRoles: ["claims_handler"], platformAdmin: true }));
    const nav = await screen.findByRole("navigation", { name: "App" });
    expect(screen.getByText("page")).toBeTruthy();
    expect(within(nav).getByRole("link", { name: "Claims console" }).getAttribute("aria-current")).toBe("page");
    expect(within(nav).getByRole("link", { name: "Platform admin" }).getAttribute("aria-current")).toBeNull();
  });

  it("opens the console for somebody of ARCA without an organization", async () => {
    open(`/app/admin/claims/${uuid(1)}`, testMe({ organizations: [], opsRoles: ["underwriter"] }));
    expect(await screen.findByText("page")).toBeTruthy();
    expect(screen.getByRole("button", { name: "Notifications" })).toBeTruthy();
  });

  it("leaves them a way to it where a sign-in takes them", async () => {
    open("/app", testMe({ organizations: [], opsRoles: ["underwriter"] }));
    expect((await screen.findByRole("link", { name: "Open the console" })).getAttribute("href")).toBe("/app/admin/claims");
  });

  it("does not open the console for the firm", async () => {
    open("/app/admin/claims", testMe());
    expect(await screen.findByText("This page isn't available")).toBeTruthy();
  });
});

describe("the bell", () => {
  it("shows the person's notices, and reads the one they follow in its own organization", async () => {
    const other = { ...testOrg(), id: uuid(101), name: "Reyes Law" };
    vi.mocked(listNotices).mockResolvedValue({ notices: [notice()], unread: 1 });
    open("/app", testMe({ organizations: [other, testOrg()] }));
    await userEvent.click(await screen.findByRole("button", { name: "Notifications, 1 unread" }));
    await userEvent.click(screen.getByRole("link", { name: /There is a decision on your claim/ }));
    expect(readNotices).toHaveBeenCalledWith({ ids: [uuid(400)] });
    await waitFor(() => expect((screen.getByRole("combobox", { name: "Organization" }) as HTMLSelectElement).value).toBe(ORG_ID));
  });

  it("marks all as read up to the newest one shown", async () => {
    vi.mocked(listNotices).mockResolvedValue({ notices: [notice()], unread: 30 });
    open("/app", testMe());
    await userEvent.click(await screen.findByRole("button", { name: "Notifications, 30 unread" }));
    await userEvent.click(screen.getByRole("button", { name: "Mark all as read" }));
    expect(readNotices).toHaveBeenCalledWith({ upTo: notice().at });
  });

  it("says inside the panel that it could not load, and nowhere else", async () => {
    vi.mocked(listNotices).mockRejectedValue(new Error("down"));
    open("/app", testMe());
    const bell = await screen.findByRole("button", { name: "Notifications" });
    expect(screen.queryByRole("alert")).toBeNull();
    await userEvent.click(bell);
    expect(screen.getByRole("alert").textContent).toBe("We could not load your notifications.");
  });
});
