// @vitest-environment jsdom
import type { ReactNode } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, cleanup, renderHook, waitFor } from "@testing-library/react";
import type { InsuredClaimView } from "@arca/contracts";

import { AppContext } from "@/components/app/AppContext";
import { CLAIM_ID, appState, firmClaim, opsClaim, uuid } from "@/components/app/claims/fixtures";
import { useFirmClaim, useOpsClaim } from "@/components/app/claims/useClaim";
import { ApiError } from "@/lib/api/client";
import { CLAIM_NOTICE_FOLLOWED } from "@/lib/app/claims";
import { commandClaim, getClaim, getOpsClaim } from "@/lib/app/claims-client";

vi.mock("next/navigation", () => ({ useRouter: () => router }));
vi.mock("@/lib/app/claims-client");
const router = vi.hoisted(() => ({ replace: vi.fn(), push: vi.fn() }));

const state = appState();
const wrapper = ({ children }: { children: ReactNode }) => <AppContext.Provider value={state}>{children}</AppContext.Provider>;
const followNotice = () => act(async () => { window.dispatchEvent(new Event(CLAIM_NOTICE_FOLLOWED)); });
const pending = <T,>() => {
  let resolve!: (value: T) => void;
  const promise = new Promise<T>(yes => { resolve = yes; });
  return { promise, resolve };
};

beforeEach(() => vi.resetAllMocks());
afterEach(cleanup);

describe("a notice about the claim on screen", () => {
  async function firm() {
    vi.mocked(getClaim).mockResolvedValue(firmClaim({ revision: 4 }));
    const { result } = renderHook(() => useFirmClaim(CLAIM_ID), { wrapper });
    await waitFor(() => expect(result.current.claim).not.toBeNull());
    return { held: result, revision: () => (result.current.claim as { revision: number }).revision };
  }

  it("does not put an older read over what a write answered", async () => {
    const { held, revision } = await firm();
    const read = pending<InsuredClaimView>();
    vi.mocked(getClaim).mockReturnValue(read.promise);
    await followNotice();
    await act(async () => { await held.current.act("review", async () => firmClaim({ revision: 6 })); });
    await act(async () => read.resolve(firmClaim({ revision: 5 })));
    expect(revision()).toBe(6);
  });

  it("waits for the write under way, and keeps the reason when that one was refused", async () => {
    const { held, revision } = await firm();
    const write = pending<InsuredClaimView>();
    let done!: Promise<boolean>;
    act(() => {
      done = held.current.act("review", () => write.promise.then(() => { throw new ApiError("claim_incomplete", "Not complete"); }));
    });
    vi.mocked(getClaim).mockResolvedValue(firmClaim({ revision: 5 }));
    await followNotice();
    expect(getClaim).toHaveBeenCalledTimes(1);
    await act(async () => { write.resolve(firmClaim()); await done; });
    await waitFor(() => expect(revision()).toBe(5));
    expect(held.current.problem).toBe("Not complete");
  });

  it("does not take away a file that arrived while it was reading", async () => {
    const { held } = await firm();
    const read = pending<InsuredClaimView>();
    vi.mocked(getClaim).mockReturnValue(read.promise);
    await followNotice();
    act(() => held.current.received(
      { id: uuid(30), name: "order.pdf", contentType: "application/pdf", sizeBytes: 2048, uploadedAt: "2027-01-12T15:00:00.000Z" },
      { purpose: "demand" },
    ));
    await act(async () => read.resolve(firmClaim()));
    expect(held.current.claim).toMatchObject({ documents: [{ id: uuid(30), purpose: "demand", uploadedBy: "me@smithlaw.com" }] });
  });

  it("reads ARCA's side again too, and says when it could not", async () => {
    vi.mocked(getOpsClaim).mockResolvedValueOnce(opsClaim({ revision: 7 }));
    const { result } = renderHook(() => useOpsClaim(CLAIM_ID), { wrapper });
    await waitFor(() => expect(result.current.claim?.revision).toBe(7));
    vi.mocked(getOpsClaim).mockRejectedValueOnce(new ApiError("network", "No connection.")).mockResolvedValue(opsClaim({ revision: 8 }));
    await followNotice();
    expect(result.current.problem).toBe("The latest version of this claim could not be loaded. No connection.");
    expect(result.current.claim?.revision).toBe(7);
    await followNotice();
    expect(result.current.claim?.revision).toBe(8);
    expect(result.current.problem).toBeNull();
  });

  it("opens a case again for a handler it came back to", async () => {
    vi.mocked(getOpsClaim).mockResolvedValue(opsClaim());
    const { result } = renderHook(() => useOpsClaim(CLAIM_ID), { wrapper });
    await waitFor(() => expect(result.current.claim).not.toBeNull());
    vi.mocked(commandClaim).mockResolvedValue({ claim: null });
    await act(async () => { await result.current.run({ type: "note", note: "Over to you." } as never); });
    expect(result.current.lost).toBe(true);
    await followNotice();
    expect(result.current.lost).toBe(false);
    expect(result.current.claim).not.toBeNull();
  });
});
