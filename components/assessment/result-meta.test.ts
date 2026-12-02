import { afterEach, describe, expect, it, vi } from "vitest";

import { completedOn } from "./result-meta";

afterEach(() => {
  vi.unstubAllEnvs();
});

describe("completedOn", () => {
  // 02:30 UTC on Nov 10 is still the evening of Nov 9 in Florida.
  const lateEvening = "2026-11-10T02:30:00.000Z";

  it("reads the day in the visitor's time zone, not in UTC", () => {
    vi.stubEnv("TZ", "America/New_York");
    expect(completedOn(lateEvening)).toBe("Nov 9, 2026");
  });

  it("moves with the time zone", () => {
    vi.stubEnv("TZ", "Asia/Tokyo");
    expect(completedOn(lateEvening)).toBe("Nov 10, 2026");
  });
});
