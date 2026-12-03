import { describe, expect, it } from "vitest";

import { ApiError, apiFailure } from "@/lib/api/client";
import { lockedMessage } from "@/lib/reassessment-locked";

describe("reassessment_locked", () => {
  it("keeps the API's availableFrom on the typed error", async () => {
    const error = await apiFailure(Response.json(
      { error: "reassessment_locked", message: "Locked.", availableFrom: "2027-03-02T15:00:00.000Z" },
      { status: 409 },
    ));
    expect(error).toBeInstanceOf(ApiError);
    expect(error).toMatchObject({ code: "reassessment_locked", availableFrom: "2027-03-02T15:00:00.000Z" });
  });

  it("drops an availableFrom that is not a date, and never attaches one to other errors", async () => {
    const bad = await apiFailure(Response.json({ error: "reassessment_locked", message: "x", availableFrom: "soon" }, { status: 409 }));
    expect(bad.availableFrom).toBeUndefined();
    const other = await apiFailure(Response.json({ error: "conflict", message: "x", availableFrom: "2027-03-02T15:00:00.000Z" }, { status: 409 }));
    expect(other.availableFrom).toBeUndefined();
  });

  it("names the date and never says why the firm has to wait", () => {
    const text = lockedMessage("2027-03-02T15:00:00.000Z");
    expect(text).toBe("This firm completed an assessment recently. You can run a new one from March 2, 2027.");
    expect(lockedMessage(undefined)).toMatch(/not available yet/);
    for (const message of [text, lockedMessage(undefined)]) expect(message).not.toMatch(/declin|reject|denied/i);
  });
});
