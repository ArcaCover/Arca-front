// @vitest-environment jsdom
import { useEffect, type AnchorHTMLAttributes, type ReactNode } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, cleanup, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { MeResponse } from "@arca/contracts";

import AppLayout from "@/app/app/layout";
import { useFailure } from "@/components/app/AppContext";
import ClaimPage from "@/components/app/claims/ClaimPage";
import { CLAIM_ID, ORG_ID, firmClaim, notice, testMe, testOrg, uuid } from "@/components/app/claims/fixtures";
import { useUnsaved } from "@/components/app/claims/useUnsaved";
import { ApiError } from "@/lib/api/client";
import { getMe } from "@/lib/app/client";
import { getClaim, listNotices, readNotices } from "@/lib/app/claims-client";
import { saveAppSession } from "@/lib/app/session";

const navigation = vi.hoisted(() => ({ pathname: "/app", router: { replace: vi.fn(), push: vi.fn() }, opened: vi.fn() }));
vi.mock("next/navigation", () => ({
  useRouter: () => navigation.router,
  usePathname: () => navigation.pathname,
  useSearchParams: () => new URLSearchParams(),
}));
vi.mock("next/link", () => ({
  default: ({ onClick, ...props }: AnchorHTMLAttributes<HTMLAnchorElement>) => (
    // As Next's own: a click that its handler stopped opens nothing.
    <a {...props} onClick={event => { onClick?.(event); if (!event.defaultPrevented) navigation.opened(props.href); event.preventDefault(); }} />
  ),
}));
vi.mock("@/lib/app/client");
vi.mock("@/lib/app/claims-client");

