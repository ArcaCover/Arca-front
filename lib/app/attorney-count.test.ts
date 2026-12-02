// @vitest-environment jsdom
import { beforeEach, describe, expect, it } from "vitest";

import { EMPTY_DRAFT, attorneyCountOf, loadDraft, saveDraft, seedAttorneyCount, validateFirm } from "./pre-checkout";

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

  it("opens a fresh pre-checkout with the count the quote was priced on, and leaves a started one as it is", () => {
    seedAttorneyCount("cl_new", 8);
    expect(loadDraft("cl_new")).toEqual({ draft: { ...EMPTY_DRAFT, attorneyCount: "8" }, planCode: null, step: 1 });
    saveDraft("cl_started", { draft: { ...EMPTY_DRAFT, legalName: "Smith Law LLP" }, planCode: null, step: 2 });
    seedAttorneyCount("cl_started", 8);
    expect(loadDraft("cl_started")?.draft).toMatchObject({ legalName: "Smith Law LLP", attorneyCount: "" });
    seedAttorneyCount("cl_out_of_bounds", 900);
    expect(loadDraft("cl_out_of_bounds")).toBeNull();
  });
});
