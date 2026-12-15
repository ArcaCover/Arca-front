// @vitest-environment jsdom
import { beforeEach, describe, expect, it } from "vitest";

import { EMPTY_DRAFT, attorneyCountOf, loadDraft, saveDraft, seedDraft, seedFromClaim, validateFirm } from "./pre-checkout";

// The exact attorney count of the pre-checkout (contracts 0.6.2): the bounds of the assessment's B1, 1 to 500, so the form and the
// premium count attorneys the same way.
describe("the pre-checkout's attorney count", () => {
  beforeEach(() => sessionStorage.clear());

  it("takes a whole number from 1 to 500, and nothing else", () => {
    const count = (attorneyCount: string) => attorneyCountOf({ ...EMPTY_DRAFT, attorneyCount });
    expect([count("1"), count(" 12 "), count("500")]).toEqual([1, 12, 500]);
    for (const value of ["", "0", "501", "2.5", "-3", "1e2", "ten"]) expect(count(value), value).toBeNull();
    expect(validateFirm({ ...EMPTY_DRAFT, attorneyCount: "0" }).attorneyCount)
      .toBe("Enter how many licensed attorneys work at the firm, from 1 to 500.");
    expect(validateFirm({ ...EMPTY_DRAFT, attorneyCount: "12" }).attorneyCount).toBeUndefined();
  });

  it("opens a fresh pre-checkout with the quote's count when the back sends no prefill, and leaves a started one as it is", () => {
    seedDraft("cl_new", undefined, 8);
    expect(loadDraft("cl_new")).toEqual({ draft: { ...EMPTY_DRAFT, attorneyCount: "8" }, planCode: null, step: 1, attorneysLocked: false });
    saveDraft("cl_started", { draft: { ...EMPTY_DRAFT, legalName: "Smith Law LLP" }, planCode: null, step: 2 });
    seedDraft("cl_started", undefined, 8);
    expect(loadDraft("cl_started")?.draft).toMatchObject({ legalName: "Smith Law LLP", attorneyCount: "" });
    seedDraft("cl_out_of_bounds", undefined, 900);
    expect(loadDraft("cl_out_of_bounds")?.draft.attorneyCount).toBe("");
  });
});

// The claim's prefill (contracts 0.7.0): what Arca knows is filled in; the contact, the EIN and the ZIP stay for the firm.
describe("the pre-checkout's prefill", () => {
  beforeEach(() => sessionStorage.clear());
  const full = {
    firmName: "Smith Law LLP", addressStreet: "100 Main St", city: "Miami", state: "FL" as const, phone: "+1 305 555 0100",
    attorneyCount: 12, attorneyCountSource: "assessment" as const,
  };

  it("fills the firm from the scan and locks a count that came from the assessment", () => {
    seedDraft("cl_full", full);
    const saved = loadDraft("cl_full")!;
    expect(saved.draft).toEqual({ ...EMPTY_DRAFT, legalName: "Smith Law LLP", line1: "100 Main St", city: "Miami", state: "FL",
      phone: "+1 305 555 0100", attorneyCount: "12" });
    expect(saved.attorneysLocked).toBe(true);
    expect(saved.draft).toMatchObject({ contactName: "", contactRole: "", ein: "", postalCode: "" });
  });

  it("leaves an estimated count editable", () => {
    seedDraft("cl_estimate", { ...full, attorneyCountSource: "estimate" });
    expect(loadDraft("cl_estimate")).toMatchObject({ draft: { attorneyCount: "12" }, attorneysLocked: false });
  });

  it("copes with an empty or partial prefill", () => {
    const empty = { firmName: null, addressStreet: null, city: null, state: null, phone: null, attorneyCount: null, attorneyCountSource: null };
    seedDraft("cl_empty", empty);
    expect(loadDraft("cl_empty")).toEqual({ draft: EMPTY_DRAFT, planCode: null, step: 1, attorneysLocked: false });
    seedFromClaim({ claimId: "cl_partial", prefill: { ...empty, city: "Tampa", attorneyCountSource: "assessment" } });
    expect(loadDraft("cl_partial")).toMatchObject({ draft: { city: "Tampa", attorneyCount: "" }, attorneysLocked: false });
  });
});