function open(pathname: string, me: MeResponse, page: ReactNode = <p>page</p>) {
  saveAppSession({ token: "app-token", email: me.user.email, expiresAt: new Date(Date.now() + 3_600_000).toISOString() });
  vi.mocked(getMe).mockResolvedValue(me);
  navigation.pathname = pathname;
  render(<AppLayout>{page}</AppLayout>);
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

// The emails about a claim link to it, and whoever opens one may have no session (DN-15 §8).
describe("a claim opened without a session", () => {
  const login = (pathname: string) => `/app/login?next=${encodeURIComponent(pathname)}`;
  const REFUSED = new ApiError("unauthorized", "Invalid or missing session token");
  // What the page on screen does with an answer that says the session is over, and every handler it was given for it.
  let refuse: () => void;
  let handlers: Set<unknown>;
  function Page() {
    const fail = useFailure();
    useEffect(() => {
      handlers.add(fail);
      refuse = () => act(() => { fail(REFUSED); });
    }, [fail]);
    return <p>page</p>;
  }
  function signedIn() {
    saveAppSession({ token: "app-token", email: "owner@firm.example", expiresAt: new Date(Date.now() + 3_600_000).toISOString() });
    vi.mocked(getMe).mockResolvedValue(testMe());
  }
  beforeEach(() => {
    handlers = new Set();
  });

  it.each([`/app/claims/${uuid(1)}`, `/app/admin/claims/${uuid(1)}`])("sends %s to the login, to come back to it", async pathname => {
    navigation.pathname = pathname;
    render(<AppLayout><p>page</p></AppLayout>);
    await waitFor(() => expect(navigation.router.replace).toHaveBeenCalledExactlyOnceWith(login(pathname)));
    expect(getMe).not.toHaveBeenCalled();
  });

  it("does the same when the API refuses the session", async () => {
    open(`/app/claims/${uuid(1)}`, testMe());
    vi.mocked(getMe).mockRejectedValue(REFUSED);
    await waitFor(() => expect(navigation.router.replace).toHaveBeenCalledExactlyOnceWith(login(`/app/claims/${uuid(1)}`)));
  });

  // The page asks again whenever its failure handler changes, and a report gets its own address while it is being written.
  it("comes back to the last address of a page that stayed on screen, without disturbing it", async () => {
    signedIn();
    navigation.pathname = "/app/claims/new";
    const { rerender } = render(<AppLayout><Page /></AppLayout>);
    await screen.findByText("page");
    navigation.pathname = `/app/claims/${uuid(1)}`;
    rerender(<AppLayout><Page /></AppLayout>);
    refuse();
    expect(navigation.router.replace.mock.calls).toEqual([[login(`/app/claims/${uuid(1)}`)]]);
    expect(handlers.size).toBe(1);
  });

  it("keeps the address when a second answer arrives at the login", async () => {
    signedIn();
    navigation.pathname = `/app/claims/${uuid(1)}`;
    const { rerender } = render(<AppLayout><Page /></AppLayout>);
    await screen.findByText("page");
    refuse();
    navigation.pathname = "/app/login";
    rerender(<AppLayout><p>login</p></AppLayout>);
    refuse();
    expect(navigation.router.replace.mock.calls).toEqual(Array(2).fill([login(`/app/claims/${uuid(1)}`)]));
  });

  it("leaves Sign out plain, whatever answer arrives after it", async () => {
    signedIn();
    navigation.pathname = `/app/claims/${uuid(1)}`;
    render(<AppLayout><Page /></AppLayout>);
    await userEvent.click(await screen.findByRole("button", { name: "Sign out" }));
    refuse();
    expect(navigation.router.replace.mock.calls).toEqual(Array(2).fill(["/app/login"]));
  });
});

describe("while something written is not saved", () => {
  const other = testOrg("owner", { id: uuid(101), name: "Reyes Law" });
  let refuse: () => void;
  function Written() {
    useUnsaved(true);
    const fail = useFailure();
    useEffect(() => {
      refuse = () => act(() => { fail(new ApiError("unauthorized", "Invalid or missing session token")); });
    }, [fail]);
    return <p>page</p>;
  }
  const selector = () => screen.findByRole<HTMLSelectElement>("combobox", { name: "Organization" });

  it("asks before the organization changes, and leaves the one there was when the answer is no", async () => {
    const confirm = vi.spyOn(window, "confirm").mockReturnValue(false);
    open("/app/claims/new", testMe({ organizations: [testOrg(), other] }), <Written />);
    await userEvent.selectOptions(await selector(), "Reyes Law");
    expect(confirm).toHaveBeenCalledTimes(1);
    expect((await selector()).value).toBe(ORG_ID);
    confirm.mockReturnValue(true);
    await userEvent.selectOptions(await selector(), "Reyes Law");
    expect((await selector()).value).toBe(uuid(101));
  });

  it("asks before Sign out", async () => {
    const confirm = vi.spyOn(window, "confirm").mockReturnValue(false);
    open("/app/claims/new", testMe(), <Written />);
    await userEvent.click(await screen.findByRole("button", { name: "Sign out" }));
    expect(confirm).toHaveBeenCalledTimes(1);
    expect(navigation.router.replace).not.toHaveBeenCalled();
    confirm.mockReturnValue(true);
    await userEvent.click(screen.getByRole("button", { name: "Sign out" }));
    expect(navigation.router.replace).toHaveBeenCalledExactlyOnceWith("/app/login");
  });

  it("asks before the search opens another page", async () => {
    const confirm = vi.spyOn(window, "confirm").mockReturnValue(false);
    open("/app/claims/new", testMe(), <Written />);
    const search = await screen.findByLabelText("Search the workspace");
    await userEvent.type(search, "Settings{Enter}");
    expect(confirm).toHaveBeenCalledTimes(1);
    expect(navigation.router.push).not.toHaveBeenCalled();
    confirm.mockReturnValue(true);
    await userEvent.type(search, "{Enter}");
    expect(navigation.router.push).toHaveBeenCalledExactlyOnceWith("/app/settings");
  });

  it("asks nothing when there is nothing to lose, or when the session ends by itself", async () => {
    const confirm = vi.spyOn(window, "confirm").mockReturnValue(false);
    open("/app/claims", testMe({ organizations: [testOrg(), other] }));
    await userEvent.selectOptions(await selector(), "Reyes Law");
    expect((await selector()).value).toBe(uuid(101));
    cleanup();
    navigation.router.replace.mockClear();
    open("/app/claims/new", testMe(), <Written />);
    await screen.findByText("page");
    refuse();
    expect(navigation.router.replace).toHaveBeenCalledTimes(1);
    expect(confirm).not.toHaveBeenCalled();
  });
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

  it("reads the claim on screen again, without asking about the answer being written", async () => {
    const pathname = `/app/claims/${CLAIM_ID}`;
    const asked = (prompt: string) => firmClaim({
      label: "Action needed", actions: ["answer_info"],
      infoRequests: [{
        id: uuid(10), requestedAt: notice().at, dueDate: "2027-01-26", status: "open", answeredAt: null,
        items: [{ id: uuid(11), kind: "answer", prompt, answer: null, documents: [] }],
      }],
    });
    window.history.replaceState(null, "", pathname);
    const confirm = vi.spyOn(window, "confirm").mockReturnValue(false);
    vi.mocked(listNotices).mockResolvedValue({ notices: [notice(), notice({ id: uuid(401), claimId: uuid(2), kind: "claim_closed" })], unread: 1 });
    vi.mocked(getClaim).mockResolvedValueOnce(asked("Who reviewed it?")).mockResolvedValue(asked("Who reviewed it, and when?"));
    open(pathname, testMe(), <ClaimPage claimId={CLAIM_ID} />);
    await userEvent.type(await screen.findByRole("textbox", { name: "Who reviewed it?" }), "Dana did.");
    await userEvent.click(screen.getByRole("button", { name: /^Notifications/ }));
    await userEvent.click(screen.getByRole("link", { name: /There is a decision on your claim/ }));
    expect((await screen.findByRole<HTMLTextAreaElement>("textbox", { name: "Who reviewed it, and when?" })).value).toBe("Dana did.");
    expect(getClaim).toHaveBeenCalledTimes(2);
    expect(confirm).not.toHaveBeenCalled();
    expect(navigation.opened).not.toHaveBeenCalled();

    // The notice of another claim does leave this one.
    await userEvent.click(screen.getByRole("button", { name: /^Notifications/ }));
    await userEvent.click(screen.getByRole("link", { name: /Your claim is closed/ }));
    expect(confirm).toHaveBeenCalledTimes(1);
    expect(readNotices).toHaveBeenCalledExactlyOnceWith({ ids: [uuid(400)] });
    expect(getClaim).toHaveBeenCalledTimes(2);
  });

  // Somebody else sent the draft while its form was open at that address: only the link can bring the claim's page.
  it("opens the notice about the address on screen when no claim is there to be read again", async () => {
    vi.mocked(listNotices).mockResolvedValue({ notices: [notice({ kind: "claim_received" })], unread: 1 });
    open(`/app/claims/${CLAIM_ID}`, testMe());
    await userEvent.click(await screen.findByRole("button", { name: /^Notifications/ }));
    await userEvent.click(screen.getByRole("link", { name: /We received your report/ }));
    expect(navigation.opened).toHaveBeenCalledExactlyOnceWith(`/app/claims/${CLAIM_ID}`);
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
