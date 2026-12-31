// @vitest-environment jsdom
import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { createDebugStore } from "@/lib/debug/store";
import ClaimsControls from "./ClaimsControls";
import StatePanel from "./StatePanel";

// DN-15 §10: the debug panel moves the clock of the claims the back holds in memory, through its real debug route.
const navigation = vi.hoisted(() => ({ pathname: "/app/claims" }));
vi.mock("next/navigation", () => ({
  usePathname: () => navigation.pathname,
  useSearchParams: () => new URLSearchParams(),
  useRouter: () => ({ push: () => undefined, replace: () => undefined }),
}));

const fetcher = vi.fn<typeof fetch>();
const advance = () => screen.queryByRole("button", { name: "Advance claims clock" });

beforeEach(() => {
  vi.stubEnv("NEXT_PUBLIC_ARCA_MODE", "mock");
  vi.stubEnv("NEXT_PUBLIC_API_URL", "http://api.test");
  vi.stubGlobal("fetch", fetcher);
  navigation.pathname = "/app/claims";
});

afterEach(() => {
  cleanup();
  fetcher.mockReset();
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

describe("ClaimsControls", () => {
  it("moves the clock by the hours typed, with the debug header, and says what it reads", async () => {
    fetcher.mockResolvedValue(Response.json({ now: "2027-01-15T15:00:00.000Z" }));
    render(<ClaimsControls />);

    const hours = screen.getByRole("spinbutton", { name: "Hours" });
    await userEvent.clear(hours);
    await userEvent.type(hours, "72");
    await userEvent.click(advance()!);

    expect((await screen.findByRole("status")).textContent)
      .toBe("The claims clock reads Jan 15, 2027, 10:00 AM ET. Reload the page to see what changed.");
    expect(fetcher).toHaveBeenCalledOnce();
    const [url, init] = fetcher.mock.calls[0];
    expect(String(url)).toBe("http://api.test/__debug/claims/advance");
    expect(init?.method).toBe("POST");
    expect(new Headers(init?.headers).get("X-Arca-Debug")).toBe("1");
    expect(JSON.parse(String(init?.body))).toEqual({ hours: 72 });
  });

  it("sends nothing the route would refuse", async () => {
    render(<ClaimsControls />);
    const hours = screen.getByRole("spinbutton", { name: "Hours" });
    for (const wrong of ["0", "8785", "1.5"]) {
      await userEvent.clear(hours);
      await userEvent.type(hours, wrong);
      await userEvent.click(advance()!);
    }
    expect(fetcher).not.toHaveBeenCalled();
  });

  it.each([
    ["a back without claims", { error: "not_found", message: "Not found" }, 404, "This back has no claims clock"],
    ["a refusal", { error: "invalid_request", message: "A whole number of hours is required" }, 400, "A whole number of hours is required"],
  ])("says why it could not, for %s, and can be tried again", async (_name, body, status, text) => {
    fetcher.mockResolvedValue(Response.json(body, { status }));
    render(<ClaimsControls />);
    await userEvent.click(advance()!);
    expect((await screen.findByRole("alert")).textContent).toBe(text);
    expect((advance() as HTMLButtonElement).disabled).toBe(false);
  });
});

describe("where the debug panel lists it", () => {
  const panel = () => render(<StatePanel store={createDebugStore()} probe={null} apiUrl="http://api.test" />);

  it.each(["mock", "live-debug"])("on the private pages in %s", mode => {
    vi.stubEnv("NEXT_PUBLIC_ARCA_MODE", mode);
    panel();
    expect(advance()).toBeTruthy();
  });

  it("not on the funnel's pages, in production, nor against real accounts", () => {
    navigation.pathname = "/score";
    panel();
    expect(advance()).toBeNull();
    cleanup();
    navigation.pathname = "/app/claims";
    vi.stubEnv("NEXT_PUBLIC_ARCA_MODE", undefined);
    panel();
    expect(advance()).toBeNull();
    cleanup();
    vi.stubEnv("NEXT_PUBLIC_ARCA_MODE", "live-debug");
    vi.stubEnv("NEXT_PUBLIC_WEBAPP_ENABLED", "true");
    panel();
    expect(advance()).toBeNull();
  });
});
