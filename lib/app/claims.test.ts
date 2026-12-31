import { describe, expect, it } from "vitest";
import { CLAIM_FILE_MAX_BYTES } from "@arca/contracts";

import { notice } from "@/components/app/claims/fixtures";
import { claimFileProblem, dollarsText, formatDay, formatMoment, formatMomentDay, noticeHref, noticeText, parseDollars } from "./claims";

describe("dates of a claim", () => {
  it("tells a moment in New York time, where the day may be the one before", () => {
    expect(formatMomentDay("2027-01-11T02:30:00.000Z")).toBe("Jan 10, 2027");
    expect(formatMoment("2027-01-11T02:30:00.000Z").replace(/\s/g, " ")).toBe("Jan 10, 2027, 9:30 PM ET");
  });

  it("keeps a calendar day as it is", () => {
    expect(formatDay("2027-01-10")).toBe("Jan 10, 2027");
  });
});

describe("amounts", () => {
  it.each([["1250", 125_000], ["$1,250.50", 125_050], ["0", 0], ["10.5", 1_050], ["1,000,000", 100_000_000]])("reads %s", (text, cents) => {
    expect(parseDollars(text)).toBe(cents);
  });

  it.each(["", "-5", "1.234", "12,50", "abc", "1 000"])("refuses %j", text => {
    expect(parseDollars(text)).toBeNull();
  });

  it("writes an amount back as it reads it", () => {
    for (const cents of [0, 5, 50, 125_000, 125_050]) expect(parseDollars(dollarsText(cents))).toBe(cents);
  });
});

describe("files", () => {
  it("refuses what the API would refuse, before sending it", () => {
    expect(claimFileProblem({ name: "letter.PDF", size: 10 })).toBeNull();
    expect(claimFileProblem({ name: "letter.doc", size: 10 })).toMatch(/not a PDF/);
    expect(claimFileProblem({ name: "letter.pdf", size: 0 })).toMatch(/empty/);
    expect(claimFileProblem({ name: "letter.pdf", size: CLAIM_FILE_MAX_BYTES + 1 })).toMatch(/larger than 20 MB/);
  });
});

describe("notices", () => {
  it("opens the firm's in its pages and ARCA's in the console", () => {
    expect(noticeHref(notice())).toMatch(/^\/app\/claims\//);
    expect(noticeHref(notice({ orgId: null, kind: "claim_queued" }))).toMatch(/^\/app\/admin\/claims\//);
  });

  it("names the day and the target it is about, and never the decision", () => {
    expect(noticeText(notice({ kind: "info_requested", dueDate: "2027-01-20" }))).toBe("We need information from you by Jan 20, 2027");
    expect(noticeText(notice({ kind: "target_missed", clock: "coverage_position" }))).toBe("Target missed: coverage position");
    // Told to every handler of a claim nobody has, and to the one it is assigned to.
    expect(noticeText(notice({ orgId: null, kind: "claim_queued" }))).toBe("A claim is waiting to be worked");
    expect(noticeText(notice({ kind: "decision_available" }))).toBe("There is a decision on your claim");
  });
});
